import { GridFSBucket, MongoClient, type Collection, type Db, type ObjectId } from 'mongodb';
import type {
  BucketVisibility,
  NotificationSettings,
  NotificationType,
  Activity,
  Interest,
  QuestType,
  ReactionType,
  ReportTarget,
  Streak,
  UserQuestStatus,
  Visibility,
} from '../../shared/api.js';
import type { GeoPoint } from './lib/geo.js';

// --- Documents --------------------------------------------------------------

export type UserDoc = {
  _id: ObjectId;
  phone: string;
  name: string;
  username?: string; // unique, lowercase; missing on accounts made before usernames existed
  bio: string | null;
  avatarMediaId: ObjectId | null;
  city: string;
  location: GeoPoint | null;
  neverTried: string | null;
  verified: boolean;
  onboarded: boolean;
  interests: Interest[];
  streak: Streak;
  /** Missing keys mean "on". */
  notifPrefs?: Partial<NotificationSettings>;
  bucketVisibility?: BucketVisibility;
  /** The India week (Monday) the "new quests" push went out for, and the day the streak reminder did. */
  lastQuestPushWeek?: string;
  lastReminderOn?: string;
  createdAt: Date;
};

export type GoalDoc = {
  _id: ObjectId;
  userId: ObjectId;
  title: string;
  category: Activity;
  status: 'active' | 'done' | 'dropped';
  createdAt: Date;
};

export type QuestDoc = {
  _id: ObjectId;
  title: string;
  activity: Activity;
  type: QuestType;
  difficulty: 1 | 2 | 3;
  description: string;
  targetCount: number;
  xp: number;
  authorId: ObjectId | null; // null = library quest
  generated?: boolean; // a template made for an activity with no hand-written quests
  createdAt: Date;
};

export type UserQuestDoc = {
  _id: ObjectId;
  userId: ObjectId;
  questId: ObjectId;
  status: UserQuestStatus;
  progress: number;
  weekStart: string;
  /** When the person agreed to the safety notes, for activities that need it. */
  safetyAckedAt?: Date | null;
  startedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
};

export type PostDoc = {
  _id: ObjectId;
  userId: ObjectId;
  userQuestId: ObjectId;
  activity: Activity;
  mediaId: ObjectId;
  caption: string | null;
  feelingTag: string | null;
  visibility: Visibility;
  location: GeoPoint | null;
  reactionCounts: Record<ReactionType, number>;
  mediaKind?: 'image' | 'video'; // missing on older posts, which are photos
  thumbId?: ObjectId | null; // a photo shown in place of a video in grids and previews
  commentCount: number;
  placeName?: string | null;
  tags?: string[];
  mentions?: ObjectId[];
  counted?: boolean; // false when this post did not move quest progress (the quest was already complete)
  editedAt?: Date | null;
  createdAt: Date;
};

/** A photo or video kept in object storage (Blomp). Older photos live in GridFS and have no row here. */
export type MediaItemDoc = {
  _id: ObjectId;
  ownerId: ObjectId;
  kind: 'image' | 'video';
  contentType: string;
  key: string;
  size: number;
  status: 'pending' | 'ready';
  createdAt: Date;
  readyAt?: Date;
};

export type ReactionDoc = { _id: ObjectId; postId: ObjectId; userId: ObjectId; type: ReactionType; createdAt: Date };
export type SaveDoc = { _id: ObjectId; userId: ObjectId; postId: ObjectId; createdAt: Date };
export type CommentDoc = {
  _id: ObjectId;
  postId: ObjectId;
  userId: ObjectId;
  body: string;
  createdAt: Date;
  editedAt?: Date | null;
  parentId?: ObjectId | null;
  likeCount?: number;
  replyCount?: number;
  mentions?: ObjectId[];
};
export type CommentLikeDoc = { _id: ObjectId; commentId: ObjectId; userId: ObjectId; createdAt: Date };

export type FollowDoc = { _id: ObjectId; followerId: ObjectId; followeeId: ObjectId; createdAt: Date };

export type NotificationDoc = {
  _id: ObjectId;
  userId: ObjectId;
  type: NotificationType;
  actorId: ObjectId | null;
  text: string;
  url: string;
  postId?: ObjectId | null;
  commentId?: ObjectId | null;
  mediaId?: ObjectId | null;
  challengeId?: ObjectId | null;
  /** Several of the same thing (Respect on one post) collapse into one row with a count. */
  count?: number;
  readAt: Date | null;
  createdAt: Date;
};

export type ChallengeDoc = {
  _id: ObjectId;
  fromId: ObjectId;
  toId: ObjectId;
  questId: ObjectId;
  note: string | null;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: Date;
};

