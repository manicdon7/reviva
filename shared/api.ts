// The Reviva HTTP contract, shared by the app (src/) and the API (server/).
// Types plus one constant list; no imports, so both sides can include it freely.

export const ACTIVITIES = ['swimming', 'badminton', 'cycling', 'running', 'drawing', 'gym'] as const;
export type Activity = (typeof ACTIVITIES)[number];

export type QuestType = 'daily' | 'weekly' | 'stretch';
export type SkillLevel = 'beginner' | 'intermediate' | 'advanced';
export type ReactionType = 'respect' | 'inspired' | 'count_me_in';
export type Visibility = 'public' | 'private';
export type ReportTarget = 'user' | 'post' | 'comment' | 'message' | 'meetup';

export type ApiError = { error: { code: string; message: string } };

// --- Auth -------------------------------------------------------------------

export type OtpRequest = { phone: string };
export type VerifyRequest = { phone: string; code: string };
export type Tokens = { accessToken: string; refreshToken: string };
export type VerifyResponse = Tokens & { me: Me };

// --- People -----------------------------------------------------------------

export type Interest = { activity: Activity; skillLevel: SkillLevel };
export type Streak = { current: number; longest: number; lastCompletedOn: string | null };
export type Goal = { id: string; title: string; category: Activity };

export type Me = {
  id: string;
  phone: string;
  name: string;
  avatarUrl: string | null;
  bio: string | null;
  city: string;
  neverTried: string | null;
  verified: boolean;
  onboarded: boolean;
  interests: Interest[];
  goal: Goal | null;
  streak: Streak;
};

export type OnboardingRequest = {
  name: string;
  interests: Interest[];
  goal: { title: string; category: Activity };
  neverTried: string | null;
};

export type UpdateMeRequest = { name?: string; bio?: string | null; avatarMediaId?: string };

export type PublicProfile = {
  id: string;
  name: string;
  avatarUrl: string | null;
  bio: string | null;
  city: string;
  verified: boolean;
  interests: Interest[];
  goal: Goal | null;
  streak: Streak;
  completedQuests: UserQuest[];
  posts: { id: string; mediaUrl: string; activity: Activity; createdAt: string }[];
};

// --- Quests -----------------------------------------------------------------

export type Quest = {
  id: string;
  title: string;
  activity: Activity;
  type: QuestType;
  difficulty: 1 | 2 | 3;
  description: string;
  targetCount: number;
  xp: number;
  custom: boolean;
};

export type UserQuestStatus = 'offered' | 'active' | 'completed' | 'skipped';

export type UserQuest = {
  id: string;
  status: UserQuestStatus;
  progress: number;
  weekStart: string;
  startedAt: string | null;
  completedAt: string | null;
  quest: Quest;
};

export type CustomQuestRequest = { title: string; activity: Activity; targetCount: number };

export type QuestProgress = {
  status: UserQuestStatus;
  progress: number;
  target: number;
  streak: number;
  longest: number;
};

// --- Posts ------------------------------------------------------------------

export type Coords = { lat: number; lng: number };

export type CreatePostRequest = {
  userQuestId: string;
  mediaId: string;
  caption: string | null;
  feelingTag: string | null;
  visibility: Visibility;
  location: Coords | null;
};

export type CreatePostResponse = { postId: string; progress: QuestProgress };

export type FeedPost = {
  id: string;
  author: { id: string; name: string; avatarUrl: string | null };
  activity: Activity;
  questTitle: string | null;
  mediaUrl: string;
  caption: string | null;
  feelingTag: string | null;
  createdAt: string;
  distanceKm: number | null;
  reactions: Record<ReactionType, number>;
  myReactions: ReactionType[];
  commentCount: number;
};

export type Comment = { id: string; author: { id: string; name: string }; body: string; createdAt: string };

// --- Chat -------------------------------------------------------------------

export type Conversation = {
  id: string;
  peer: { id: string; name: string; avatarUrl: string | null };
  lastMessage: string | null;
  lastMessageAt: string;
  unread: boolean;
};

export type Message = { id: string; conversationId: string; senderId: string; body: string; sentAt: string };

/** Events pushed over the /v1/ws socket. */
export type ServerEvent = { type: 'message'; message: Message };

// --- Meetups ----------------------------------------------------------------

export type MeetupSummary = {
  id: string;
  host: { id: string; name: string };
  activity: Activity;
  title: string;
  placeName: string;
  startsAt: string;
  maxPeople: number;
  going: number;
  joined: boolean;
  beginnerFriendly: boolean;
  womenOnly: boolean;
  cancelled: boolean;
  distanceKm: number | null;
};

export type MeetupDetail = MeetupSummary & {
  notes: string | null;
  attendees: { id: string; name: string; avatarUrl: string | null }[];
};

export type CreateMeetupRequest = {
  activity: Activity;
  title: string;
  placeName: string;
  location: Coords;
  startsAt: string;
  maxPeople: number;
  notes: string | null;
  beginnerFriendly: boolean;
  womenOnly: boolean;
};

export type Venue = { id: string; name: string; location: Coords; distanceKm: number };

// --- Safety -----------------------------------------------------------------

export type ReportRequest = { targetType: ReportTarget; targetId: string; reason: string };
export type BlockedUser = { id: string; name: string };
