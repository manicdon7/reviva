// The Reviva HTTP contract, shared by the app (src/) and the API (server/).
// Types plus a few small pure helpers; no imports, so both sides can include it freely.

import { ACTIVITY_IDS, type ActivityCategory, type Risk } from './catalog';

export {
  ACTIVITY_IDS,
  CATALOG,
  RISK_LABEL,
  UNIVERSAL_SAFETY,
  catalogEntry,
  inCatalog,
  type ActivityCategory,
  type CatalogEntry,
  type Risk,
} from './catalog';

/**
 * An activity is one of the fixed list in catalog.ts ("swimming", "rock climbing", "classical dance").
 * People choose from the list; they cannot add their own.
 */
export type Activity = string;

/** Every activity people can choose, everyday ones first. */
export const SUGGESTED_ACTIVITIES = ACTIVITY_IDS;

/**
 * Other names people use for the same thing. Looked up after normalising, so "Soccer" and "soccer " both work.
 * The value is always one of the catalog's activities.
 */
export const ACTIVITY_ALIASES: Record<string, string> = {
  swim: 'swimming',
  swimmer: 'swimming',
  pool: 'swimming',
  bike: 'cycling',
  biking: 'cycling',
  cycle: 'cycling',
  cyclist: 'cycling',
  run: 'running',
  jog: 'running',
  jogging: 'running',
  marathon: 'running',
  draw: 'drawing',
  sketching: 'drawing',
  sketch: 'drawing',
  workout: 'gym',
  workouts: 'gym',
  weights: 'gym',
  lifting: 'gym',
  'weight training': 'gym',
  fitness: 'gym',
  soccer: 'football',
  futsal: 'football',
  hike: 'hiking',
  trek: 'hiking',
  trekking: 'hiking',
  dancing: 'dance',
  meditate: 'meditation',
  mindfulness: 'meditation',
  read: 'reading',
  books: 'reading',
  walk: 'walking',
  'brisk walk': 'walking',
  'ping pong': 'table tennis',
  tt: 'table tennis',
  'table-tennis': 'table tennis',
  skate: 'skating',
  skateboarding: 'skating',
  rollerblading: 'skating',
  climbing: 'rock climbing',
  bouldering: 'rock climbing',
  photos: 'photography',
  photo: 'photography',
  paint: 'painting',
  write: 'writing',
  journal: 'journaling',
  sing: 'singing',
  cook: 'cooking',
  bake: 'baking',
  garden: 'gardening',
  code: 'coding',
  programming: 'coding',
  speaking: 'public speaking',
  languages: 'language learning',
  'learn a language': 'language learning',
  'bird watching': 'birdwatching',
  birding: 'birdwatching',
  kayak: 'kayaking',
  canoeing: 'kayaking',
  box: 'boxing',
  pilate: 'pilates',
  bharatanatyam: 'classical dance',
  kathak: 'classical dance',
  'classical dancing': 'classical dance',
  kuchipudi: 'classical dance',
  ride: 'cycling',
  'bike trip': 'cycling trip',
  'bicycle trip': 'cycling trip',
  surf: 'surfing',
  sail: 'sailing',
  horseback: 'horse riding',
  'horseback riding': 'horse riding',
  row: 'rowing',
  sup: 'paddleboarding',
  'stand up paddle': 'paddleboarding',
  skip: 'skipping',
  'jump rope': 'skipping',
  stretch: 'stretching',
  poem: 'poetry',
  poems: 'poetry',
  film: 'filmmaking',
  movies: 'movie nights',
  movie: 'movie nights',
  museum: 'museum visits',
  'board game': 'board games',
  puzzle: 'puzzles',
  jigsaw: 'puzzles',
  'deep breathing': 'breathing',
  pranayama: 'breathing',
  'phone detox': 'digital detox',
  smoothie: 'smoothies',
  juice: 'smoothies',
  'street food': 'street food trail',
  'food walk': 'street food trail',
  coffee: 'coffee brewing',
  stargaze: 'stargazing',
  star: 'stargazing',
  fish: 'fishing',
  camp: 'camping',
  'beach clean up': 'beach cleanup',
  cleanup: 'beach cleanup',
  trail: 'trail running',
  'trail run': 'trail running',
  sprint: 'athletics',
  'track and field': 'athletics',
  aerobic: 'aerobics',
  'karate kid': 'karate',
  martial: 'karate',
  'martial arts': 'karate',
  calisthenic: 'calisthenics',
  'push ups': 'calisthenics',
  'meal planning': 'meal prep',
  sunrise: 'sunrise watching',
};

