import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { uploadPhoto } from './api';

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

/** Resize and compress on the device, then upload. Returns the media id. */
export async function compressAndUpload(localUri: string, kind: PhotoKind = 'proof'): Promise<string> {
  const ctx = ImageManipulator.manipulate(localUri);
  ctx.resize({ width: WIDTH[kind] });
  const image = await ctx.renderAsync();
  const out = await image.saveAsync({ compress: 0.7, format: SaveFormat.JPEG });
  return (await uploadPhoto(out.uri)).id;
}