export type BucketItemDoc = {
  _id: ObjectId;
  userId: ObjectId;
  year: number;
  title: string;
  activity: string | null;
  targetDate: string | null;
  notes: string | null;
  done: boolean;
  doneAt: Date | null;
  createdAt: Date;
};

export type ConversationDoc = {
  _id: ObjectId;
  kind?: 'direct' | 'group'; // missing on older chats, which are direct
  pairKey?: string; // direct chats only: sorted participant ids, unique, so there is one 1:1 chat per pair
  participants: ObjectId[];
  name?: string | null;
  adminIds?: ObjectId[];
  mutedBy?: ObjectId[];
  /** Anyone with this code can join the group (until an admin resets it). */
  inviteCode?: string;
  lastMessage: string | null;
  lastSenderId: ObjectId | null;
  lastMessageAt: Date;
  lastReadAt: Record<string, Date>;
  createdAt: Date;
};

export type MessageDoc = {
  kind?: 'text' | 'system';
  _id: ObjectId;
  conversationId: ObjectId;
  senderId: ObjectId;
  body: string;
  sentAt: Date;
  editedAt?: Date | null;
};

export type MeetupDoc = {
  _id: ObjectId;
  hostId: ObjectId;
  activity: Activity;
  title: string;
  placeName: string;
  location: GeoPoint;
  startsAt: Date;
  maxPeople: number;
  attendees: ObjectId[]; // includes the host; capacity is checked atomically on this array
  notes: string | null;
  beginnerFriendly: boolean;
  womenOnly: boolean;
  cancelled: boolean;
  createdAt: Date;
};

export type VenueDoc = { _id: ObjectId; city: string; name: string; activity: Activity; location: GeoPoint };
export type BlockDoc = { _id: ObjectId; blockerId: ObjectId; blockedId: ObjectId; createdAt: Date };
export type ReportDoc = {
  _id: ObjectId;
  reporterId: ObjectId;
  targetType: ReportTarget;
  targetId: ObjectId;
  reason: string;
  status: 'open' | 'actioned' | 'dismissed';
  createdAt: Date;
};
export type SessionDoc = { _id: ObjectId; userId: ObjectId; tokenHash: string; expiresAt: Date; createdAt: Date };
export type OtpDoc = {
  _id: ObjectId;
  phone: string;
  codeHash: string;
  attempts: number;
  sentAt: Date;
  expiresAt: Date;
};
export type PushTokenDoc = { _id: ObjectId; userId: ObjectId; token: string; updatedAt: Date };

// --- Access -----------------------------------------------------------------

export type Collections = ReturnType<typeof collections>;

export function collections(db: Db) {
  return {
    users: db.collection<UserDoc>('users'),
    goals: db.collection<GoalDoc>('goals'),
    quests: db.collection<QuestDoc>('quests'),
    userQuests: db.collection<UserQuestDoc>('userQuests'),
    posts: db.collection<PostDoc>('posts'),
    reactions: db.collection<ReactionDoc>('reactions'),
    comments: db.collection<CommentDoc>('comments'),
    saves: db.collection<SaveDoc>('saves'),
    follows: db.collection<FollowDoc>('follows'),
    notifications: db.collection<NotificationDoc>('notifications'),
    commentLikes: db.collection<CommentLikeDoc>('commentLikes'),
    challenges: db.collection<ChallengeDoc>('challenges'),
    bucketItems: db.collection<BucketItemDoc>('bucketItems'),
    mediaItems: db.collection<MediaItemDoc>('mediaItems'),
    conversations: db.collection<ConversationDoc>('conversations'),
    messages: db.collection<MessageDoc>('messages'),
    meetups: db.collection<MeetupDoc>('meetups'),
    venues: db.collection<VenueDoc>('venues'),
    blocks: db.collection<BlockDoc>('blocks'),
    reports: db.collection<ReportDoc>('reports'),
    sessions: db.collection<SessionDoc>('sessions'),
    otps: db.collection<OtpDoc>('otps'),
    pushTokens: db.collection<PushTokenDoc>('pushTokens'),
  };
}

export type Database = Collections & { db: Db; media: GridFSBucket; close: () => Promise<void> };

export async function connectDatabase(uri: string, dbName: string): Promise<Database> {
  const client = new MongoClient(uri, { appName: 'reviva-api' });
  await client.connect();
  const db = client.db(dbName);
  const database: Database = {
    ...collections(db),
    db,
    media: new GridFSBucket(db, { bucketName: 'media' }),
    close: () => client.close(),
  };
  await ensureIndexes(database);
  return database;
}

