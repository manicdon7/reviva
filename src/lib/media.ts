import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import * as VideoThumbnails from 'expo-video-thumbnails';
import { getMediaConfig, uploadFile, uploadPhoto } from './api';

export type PhotoKind = 'proof' | 'avatar';

// Proof photos are cropped to 4:5 like the feed; profile photos are square.
const ASPECT: Record<PhotoKind, [number, number]> = { proof: [4, 5], avatar: [1, 1] };
const WIDTH: Record<PhotoKind, number> = { proof: 1080, avatar: 512 };

/**
 * Take a photo or choose one, cropped for its use. Returns a local uri, or null if cancelled.
 *
 * Only the camera needs a permission. Choosing from the library uses the system photo picker, which
 * needs none. Asking for "media library" access first is a trap on Android 13 and newer: that
 * permission cannot be granted there, so the picker would never open.
 */
export async function pickPhoto(source: 'camera' | 'library', kind: PhotoKind = 'proof'): Promise<string | null> {
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new Error('Allow camera access in Settings to take a photo.');
  }
  const opts: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: ASPECT[kind],
    quality: 1,
  };
  let res: ImagePicker.ImagePickerResult;
  try {
    res =
      source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  } catch {
    throw new Error(
      source === 'camera' ? 'The camera could not open. Try again.' : 'Your photos could not open. Try again.',
    );
  }
  return res.canceled ? null : (res.assets[0]?.uri ?? null);
}

/** Resize and compress on the device, then upload. Returns the media id. Each step says what went wrong. */
export async function compressAndUpload(localUri: string, kind: PhotoKind = 'proof'): Promise<string> {
  let prepared: string;
  try {
    const ctx = ImageManipulator.manipulate(localUri);
    ctx.resize({ width: WIDTH[kind] });
    const image = await ctx.renderAsync();
    prepared = (await image.saveAsync({ compress: 0.7, format: SaveFormat.JPEG })).uri;
  } catch {
    throw new Error('We could not prepare that photo. Try another one.');
  }
  // Photos go to object storage when the server has it. If that fails for any reason, MongoDB still works.
  const config = await getMediaConfig().catch(() => null);
  if (config?.storage) {
    try {
      return (await uploadFile(prepared, 'image', 'image/jpeg', config.maxImageBytes)).id;
    } catch {
      // fall through to the built-in upload
    }
  }
  return (await uploadPhoto(prepared)).id;
}

// --- Video ------------------------------------------------------------------

export type PickedVideo = { uri: string; durationMs: number; size: number | null; mimeType: string };

/** Record or choose a short video. Returns null if cancelled. Limits come from the server's config. */
export async function pickVideo(source: 'camera' | 'library', maxSeconds: number): Promise<PickedVideo | null> {
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new Error('Allow camera access in Settings to record a video.');
  }
  const opts: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['videos'],
    videoMaxDuration: maxSeconds,
    // iOS can shrink the file while exporting; Android hands over the original.
    videoExportPreset: ImagePicker.VideoExportPreset.H264_1280x720,
    allowsEditing: false,
  };
  let res: ImagePicker.ImagePickerResult;
  try {
    res =
      source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  } catch {
    throw new Error(
      source === 'camera' ? 'The camera could not open. Try again.' : 'Your videos could not open. Try again.',
    );
  }
  const asset = res.canceled ? null : res.assets[0];
  if (!asset) return null;
  return {
    uri: asset.uri,
    durationMs: asset.duration ?? 0,
    size: asset.fileSize ?? null,
    mimeType: asset.mimeType === 'video/quicktime' ? 'video/quicktime' : 'video/mp4',
  };
}

/**
 * Checks a video against the limits, makes a preview still from it, and uploads both. Returns the ids
 * for the post. Each step says what went wrong in words.
 */
export async function uploadVideo(
  video: PickedVideo,
  limits: { maxBytes: number; maxSeconds: number },
): Promise<{ mediaId: string; thumbMediaId: string }> {
  // Libraries on Android can hand over longer clips than asked for, so check again.
  if (video.durationMs > (limits.maxSeconds + 1) * 1000)
    throw new Error(`Videos can be up to ${limits.maxSeconds} seconds. Trim it and try again.`);
  let stillUri: string;
  try {
    const thumb = await VideoThumbnails.getThumbnailAsync(video.uri, { time: 500, quality: 0.8 });
    const ctx = ImageManipulator.manipulate(thumb.uri);
    ctx.resize({ width: WIDTH.proof });
    const image = await ctx.renderAsync();
    stillUri = (await image.saveAsync({ compress: 0.7, format: SaveFormat.JPEG })).uri;
  } catch {
    throw new Error('We could not read that video. Try another one.');
  }
  const mediaId = (await uploadFile(video.uri, 'video', video.mimeType, limits.maxBytes)).id;
  const thumbMediaId = (await uploadFile(stillUri, 'image', 'image/jpeg', limits.maxBytes)).id;
  return { mediaId, thumbMediaId };
}