export const MAX_INTERESTS = 20;

// --- Usernames --------------------------------------------------------------

/** Names nobody may take, so a username can never look like the app or its support. */
export const RESERVED_USERNAMES = [
  'reviva',
  'admin',
  'support',
  'help',
  'team',
  'staff',
  'official',
  'moderator',
  'root',
];

/**
 * A username is how people find each other: 3 to 20 lowercase letters, numbers, dots or underscores,
 * starting with a letter. "@Priya.K " becomes "priya.k". Returns null when it cannot be one.
 */
export function normaliseUsername(input: string): string | null {
  const name = input.trim().replace(/^@+/, '').toLowerCase();
  if (!/^[a-z][a-z0-9_.]{2,19}$/.test(name)) return null;
  if (/[._]{2}/.test(name) || /[._]$/.test(name)) return null; // no "a..b" and no trailing dot
  if (RESERVED_USERNAMES.includes(name)) return null;
  return name;
}

export const USERNAME_HINT = '3 to 20 characters: letters, numbers, dots or underscores. Start with a letter.';

// Rules out markup, paths and control characters; letters in any script (Tamil, Hindi...) are fine.
const ACTIVITY_FORBIDDEN = /[<>{}\[\]\\/|*#@$%^=~`"\u0000-\u001f]/;

/** Trim, collapse spaces, lowercase. Returns null if it is not a usable activity name (2 to 30 characters). */
export function normaliseActivity(input: string): string | null {
  const s = input.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
  if (s.length < 2 || s.length > 30 || ACTIVITY_FORBIDDEN.test(s)) return null;
  return s;
}

/** "rock climbing" -> "Rock Climbing". */
export function activityLabel(activity: string): string {
  return activity.replace(/(^|[ \-'])(\S)/g, (_m, sep: string, ch: string) => sep + ch.toUpperCase());
}

/** Number of single-character edits (insert, delete, change, swap two neighbours) between two strings. */
export function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  const al = a.length;
  const bl = b.length;
  if (!al || !bl) return Math.max(al, bl);
  const d: number[][] = Array.from({ length: al + 1 }, (_, i) => [i, ...Array(bl).fill(0)]);
  for (let j = 1; j <= bl; j++) d[0]![j] = j;
  for (let i = 1; i <= al; i++) {
    for (let j = 1; j <= bl; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i]![j] = Math.min(d[i]![j]!, d[i - 2]![j - 2]! + 1);
      }
    }
  }
  return d[al]![bl]!;
}

/**
 * How many typos a name of this length can have and still count as a misspelling of another:
 * none for 1 to 3 letters (too short to tell), one for 4 to 8, two for longer names.
 */
function typoBudget(length: number): number {
  return length <= 3 ? 0 : length <= 8 ? 1 : 2;
}

/**
 * The known activity that `name` is most likely a misspelling of ("swiming" -> "swimming"), or null
 * if it is already known or nothing is close. Short names must keep their first letter, which stops
 * unrelated words from being merged. `maxTypos` can lower the budget for stricter callers.
 */
export function closestActivity(name: string, known: readonly string[], maxTypos = 2): string | null {
  const n = normaliseActivity(name);
  // Names that differ in a number are different things ("level 3", "level 4"), never typos.
  if (!n || known.includes(n) || /\d/.test(n)) return null;
  const budget = Math.min(typoBudget(n.length), maxTypos);
  if (budget === 0) return null;
  let best: { name: string; dist: number } | null = null;
  for (const k of known) {
    if (Math.abs(k.length - n.length) > budget) continue;
    const dist = editDistance(n, k);
    if (dist === 0 || dist > Math.min(budget, typoBudget(k.length))) continue;
    if (n.length <= 5 && n[0] !== k[0]) continue;
    if (!best || dist < best.dist) best = { name: k, dist };
  }
  return best?.name ?? null;
}

/**
 * Whether what someone typed in a search box plausibly means `candidate`: it appears in it, it is an
 * alias of it, or it is a word-for-word typo of it or of one of its words.
 */
export function activityMatches(query: string, candidate: string): boolean {
  const q = normaliseActivity(query) ?? query.trim().toLowerCase();
  if (!q) return false;
  if (candidate.includes(q) || ACTIVITY_ALIASES[q] === candidate) return true;
  const budget = typoBudget(q.length);
  if (budget === 0) return false;
  return [candidate, ...candidate.split(' ')].some(
    (word) => Math.abs(word.length - q.length) <= budget && editDistance(q, word) <= budget,
  );
}

/**
 * Settles what someone typed into the activity we will store, without asking:
 * their wording, then a known alias ("soccer" -> "football"). Misspellings are NOT changed here;
 * ask first with `closestActivity`, or let the server fix near-certain ones.
 */
export function resolveActivityAlias(input: string): string | null {
  const n = normaliseActivity(input);
  if (!n) return null;
  return ACTIVITY_ALIASES[n] ?? n;
}

/**
 * Maps anything a person or an older app version sends onto the catalog: the exact name, an alias, or
 * a clear misspelling ("swiming" -> "swimming"). Returns null if it is not an activity we support.
 */
export function resolveCatalogActivity(input: string): string | null {
  const n = resolveActivityAlias(input);
  if (!n) return null;
  if (ACTIVITY_IDS.includes(n)) return n;
  return closestActivity(n, ACTIVITY_IDS, 2);
}

/** Activities in use across the app, most popular first, for filters and pickers. */
export type ActivityInfo = { name: string; count: number; category: ActivityCategory; risk: Risk };

export type UpdateInterestsRequest = { interests: Interest[] };
export type UpdateGoalRequest = { title: string; category: Activity };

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
  /** Unique @handle used to find people. Null until chosen (accounts made before usernames existed). */
  username: string | null;
  avatarUrl: string | null;
  bio: string | null;
  city: string;
  neverTried: string | null;
  verified: boolean;
  onboarded: boolean;
  interests: Interest[];
  goal: Goal | null;
  streak: Streak;
  /** Which kinds of push notification this person wants. */
  notificationSettings: NotificationSettings;
  /** Who can see this person's bucket list. */
  bucketVisibility: BucketVisibility;
  followerCount: number;
  followingCount: number;
};

