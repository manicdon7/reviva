import { MongoServerError, ObjectId } from 'mongodb';
import {
  catalogEntry,
  type QuestProgress,
  type QuestType,
  type SkillLevel,
  type UserQuest,
} from '../../../shared/api.js';
import type { Collections, QuestDoc, UserQuestDoc } from '../db.js';
import { notFound } from '../lib/errors.js';
import { toUserQuest } from '../lib/mappers.js';
import { istDate, istWeekStart, istYesterday } from '../lib/time.js';

const TYPES: QuestType[] = ['daily', 'weekly', 'stretch'];
const MAX_DIFFICULTY: Record<SkillLevel, number> = { beginner: 2, intermediate: 2, advanced: 3 };

const isDuplicateKey = (e: unknown) => e instanceof MongoServerError && e.code === 11000;
const pick = <T>(items: T[]): T | undefined => items[Math.floor(Math.random() * items.length)];

/** This week's quests (skipped ones left out), oldest first. */
export async function listWeek(db: Collections, userId: ObjectId, now: Date): Promise<UserQuest[]> {
  const rows = await db.userQuests
    .aggregate<UserQuestDoc & { quest: QuestDoc }>([
      { $match: { userId, weekStart: istWeekStart(now), status: { $ne: 'skipped' } } },
      { $sort: { createdAt: 1 } },
      { $lookup: { from: 'quests', localField: 'questId', foreignField: '_id', as: 'quest' } },
      { $unwind: '$quest' },
    ])
    .toArray();
  return rows.map((r) => toUserQuest(r, r.quest));
}

const WEEKS_NO_REPEAT = 4;

/**
 * Offers up to 1 daily, 1 weekly and 1 stretch library quest for the current week.
 *
 * - Daily comes from the main goal. Weekly comes from the main goal too, unless the person follows
 *   other activities, in which case it rotates to the one they have done least lately, so a week
 *   has variety.
 * - Difficulty follows their skill level, and rises one step after five finished quests in that
 *   activity.
 * - A quest they were offered in the last four weeks is not offered again.
 * - Stretch comes from an activity outside their interests, in a different category when possible,
 *   and is always easy ("try something new").
 *
 * Safe to call repeatedly and concurrently.
 */
