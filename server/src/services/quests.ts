import { MongoServerError, ObjectId } from 'mongodb';
import {
  activityLabel,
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

/**
 * People can follow any activity, so activities without hand-written quests get two templates
 * (a daily and a weekly). Safe to call repeatedly.
 */
export async function ensureGenericQuests(db: Collections, activities: string[], now: Date) {
  const unique = [...new Set(activities)];
  if (unique.length === 0) return;
  const covered = new Set(await db.quests.distinct('activity', { authorId: null, activity: { $in: unique } }));
  for (const name of unique.filter((a) => !covered.has(a))) {
    const label = activityLabel(name);
    const templates: [string, QuestType, number, number, string][] = [
      [`Practise ${label} for 15 minutes`, 'daily', 1, 15, 'Any pace. Show up and do it.'],
      [`Do ${label} 3 times this week`, 'weekly', 3, 40, 'Three separate sessions. Post proof after each one.'],
    ];
    await db.quests.bulkWrite(
      templates.map(([title, type, targetCount, xp, description]) => ({
        updateOne: {
          filter: { title, authorId: null, activity: name },
          update: {
            $setOnInsert: {
              _id: new ObjectId(),
              title,
              activity: name,
              type,
              difficulty: 1 as const,
              description,
              targetCount,
              xp,
              authorId: null,
              generated: true,
              createdAt: now,
            },
          },
          upsert: true,
        },
      })),
    );
  }
}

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

/**
 * Offers up to 1 daily, 1 weekly and 1 stretch library quest for the current week.
 * Daily and weekly come from the main goal first, then other interests, at a difficulty that
 * suits the person's level. Stretch comes from an activity they have not picked ("try something
 * new") and is always easy. Safe to call repeatedly and concurrently.
 */
export async function assignWeek(db: Collections, userId: ObjectId, now: Date): Promise<UserQuest[]> {
  const weekStart = istWeekStart(now);
  const [user, goal, thisWeek] = await Promise.all([
    db.users.findOne({ _id: userId }, { projection: { interests: 1 } }),
    db.goals.findOne({ userId, status: 'active' }),
    db.userQuests
      .aggregate<UserQuestDoc & { quest: QuestDoc }>([
        { $match: { userId, weekStart } },
        { $lookup: { from: 'quests', localField: 'questId', foreignField: '_id', as: 'quest' } },
        { $unwind: '$quest' },
      ])
      .toArray(),
  ]);
  if (!user) throw notFound('Your account');

  const level = new Map(user.interests.map((i) => [i.activity, i.skillLevel]));
  const goalActivity = goal?.category ?? null;
  const usedQuestIds = thisWeek.map((uq) => uq.questId);
  await ensureGenericQuests(db, [...level.keys(), ...(goalActivity ? [goalActivity] : [])], now);

  for (const type of TYPES) {
    const covered = thisWeek.some(
      (uq) => uq.quest.authorId === null && uq.quest.type === type && uq.status !== 'skipped',
    );
    if (covered) continue;

    const candidates = await db.quests.find({ type, authorId: null, _id: { $nin: usedQuestIds } }).toArray();
    const fits = candidates.filter((q) => {
      if (type === 'stretch') return !level.has(q.activity) && q.activity !== goalActivity && q.difficulty === 1;
      const skill = level.get(q.activity);
      if (q.activity !== goalActivity && !skill) return false;
      return q.difficulty <= MAX_DIFFICULTY[skill ?? 'beginner'];
    });
    const fromGoal = fits.filter((q) => q.activity === goalActivity);
    const chosen = pick(fromGoal.length ? fromGoal : fits);
    if (!chosen) continue;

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