export type OnboardingRequest = {
  name: string;
  username: string;
  interests: Interest[];
  goal: { title: string; category: Activity };
  neverTried: string | null;
};

export type UpdateMeRequest = {
  bucketVisibility?: BucketVisibility;
  name?: string;
  username?: string;
  bio?: string | null;
  city?: string;
  avatarMediaId?: string;
};

export type UsernameCheck = { username: string | null; available: boolean; reason: string | null };

export type PublicProfile = {
  id: string;
  name: string;
  username: string | null;
  avatarUrl: string | null;
  bio: string | null;
  city: string;
  verified: boolean;
  interests: Interest[];
  goal: Goal | null;
  streak: Streak;
  questCount: number;
  meetupCount: number;
  /** Lifetime XP from finished quests. Optional: older servers leave it out. */
  xp?: number;
  followerCount: number;
  followingCount: number;
  /** The viewer follows this person. */
  following: boolean;
  /** This person follows the viewer. */
  followsYou: boolean;
  /** Both follow each other: the friend circle. */
  isFriend: boolean;
  /** The viewer is allowed to open this person's bucket list. */
  bucketVisible: boolean;
  completedQuests: UserQuest[];
  posts: { id: string; mediaUrl: string; mediaKind: MediaKind; activity: Activity; createdAt: string }[];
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
  /** How much care this challenge needs. Medium and high need the person to agree to the safety notes first. */
  risk: Risk;
  /** Safety notes for the activity, shown before accepting. */
  safetyTips: string[];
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

export type CustomQuestRequest = { title: string; activity: Activity; targetCount: number; ackSafety?: boolean };
export type AcceptQuestRequest = { ackSafety?: boolean };
export type UpdateQuestRequest = { title?: string; targetCount?: number };

export type QuestProgress = {
  status: UserQuestStatus;
  progress: number;
  target: number;
  streak: number;
  longest: number;
};

// --- Media ------------------------------------------------------------------

export const MAX_IMAGE_BYTES = 6 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
export const MAX_VIDEO_SECONDS = 30;

export type MediaKind = 'image' | 'video';

/** What the server can do right now. Video needs object storage to be set up. */
export type MediaConfig = {
  storage: boolean;
  video: boolean;
  maxImageBytes: number;
  maxVideoBytes: number;
  maxVideoSeconds: number;
};

/** Where to send a file: PUT the bytes to `uploadUrl` with `headers`. `direct` means a storage URL (no sign-in header). */
export type MediaUpload = {
  id: string;
  uploadUrl: string;
  method: 'PUT';
  headers: Record<string, string>;
  direct: boolean;
};

// --- Posts ------------------------------------------------------------------

export type Coords = { lat: number; lng: number };

export type CreatePostRequest = {
  userQuestId: string;
  mediaId: string;
  /** For a video: a still image shown in grids and previews. */
  thumbMediaId?: string | null;
  caption: string | null;
  feelingTag: string | null;
  visibility: Visibility;
  location: Coords | null;
  /** A place name to show on the post. Optional; the exact position is never shown. */
  placeName?: string | null;
  /** Extra hashtags besides the ones typed in the caption. */
  tags?: string[];
  /** People to tag in the photo, by id. They are told. */
  tagged?: string[];
};

export type CreatePostResponse = { postId: string; progress: QuestProgress };

export type FeedPost = {
  id: string;
  author: { id: string; name: string; username: string | null; avatarUrl: string | null };
  activity: Activity;
  questTitle: string | null;
  mediaUrl: string;
  mediaKind: MediaKind;
  /** A still for a video (grids, previews); null for photos. */
  thumbUrl: string | null;
  caption: string | null;
  feelingTag: string | null;
  /** A place the author chose to name ("Marina Beach"). */
  placeName: string | null;
  /** Hashtags from the caption and any added as tags, lowercase, without the #. */
  tags: string[];
  /** People mentioned in the caption or tagged in the photo. */
  mentions: { id: string; username: string; name: string }[];
  visibility: Visibility;
  createdAt: string;
  /** Set when the author changed the caption, feeling or visibility after posting. */
  editedAt: string | null;
  distanceKm: number | null;
  reactions: Record<ReactionType, number>;
  myReactions: ReactionType[];
  commentCount: number;
  /** The post finished its quest (the last session of it). */
  questCompleted: boolean;
  /** Name of the most recent person to give Respect, for "Respect from X and N others". */
  respectBy: string | null;
  /** Saved by the viewer. */
  saved: boolean;
};

export type UpdatePostRequest = {
  caption?: string | null;
  feelingTag?: string | null;
  visibility?: Visibility;
  placeName?: string | null;
  tags?: string[];
};

export type Comment = {
  id: string;
  author: { id: string; name: string; username: string | null; avatarUrl: string | null };
  body: string;
  createdAt: string;
  editedAt: string | null;
  /** The comment this one replies to, or null for a top-level comment. */
  parentId: string | null;
  /** Respect given to the comment. */
  likes: number;
  liked: boolean;
  replyCount: number;
  mentions: { id: string; username: string }[];
};

export type CreateCommentRequest = { body: string; parentId?: string | null };

// --- Chat -------------------------------------------------------------------

export type Person = { id: string; name: string; username: string | null; avatarUrl: string | null };

export type Conversation = {
  id: string;
  kind: 'direct' | 'group';
  /** The other person in a direct chat. For a group, the most recent sender or the first member. */
  peer: Person;
  /** Group name; null for a direct chat. */
  name: string | null;
  memberCount: number;
  lastMessage: string | null;
  lastMessageAt: string;
  unread: boolean;
  muted: boolean;
};

export type ConversationDetail = {
  id: string;
  kind: 'direct' | 'group';
  name: string | null;
  peer: Person;
  members: (Person & { admin: boolean })[];
  muted: boolean;
  /** When the other person (direct chats) last opened the chat, for "Seen". */
  peerReadAt: string | null;
};

export type Message = {
  id: string;
  conversationId: string;
  senderId: string;
  /** Who sent it, for showing names in groups. */
  sender: { id: string; name: string } | null;
  /** A system line such as "Asha added Ravi" or "Missed video call". */
  kind: 'text' | 'system';
  body: string;
  sentAt: string;
  editedAt: string | null;
};

export type CreateGroupRequest = { name: string; memberIds: string[] };
export const MAX_GROUP_MEMBERS = 30;

// --- Calls ------------------------------------------------------------------

export type CallMode = 'voice' | 'video';
export type IceServer = { urls: string | string[]; username?: string; credential?: string };
export type CallInfo = { id: string; conversationId: string; mode: CallMode; from: Person };

/** What a phone sends to set up a call. The API relays these between the two people. */
export type CallSignal =
  | { type: 'call_invite'; conversationId: string; mode: CallMode }
  | { type: 'call_accept'; callId: string }
  | { type: 'call_decline'; callId: string }
  | { type: 'call_end'; callId: string }
  | { type: 'call_offer'; callId: string; sdp: string }
  | { type: 'call_answer'; callId: string; sdp: string }
  | { type: 'call_ice'; callId: string; candidate: string };

/** Events pushed over the /v1/ws socket. */
export type ServerEvent =
  | { type: 'message'; message: Message }
  | { type: 'message_updated'; message: Message }
  | { type: 'message_deleted'; conversationId: string; messageId: string }
  | { type: 'typing'; conversationId: string; userId: string }
  | { type: 'read'; conversationId: string; userId: string; at: string }
  | { type: 'notification'; unread: number }
  | { type: 'call_ringing'; call: CallInfo }
  | { type: 'call_started'; callId: string; ice: IceServer[]; you: 'caller' | 'callee' }
  | { type: 'call_offer'; callId: string; sdp: string }
  | { type: 'call_answer'; callId: string; sdp: string }
  | { type: 'call_ice'; callId: string; candidate: string }
  | { type: 'call_ended'; callId: string; reason: 'ended' | 'declined' | 'missed' | 'busy' | 'failed' };

// --- Social graph -----------------------------------------------------------

export type PersonCard = Person & {
  city: string;
  following: boolean;
  followsYou: boolean;
  /** For suggestions: why this person is shown ("2 shared activities"). */
  reason?: string;
};

// --- Notifications ----------------------------------------------------------

export type NotificationType =
  | 'follow'
  | 'respect'
  | 'comment'
  | 'reply'
  | 'comment_like'
  | 'mention'
  | 'tagged'
  | 'group_added'
  | 'quest_new'
  | 'quest_reminder'
  | 'friend_done'
  | 'challenge'
  | 'challenge_accepted'
  | 'bucket_done';

/** Switches for the kinds of push notification. */
export type NotificationSettings = {
  messages: boolean;
  quests: boolean;
  social: boolean;
  friends: boolean;
  calls: boolean;
};
export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  messages: true,
  quests: true,
  social: true,
  friends: true,
  calls: true,
};