export async function assignWeek(db: Collections, userId: ObjectId, now: Date): Promise<UserQuest[]> {
  const weekStart = istWeekStart(now);
  const since = new Date(now.getTime() - WEEKS_NO_REPEAT * 7 * 24 * 60 * 60 * 1000);
  const [user, goal, thisWeek, recent, completedByActivity] = await Promise.all([
    db.users.findOne({ _id: userId }, { projection: { interests: 1 } }),
    db.goals.findOne({ userId, status: 'active' }),
    db.userQuests
      .aggregate<UserQuestDoc & { quest: QuestDoc }>([
        { $match: { userId, weekStart } },
        { $lookup: { from: 'quests', localField: 'questId', foreignField: '_id', as: 'quest' } },
        { $unwind: '$quest' },
      ])
      .toArray(),
    db.userQuests.find({ userId, createdAt: { $gte: since } }, { projection: { questId: 1 } }).toArray(),
    db.userQuests
      .aggregate<{ _id: string; n: number }>([
        { $match: { userId, status: 'completed' } },
        { $lookup: { from: 'quests', localField: 'questId', foreignField: '_id', as: 'quest' } },
        { $unwind: '$quest' },
        { $group: { _id: '$quest.activity', n: { $sum: 1 } } },
      ])
      .toArray(),
  ]);
  if (!user) throw notFound('Your account');

  const level = new Map(user.interests.map((i) => [i.activity, i.skillLevel]));
  const done = new Map(completedByActivity.map((r) => [r._id, r.n]));
  const goalActivity = goal?.category ?? null;
  const avoid = new Set([
    ...recent.map((r) => r.questId.toHexString()),
    ...thisWeek.map((r) => r.questId.toHexString()),
  ]);
  const usedQuestIds = thisWeek.map((uq) => uq.questId);
  const followed = [...level.keys()];
  const followedCategories = new Set(followed.map((a) => catalogEntry(a)?.category));

  const maxDifficulty = (activity: string) => {
    const base = MAX_DIFFICULTY[level.get(activity) ?? 'beginner'];
    return Math.min(3, base + ((done.get(activity) ?? 0) >= 5 ? 1 : 0));
  };

  for (const type of TYPES) {
    const covered = thisWeek.some(
      (uq) => uq.quest.authorId === null && uq.quest.type === type && uq.status !== 'skipped',
    );
    if (covered) continue;

    const candidates = await db.quests.find({ type, authorId: null, _id: { $nin: usedQuestIds } }).toArray();
    const fresh = (qs: QuestDoc[]) => {
      const unseen = qs.filter((q) => !avoid.has(q._id.toHexString()));
      return unseen.length ? unseen : qs; // never run out: repeat only when nothing new is left
    };

    let pool: QuestDoc[];
    if (type === 'stretch') {
      const outside = candidates.filter(
        (q) => !level.has(q.activity) && q.activity !== goalActivity && q.difficulty === 1,
      );
      const newCategory = outside.filter((q) => !followedCategories.has(catalogEntry(q.activity)?.category));
      pool = newCategory.length ? newCategory : outside;
    } else {
      // Which activity this quest is for: the goal, or (for weekly) the interest done least lately.
      let target = goalActivity;
      if (type === 'weekly' && followed.length > 1) {
        const others = followed.filter((a) => a !== goalActivity);
        const rotating = [...others].sort((x, y) => (done.get(x) ?? 0) - (done.get(y) ?? 0))[0];
        const alreadyDaily = thisWeek.find((uq) => uq.quest.type === 'daily')?.quest.activity;
        target = rotating && rotating !== alreadyDaily ? rotating : (goalActivity ?? rotating ?? null);
      }
      const forActivity = (name: string | null) =>
        candidates.filter((q) => q.activity === name && q.difficulty <= maxDifficulty(q.activity));
      pool = target ? forActivity(target) : [];
      if (pool.length === 0)
        pool = candidates.filter((q) => level.has(q.activity) && q.difficulty <= maxDifficulty(q.activity));
      if (pool.length === 0 && goalActivity) pool = forActivity(goalActivity);
    }

    // Harder quests suit the top of the allowed range: prefer the hardest allowed, then random.
    const fits = fresh(pool);
    const top = Math.max(0, ...fits.map((q) => q.difficulty));
    const ranked = type === 'stretch' ? fits : fits.filter((q) => q.difficulty >= Math.max(1, top - 1));
    const chosen = pick(ranked.length ? ranked : fits);
    if (!chosen) continue;
    avoid.add(chosen._id.toHexString());

    try {
      await db.userQuests.insertOne({
        _id: new ObjectId(),
        userId,
        questId: chosen._id,
        status: 'offered',
        progress: 0,
        weekStart,
        startedAt: null,
        completedAt: null,
        createdAt: new Date(now.getTime() + TYPES.indexOf(type)), // keeps daily, weekly, stretch order
      });
      usedQuestIds.push(chosen._id);
    } catch (e) {
      if (!isDuplicateKey(e)) throw e; // another request offered it at the same moment
    }
  }
  return listWeek(db, userId, now);
}

/**
 * Logs one session of a quest (called when proof is posted): moves progress, completes the quest
 * at its target, and extends the streak once per India day. Every write is atomic.
 */
