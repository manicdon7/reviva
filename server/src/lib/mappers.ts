import type { ObjectId } from 'mongodb';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  catalogEntry,
  type Goal,
  type Me,
  type Quest,
  type UserQuest,
} from '../../../shared/api.js';
import type { GoalDoc, QuestDoc, UserDoc, UserQuestDoc } from '../db.js';

/** Media is served by the API, so URLs are relative to the API base. */
export const mediaUrl = (id: ObjectId) => `/v1/media/${id.toHexString()}`;
export const avatarUrl = (u: Pick<UserDoc, 'avatarMediaId'>) => (u.avatarMediaId ? mediaUrl(u.avatarMediaId) : null);
export const iso = (d: Date | null) => (d ? d.toISOString() : null);

export function toGoal(g: GoalDoc | null): Goal | null {
  return g ? { id: g._id.toHexString(), title: g.title, category: g.category } : null;
}

export function toMe(
  u: UserDoc,
  goal: GoalDoc | null,
  counts: { followers: number; following: number } = { followers: 0, following: 0 },
): Me {
  return {
    id: u._id.toHexString(),
    phone: u.phone,
    name: u.name,
    username: u.username ?? null,
    avatarUrl: avatarUrl(u),
    bio: u.bio,
    city: u.city,
    neverTried: u.neverTried,
    verified: u.verified,
    onboarded: u.onboarded,
    interests: u.interests,
    goal: toGoal(goal),
    streak: u.streak,
    notificationSettings: { ...DEFAULT_NOTIFICATION_SETTINGS, ...(u.notifPrefs ?? {}) },
    bucketVisibility: u.bucketVisibility ?? 'friends',
    followerCount: counts.followers,
    followingCount: counts.following,
  };
}

export function toQuest(q: QuestDoc): Quest {
  return {
    id: q._id.toHexString(),
    title: q.title,
    activity: q.activity,
    type: q.type,
    difficulty: q.difficulty,
    description: q.description,
    targetCount: q.targetCount,
    xp: q.xp,
    custom: q.authorId !== null,
    risk: catalogEntry(q.activity)?.risk ?? 'low',
    safetyTips: catalogEntry(q.activity)?.tips ?? [],
  };
}

export function toUserQuest(uq: UserQuestDoc, q: QuestDoc): UserQuest {
  return {
    id: uq._id.toHexString(),
    status: uq.status,
    progress: uq.progress,
    weekStart: uq.weekStart,
    startedAt: iso(uq.startedAt),
    completedAt: iso(uq.completedAt),
    quest: toQuest(q),
  };
}