export type AppNotification = {
  id: string;
  type: NotificationType;
  actor: Person | null;
  text: string;
  /** Where tapping it goes, such as /post/<id>. */
  url: string;
  mediaUrl: string | null;
  createdAt: string;
  read: boolean;
  /** Set for a challenge that can still be accepted or declined. */
  challengeId: string | null;
};

export type NotificationList = { items: AppNotification[]; unread: number };

// --- Challenges between friends ---------------------------------------------

export type ChallengeRequest = { toUserId: string; questId: string; note?: string | null };

// --- Bucket list ------------------------------------------------------------

export type BucketVisibility = 'private' | 'friends' | 'public';

export type BucketItem = {
  id: string;
  year: number;
  title: string;
  /** An activity from the catalog, if the item belongs to one. */
  activity: Activity | null;
  /** When the person wants it done by (YYYY-MM-DD). Optional. */
  targetDate: string | null;
  notes: string | null;
  done: boolean;
  doneAt: string | null;
  createdAt: string;
};

export type BucketList = { year: number; items: BucketItem[]; visibility: BucketVisibility };
export type CreateBucketItem = {
  year: number;
  title: string;
  activity?: Activity | null;
  targetDate?: string | null;
  notes?: string | null;
};
export type UpdateBucketItem = Partial<Omit<CreateBucketItem, 'year'>> & { done?: boolean };