export async function logProgress(
  db: Collections,
  userId: ObjectId,
  userQuestId: ObjectId,
  now: Date,
): Promise<QuestProgress & { counted: boolean }> {
  const uq = await db.userQuests.findOne({ _id: userQuestId, userId });
  if (!uq || uq.status === 'skipped') throw notFound('This quest');
  const quest = await db.quests.findOne({ _id: uq.questId });
  if (!quest) throw notFound('This quest');
  const target = quest.targetCount;

  let updated = uq;
  let counted = false;
  if (uq.status !== 'completed') {
    // Increment only while below target; completing sets status and time in the same write.
    const result = await db.userQuests.findOneAndUpdate(
      { _id: uq._id, progress: { $lt: target } },
      [
        {
          $set: {
            progress: { $add: ['$progress', 1] },
            startedAt: { $ifNull: ['$startedAt', now] },
          },
        },
        {
          $set: {
            status: { $cond: [{ $gte: ['$progress', target] }, 'completed', 'active'] },
            completedAt: { $cond: [{ $gte: ['$progress', target] }, now, null] },
          },
        },
      ],
      { returnDocument: 'after' },
    );
    counted = result !== null;
    updated = result ?? (await db.userQuests.findOne({ _id: uq._id })) ?? uq;
  }

  const today = istDate(now);
  const yesterday = istYesterday(now);
  await db.users.updateOne({ _id: userId, 'streak.lastCompletedOn': { $ne: today } }, [
    {
      $set: {
        'streak.current': {
          $cond: [{ $eq: ['$streak.lastCompletedOn', yesterday] }, { $add: ['$streak.current', 1] }, 1],
        },
        'streak.lastCompletedOn': today,
      },
    },
    { $set: { 'streak.longest': { $max: ['$streak.longest', '$streak.current'] } } },
  ]);
  const user = await db.users.findOne({ _id: userId }, { projection: { streak: 1 } });

  return {
    status: updated.status,
    progress: updated.progress,
    target,
    streak: user?.streak.current ?? 0,
    longest: user?.streak.longest ?? 0,
    counted,
  };
}

/** Streak figures from the days someone posted (India dates, newest last). */
export function streakFromDays(days: string[], now: Date): { current: number; longest: number; last: string | null } {
  const unique = [...new Set(days)].sort();
  if (unique.length === 0) return { current: 0, longest: 0, last: null };
  const dayNumber = (d: string) => Math.round(Date.parse(`${d}T00:00:00Z`) / 86_400_000);
  let longest = 1;
  let run = 1;
  for (let i = 1; i < unique.length; i++) {
    run = dayNumber(unique[i]!) - dayNumber(unique[i - 1]!) === 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
  }
  const last = unique[unique.length - 1]!;
  // The streak is alive if the last post was today or yesterday; the run is the one ending there.
  const alive = last === istDate(now) || last === istYesterday(now);
  return { current: alive ? run : 0, longest, last };
}

/**
 * Takes a deleted post back out of the numbers it moved: quest progress (and completion) and the streak.
 * The streak is rebuilt from the posts that remain, so it can never be left higher than the evidence.
 */
export async function undoPostProgress(
  db: Collections,
  post: { userId: ObjectId; userQuestId: ObjectId; counted?: boolean },
  now: Date,
) {
  if (post.counted !== false) {
    const uq = await db.userQuests.findOne({ _id: post.userQuestId, userId: post.userId });
    if (uq && uq.progress > 0) {
      const quest = await db.quests.findOne({ _id: uq.questId });
      const progress = uq.progress - 1;
      const stillDone = !!quest && progress >= quest.targetCount;
      await db.userQuests.updateOne(
        { _id: uq._id },
        {
          $set: {
            progress,
            ...(uq.status === 'completed' && !stillDone ? { status: 'active', completedAt: null } : {}),
          },
        },
      );
    }
  }
  const dates = (await db.posts.find({ userId: post.userId }, { projection: { createdAt: 1 } }).toArray()).map((p) =>
    istDate(p.createdAt),
  );
  const { current, longest, last } = streakFromDays(dates, now);
  await db.users.updateOne({ _id: post.userId }, { $set: { streak: { current, longest, lastCompletedOn: last } } });
}