/** Idempotent: safe to run on every start. */
export async function ensureIndexes(d: Collections) {
  // The pairKey index used to cover every chat. Groups have none, so it became partial: replace the old one.
  const old = await d.conversations.indexes().catch(() => []);
  const stale = old.find((i) => i.name === 'pairKey_1' && !i.partialFilterExpression);
  if (stale) await d.conversations.dropIndex('pairKey_1').catch(() => {});
  await Promise.all([
    d.users.createIndex({ phone: 1 }, { unique: true }),
    d.users.createIndex({ username: 1 }, { unique: true, partialFilterExpression: { username: { $type: 'string' } } }),
    d.users.createIndex({ location: '2dsphere' }, { sparse: true }),
    d.goals.createIndex({ userId: 1 }, { unique: true, partialFilterExpression: { status: 'active' } }),
    d.quests.createIndex({ type: 1, activity: 1, difficulty: 1 }),
    d.quests.createIndex({ title: 1, authorId: 1 }),
    d.userQuests.createIndex({ userId: 1, questId: 1, weekStart: 1 }, { unique: true }),
    d.userQuests.createIndex({ userId: 1, weekStart: 1, createdAt: 1 }),
    d.userQuests.createIndex({ userId: 1, status: 1, completedAt: -1 }),
    d.posts.createIndex({ createdAt: -1 }),
    d.posts.createIndex({ userId: 1, createdAt: -1 }),
    d.posts.createIndex({ location: '2dsphere' }, { sparse: true }),
    d.posts.createIndex({ mediaId: 1 }),
    d.reactions.createIndex({ postId: 1, userId: 1, type: 1 }, { unique: true }),
    d.comments.createIndex({ postId: 1, createdAt: 1 }),
    d.mediaItems.createIndex({ ownerId: 1, createdAt: -1 }),
    d.mediaItems.createIndex({ status: 1, createdAt: 1 }),
    d.saves.createIndex({ userId: 1, postId: 1 }, { unique: true }),
    d.saves.createIndex({ userId: 1, createdAt: -1 }),
    d.saves.createIndex({ postId: 1 }),
    d.reactions.createIndex({ postId: 1, type: 1, createdAt: -1 }),
    d.conversations.createIndex(
      { inviteCode: 1 },
      { unique: true, partialFilterExpression: { inviteCode: { $type: 'string' } } },
    ),
    d.follows.createIndex({ followerId: 1, followeeId: 1 }, { unique: true }),
    d.follows.createIndex({ followeeId: 1, createdAt: -1 }),
    d.follows.createIndex({ followerId: 1, createdAt: -1 }),
    d.notifications.createIndex({ userId: 1, createdAt: -1 }),
    d.notifications.createIndex({ userId: 1, readAt: 1 }),
    d.commentLikes.createIndex({ commentId: 1, userId: 1 }, { unique: true }),
    d.commentLikes.createIndex({ userId: 1, commentId: 1 }),
    d.challenges.createIndex({ toId: 1, status: 1, createdAt: -1 }),
    d.bucketItems.createIndex({ userId: 1, year: 1, createdAt: 1 }),
    d.posts.createIndex({ tags: 1, createdAt: -1 }),
    d.posts.createIndex({ mentions: 1, createdAt: -1 }),
    d.comments.createIndex({ parentId: 1, createdAt: 1 }),
    // Groups have no pairKey, so uniqueness only covers chats that have one.
    d.conversations.createIndex(
      { pairKey: 1 },
      { unique: true, partialFilterExpression: { pairKey: { $type: 'string' } } },
    ),
    d.conversations.createIndex({ participants: 1, lastMessageAt: -1 }),
    d.messages.createIndex({ conversationId: 1, sentAt: -1 }),
    d.meetups.createIndex({ location: '2dsphere' }),
    d.meetups.createIndex({ startsAt: 1 }),
    d.venues.createIndex({ location: '2dsphere' }),
    d.venues.createIndex({ city: 1, name: 1 }, { unique: true }),
    d.blocks.createIndex({ blockerId: 1, blockedId: 1 }, { unique: true }),
    d.blocks.createIndex({ blockedId: 1 }),
    d.reports.createIndex({ status: 1, createdAt: -1 }),
    d.sessions.createIndex({ tokenHash: 1 }, { unique: true }),
    d.sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    d.otps.createIndex({ phone: 1 }, { unique: true }),
    d.otps.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    d.pushTokens.createIndex({ token: 1 }, { unique: true }),
    d.pushTokens.createIndex({ userId: 1 }),
  ]);
}