// --- Tags -------------------------------------------------------------------

export type TagInfo = { tag: string; count: number };

/** Hashtags in a caption: "#sunrise #Marina_Beach" gives ["sunrise", "marina_beach"]. */
export function extractTags(text: string | null | undefined): string[] {
  const found = new Set<string>();
  for (const m of (text ?? '').matchAll(/(?:^|[^\w&])#([\p{L}\p{M}\p{N}_]{2,30})/gu)) found.add(m[1]!.toLowerCase());
  return [...found];
}

/** @usernames in a caption, lowercase, without the @. Whether they exist is the server's business. */
export function extractMentions(text: string | null | undefined): string[] {
  const found = new Set<string>();
  for (const m of (text ?? '').matchAll(/(?:^|[^\w@.])@([a-zA-Z][a-zA-Z0-9_.]{2,19})/g)) {
    const name = m[1]!.toLowerCase().replace(/[._]+$/, '');
    if (name.length >= 3) found.add(name);
  }
  return [...found];
}

export const normaliseTag = (tag: string): string | null => {
  const t = tag.trim().replace(/^#+/, '').toLowerCase();
  return /^[\p{L}\p{M}\p{N}_]{2,30}$/u.test(t) ? t : null;
};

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

export type UpdateMeetupRequest = Partial<
  Pick<
    CreateMeetupRequest,
    'title' | 'placeName' | 'location' | 'startsAt' | 'maxPeople' | 'notes' | 'beginnerFriendly' | 'womenOnly'
  >
>;

export type Venue = { id: string; name: string; location: Coords; distanceKm: number };

// --- Discovery and activity -------------------------------------------------

export type PersonResult = {
  id: string;
  name: string;
  username: string | null;
  avatarUrl: string | null;
  city: string;
  following: boolean;
  followsYou: boolean;
};
export type SearchResult = { people: PersonResult[]; activities: string[]; tags: TagInfo[] };

/** Something that happened to your posts: a Respect or a comment from someone else. */
export type ActivityItem = {
  id: string;
  kind: 'respect' | 'comment';
  actor: { id: string; name: string; avatarUrl: string | null };
  postId: string;
  mediaUrl: string;
  body: string | null;
  createdAt: string;
};

// --- Safety -----------------------------------------------------------------

export type ReportRequest = { targetType: ReportTarget; targetId: string; reason: string };
export type BlockedUser = { id: string; name: string };
