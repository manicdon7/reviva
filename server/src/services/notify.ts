import { ObjectId } from 'mongodb';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  type NotificationSettings,
  type NotificationType,
} from '../../../shared/api.js';
import type { Collections } from '../db.js';
import type { PushService } from './push.js';
import type { RealtimeHub } from './realtime.js';
import { blockedIds } from './safety.js';

type Category = 'social' | 'quests' | 'friends';

/** What each kind of notification says (after the person's name) and which setting controls it. */
const KINDS: Record<
  NotificationType,
  { category: Category; channel: string; body: (subject: string, n: number) => string }
> = {
  follow: { category: 'social', channel: 'social', body: () => 'started following you' },
  respect: {
    category: 'social',
    channel: 'social',
    body: (_s, n) =>
      n > 1 ? `and ${n - 1} ${n === 2 ? 'other' : 'others'} gave Respect to your post` : 'gave Respect to your post',
  },
  comment: { category: 'social', channel: 'social', body: (s) => `commented: "${s}"` },
  reply: { category: 'social', channel: 'social', body: (s) => `replied to you: "${s}"` },
  comment_like: {
    category: 'social',
    channel: 'social',
    body: (_s, n) =>
      n > 1
        ? `and ${n - 1} ${n === 2 ? 'other' : 'others'} gave Respect to your comment`
        : 'gave Respect to your comment',
  },
  mention: { category: 'social', channel: 'social', body: (s) => (s ? `mentioned you: "${s}"` : 'mentioned you') },
  tagged: { category: 'social', channel: 'social', body: () => 'tagged you in a post' },
  group_added: { category: 'social', channel: 'social', body: (s) => `added you to the group ${s}` },
  quest_new: { category: 'quests', channel: 'quests', body: (s) => s },
  quest_reminder: { category: 'quests', channel: 'quests', body: (s) => s },
  friend_done: { category: 'friends', channel: 'friends', body: (s) => `finished "${s}"` },
  challenge: { category: 'friends', channel: 'friends', body: (s) => `challenged you: ${s}` },
  challenge_accepted: { category: 'friends', channel: 'friends', body: (s) => `accepted your challenge: ${s}` },
  bucket_done: { category: 'friends', channel: 'friends', body: (s) => `ticked off "${s}" on their bucket list` },
};

export type NotifyInput = {
  type: NotificationType;
  actorId?: ObjectId | null;
  /** The quoted bit: a comment snippet, a quest title, a group name. */
  subject?: string;
  url: string;
  postId?: ObjectId | null;
  commentId?: ObjectId | null;
  mediaId?: ObjectId | null;
  challengeId?: ObjectId | null;
};

const snippet = (s: string, n = 80) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const COLLAPSIBLE = new Set<NotificationType>(['respect', 'comment_like']);

export type Notifier = ReturnType<typeof createNotifier>;

/**
 * Tells a person something happened. It checks their settings and blocks, keeps a row for the in-app
 * list, tells any open app to update its badge, and sends a push. Respect on the same post or comment
 * collapses into one row ("Asha and 3 others") and only the first one pushes. Never throws.
 */
export function createNotifier(deps: { db: Collections; push: PushService; hub: RealtimeHub; clock: () => Date }) {
  const { db, push, hub, clock } = deps;

  async function unread(userId: ObjectId) {
    return db.notifications.countDocuments({ userId, readAt: null });
  }

  async function emitUnsafe(userId: ObjectId, n: NotifyInput) {
    if (n.actorId && n.actorId.equals(userId)) return;
    const kind = KINDS[n.type];

    const user = await db.users.findOne({ _id: userId }, { projection: { notifPrefs: 1, onboarded: 1 } });
    if (!user?.onboarded) return;
    if (n.actorId && (await blockedIds(db, userId)).some((b) => b.equals(n.actorId!))) return;
    const prefs = { ...DEFAULT_NOTIFICATION_SETTINGS, ...(user.notifPrefs ?? {}) } satisfies NotificationSettings;
    if (!prefs[kind.category]) return;

    const actor = n.actorId
      ? await db.users.findOne({ _id: n.actorId }, { projection: { name: 1, username: 1 } })
      : null;
    const who = actor?.name || (actor?.username ? `@${actor.username}` : 'Someone');
    const subject = snippet(n.subject ?? '');
    const now = clock();

    // Collapse: one unread row per post or comment for Respect, bumped instead of repeated.
    let count = 1;
    let pushIt = true;
    if (COLLAPSIBLE.has(n.type)) {
      const filter = {
        userId,
        type: n.type,
        readAt: null,
        ...(n.postId ? { postId: n.postId } : {}),
        ...(n.commentId ? { commentId: n.commentId } : {}),
      };
      const existing = await db.notifications.findOne(filter);
      if (existing) {
        count = (existing.count ?? 1) + 1;
        await db.notifications.updateOne(
          { _id: existing._id },
          { $set: { count, createdAt: now, text: `${who} ${kind.body(subject, count)}`, actorId: n.actorId ?? null } },
        );
        pushIt = false;
      }
    }
    if (!COLLAPSIBLE.has(n.type) || count === 1) {
      await db.notifications.insertOne({
        _id: new ObjectId(),
        userId,
        type: n.type,
        actorId: n.actorId ?? null,
        text: n.actorId ? `${who} ${kind.body(subject, 1)}` : kind.body(subject, 1),
        url: n.url,
        postId: n.postId ?? null,
        commentId: n.commentId ?? null,
        mediaId: n.mediaId ?? null,
        challengeId: n.challengeId ?? null,
        count: 1,
        readAt: null,
        createdAt: now,
      });
    }

    hub.publish(userId, { type: 'notification', unread: await unread(userId) });
    if (pushIt && !hub.isOnline(userId)) {
      push.notify(userId, {
        title: n.actorId ? who : 'Reviva',
        body: kind.body(subject, 1),
        data: { url: n.url, type: n.type },
        channelId: kind.channel,
      });
    }
  }

  return {
    emit(userId: ObjectId, n: NotifyInput): void {
      emitUnsafe(userId, n).catch(() => {});
    },
    /** Awaitable version for tests and for flows that want to be sure. */
    emitNow: emitUnsafe,
    unread,
  };
}
