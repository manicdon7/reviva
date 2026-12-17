// Every call the screens make to the Reviva API. Screens never build URLs themselves.
import type {
  Activity,
  ActivityInfo,
  ActivityItem,
  SearchResult,
  UpdateGoalRequest,
  UpdateInterestsRequest,
  BlockedUser,
  Comment,
  Conversation,
  Coords,
  CreateMeetupRequest,
  CreatePostRequest,
  CreatePostResponse,
  FeedPost,
  MediaConfig,
  MediaKind,
  MediaUpload,
  Me,
  MeetupDetail,
  MeetupSummary,
  Message,
  OnboardingRequest,
  PublicProfile,
  ReactionType,
  ReportTarget,
  UpdateMeRequest,
  UpdateMeetupRequest,
  UpdatePostRequest,
  UpdateQuestRequest,
  UsernameCheck,
  UserQuest,
  Venue,
  VerifyResponse,
} from '@shared/api';
import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';
import { API_URL } from './config';
import { accessToken, request, setTokens } from './http';

// --- Auth -------------------------------------------------------------------

export const sendOtp = (phone: string) => request<void>('/auth/otp', { body: { phone }, auth: false });

export async function verifyOtp(phone: string, code: string): Promise<Me> {
  const res = await request<VerifyResponse>('/auth/verify', { body: { phone, code }, auth: false });
  await setTokens({ accessToken: res.accessToken, refreshToken: res.refreshToken });
  return res.me;
}

export async function signOut(refreshToken: string | null) {
  if (refreshToken) await request<void>('/auth/logout', { body: { refreshToken }, auth: false }).catch(() => {});
  await setTokens(null);
}

// --- Me ---------------------------------------------------------------------

/** Permanently deletes the account and everything it owns. */
export const deleteAccount = () => request<void>('/me', { method: 'DELETE', body: { confirm: true } });
export const getMe = () => request<Me>('/me');
export const updateMe = (patch: UpdateMeRequest) => request<Me>('/me', { method: 'PATCH', body: patch });
export const completeOnboarding = (body: OnboardingRequest) => request<Me>('/me/onboarding', { body });
export const updateInterests = (body: UpdateInterestsRequest) => request<Me>('/me/interests', { method: 'PUT', body });
export const updateGoal = (body: UpdateGoalRequest) => request<Me>('/me/goal', { method: 'PUT', body });
export const checkUsername = (name: string) =>
  request<UsernameCheck>(`/usernames/${encodeURIComponent(name.trim().replace(/^@+/, '') || '_')}`);
export const getActivities = () => request<ActivityInfo[]>('/activities');
export const setMyLocation = (c: Coords) => request<void>('/me/location', { method: 'PUT', body: c });
export const savePushToken = (token: string) => request<void>('/me/push-tokens', { body: { token } });

// --- Quests -----------------------------------------------------------------

export const getThisWeek = () => request<UserQuest[]>('/quests/week');
export const getUserQuest = (id: string) => request<UserQuest>(`/user-quests/${id}`);
export const acceptQuest = (id: string, ackSafety = false) =>
  request<UserQuest>(`/user-quests/${id}/accept`, { method: 'POST', body: { ackSafety } });
export const skipQuest = (id: string) => request<UserQuest[]>(`/user-quests/${id}/skip`, { method: 'POST' });
export const updateQuest = (id: string, body: UpdateQuestRequest) =>
  request<UserQuest>(`/user-quests/${id}`, { method: 'PATCH', body });
export const deleteQuest = (id: string) => request<void>(`/user-quests/${id}`, { method: 'DELETE' });
export const addCustomQuest = (title: string, activity: Activity, targetCount: number, ackSafety = false) =>
  request<UserQuest>('/user-quests', { body: { title, activity, targetCount, ackSafety } });

// --- Media and posts --------------------------------------------------------

/**
 * Sends the photo as the request body. This is more reliable than multipart form data, which React
 * Native's networking drops on some Android phones, and it is the same code on every platform.
 */
export async function uploadPhoto(localUri: string) {
  let blob: Blob;
  try {
    blob = await (await fetch(localUri)).blob();
  } catch {
    throw new Error('We could not read that photo. Try another one.');
  }
  if (blob.size === 0) throw new Error('That photo is empty. Try another one.');
  return request<{ id: string }>('/media', { blob, contentType: 'image/jpeg', timeoutMs: 120_000 });
}

let mediaConfig: Promise<MediaConfig> | null = null;
/** What the server can do (video needs object storage). Cached for the session. */
export function getMediaConfig(): Promise<MediaConfig> {
  mediaConfig ??= request<MediaConfig>('/media/config').catch((e) => {
    mediaConfig = null;
    throw e;
  });
  return mediaConfig;
}

/**
 * Uploads a local file to object storage: ask the API for an address, send the bytes there, tell the API
 * it is done (it checks the file). Large files are streamed from disk by the native side, not held in
 * memory. A dropped connection is retried, since the address stays valid for 15 minutes.
 */
export async function uploadFile(
  localUri: string,
  kind: MediaKind,
  contentType: string,
  maxBytes: number,
): Promise<{ id: string }> {
  let size = 0;
  try {
    const info = await FileSystem.getInfoAsync(localUri);
    size = info.exists ? (info.size ?? 0) : 0;
  } catch {
    size = 0;
  }
  if (Platform.OS === 'web') size = (await (await fetch(localUri)).blob()).size;
  if (!size) throw new Error('We could not read that file. Try another one.');
  if (size > maxBytes)
    throw new Error(
      kind === 'video'
        ? `That video is too large. Keep it under ${Math.round(maxBytes / 1048576)} MB (a shorter clip helps).`
        : 'That photo is too large. Try a smaller one.',
    );

  const target = await request<MediaUpload>('/media/uploads', { body: { kind, contentType, size } });
  const url = target.uploadUrl.startsWith('http') ? target.uploadUrl : `${API_URL}${target.uploadUrl}`;
  const headers = { ...target.headers, ...(target.direct ? {} : { Authorization: `Bearer ${accessToken()}` }) };

  let lastStatus = 0;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      if (Platform.OS === 'web') {
        const res = await fetch(url, { method: 'PUT', headers, body: await (await fetch(localUri)).blob() });
        lastStatus = res.status;
      } else {
        const res = await FileSystem.uploadAsync(url, localUri, {
          httpMethod: 'PUT',
          uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
          headers,
        });
        lastStatus = res.status;
      }
      if (lastStatus >= 200 && lastStatus < 300) break;
      if (lastStatus < 500 && lastStatus !== 0) break; // a refusal will not change by trying again
    } catch {
      lastStatus = 0;
    }
    await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
  }
  if (lastStatus < 200 || lastStatus >= 300) {
    throw new Error(
      lastStatus === 413
        ? 'That file is too large.'
        : 'The upload did not go through. Check your connection and try again.',
    );
  }
  await request<{ id: string; kind: MediaKind }>(`/media/${target.id}/complete`, { method: 'POST' });
  return { id: target.id };
}

export const createPost = (body: CreatePostRequest) => request<CreatePostResponse>('/posts', { body });
export const getFeed = (opts: { activity?: Activity | null; nearby?: boolean; before?: string | null }) =>
  request<FeedPost[]>('/feed', {
    query: { activity: opts.activity, nearby: opts.nearby ? 'true' : undefined, before: opts.before },
  });
export const getPost = (id: string) => request<FeedPost>(`/posts/${id}`);
export const setSaved = (postId: string, on: boolean) =>
  request<void>(`/posts/${postId}/save`, { method: on ? 'PUT' : 'DELETE' });
export const getSaved = () => request<FeedPost[]>('/me/saved');
export const search = (q: string) => request<SearchResult>('/search', { query: { q } });
export const getActivityInbox = () => request<ActivityItem[]>('/activity');
export const deletePost = (id: string) => request<void>(`/posts/${id}`, { method: 'DELETE' });
export const editPost = (id: string, body: UpdatePostRequest) =>
  request<FeedPost>(`/posts/${id}`, { method: 'PATCH', body });
export const setReaction = (postId: string, type: ReactionType, on: boolean) =>
  request<void>(`/posts/${postId}/reactions/${type}`, { method: on ? 'PUT' : 'DELETE' });
export const getComments = (postId: string) => request<Comment[]>(`/posts/${postId}/comments`);
export const addComment = (postId: string, body: string) =>
  request<void>(`/posts/${postId}/comments`, { body: { body } });

export const editComment = (id: string, body: string) =>
  request<void>(`/comments/${id}`, { method: 'PATCH', body: { body } });
export const deleteComment = (id: string) => request<void>(`/comments/${id}`, { method: 'DELETE' });

// --- People and chat --------------------------------------------------------

export const getProfile = (userId: string) => request<PublicProfile>(`/users/${userId}`);
export const startConversation = async (userId: string) =>
  (await request<{ id: string }>('/conversations', { body: { userId } })).id;
export const myConversations = () => request<Conversation[]>('/conversations');
export const getConversation = (id: string) => request<Pick<Conversation, 'id' | 'peer'>>(`/conversations/${id}`);
export const getMessages = (id: string) => request<Message[]>(`/conversations/${id}/messages`);
export const sendMessage = (id: string, body: string) =>
  request<Message>(`/conversations/${id}/messages`, { body: { body } });
export const editMessage = (id: string, body: string) =>
  request<Message>(`/messages/${id}`, { method: 'PATCH', body: { body } });
export const deleteMessage = (id: string) => request<void>(`/messages/${id}`, { method: 'DELETE' });
export const markRead = (id: string) => request<void>(`/conversations/${id}/read`, { method: 'POST' });

// --- Meetups ----------------------------------------------------------------

export const nearbyMeetups = (activity?: Activity | null) =>
  request<MeetupSummary[]>('/meetups', { query: { activity } });
export const getMeetup = (id: string) => request<MeetupDetail>(`/meetups/${id}`);
export const createMeetup = async (body: CreateMeetupRequest) =>
  (await request<{ id: string }>('/meetups', { body })).id;
export const updateMeetup = (id: string, body: UpdateMeetupRequest) =>
  request<MeetupDetail>(`/meetups/${id}`, { method: 'PATCH', body });
export const joinMeetup = (id: string) => request<void>(`/meetups/${id}/join`, { method: 'POST' });
export const leaveMeetup = (id: string) => request<void>(`/meetups/${id}/leave`, { method: 'POST' });
export const cancelMeetup = (id: string) => request<void>(`/meetups/${id}/cancel`, { method: 'POST' });
export const suggestVenues = (activity: Activity, c: Coords) =>
  request<Venue[]>('/venues', { query: { activity, lat: c.lat, lng: c.lng } });

// --- Safety -----------------------------------------------------------------

export const report = (targetType: ReportTarget, targetId: string, reason: string) =>
  request<void>('/reports', { body: { targetType, targetId, reason } });
export const block = (userId: string) => request<void>(`/blocks/${userId}`, { method: 'PUT' });
export const unblock = (userId: string) => request<void>(`/blocks/${userId}`, { method: 'DELETE' });
export const myBlocks = () => request<BlockedUser[]>('/blocks');
