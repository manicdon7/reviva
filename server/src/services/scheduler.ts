import type { ObjectId } from 'mongodb';
import type { FastifyBaseLogger } from 'fastify';
import type { Collections } from '../db.js';
import { istDate, istHour, istWeekStart } from '../lib/time.js';
import type { Notifier } from './notify.js';
import { assignWeek } from './quests.js';

const BATCH = 200;
const QUESTS_FROM_HOUR = 8; // "your quests are ready" goes out from 8 AM India time
const REMINDER_HOURS = [18, 22] as const; // the streak reminder, 6 to 10 PM only

/**
 * The pushes nobody triggers by hand. Run every few minutes. Each person is handled once per week
 * (new quests) or once per day (streak reminder), and only people with a device registered for push.
 *
 * - Monday morning and after: "Your quests for this week are ready", with the daily quest's name.
 * - Evening: if they have not posted today, a nudge (with their streak, if they have one).
 */
export async function sendScheduledPushes(
  deps: { db: Collections; notify: Notifier; log?: FastifyBaseLogger },
  now: Date,
): Promise<{ quests: number; reminders: number }> {
  const { db, notify } = deps;
  const out = { quests: 0, reminders: 0 };
  const hour = istHour(now);
  const week = istWeekStart(now);
  const today = istDate(now);

  const tokenUsers = async (): Promise<ObjectId[]> => (await db.pushTokens.distinct('userId')) as ObjectId[];

  if (hour >= QUESTS_FROM_HOUR) {
    const users = await db.users
      .find({ _id: { $in: await tokenUsers() }, onboarded: true, lastQuestPushWeek: { $ne: week } })
      .limit(BATCH)
      .toArray();
    for (const u of users) {
      await db.users.updateOne({ _id: u._id }, { $set: { lastQuestPushWeek: week } }); // first, so a crash never double-sends
      try {
        const quests = await assignWeek(db, u._id, now);
        const daily = quests.find((q) => q.quest.type === 'daily') ?? quests[0];
        notify.emit(u._id, {
          type: 'quest_new',
          subject: daily
            ? `Your quests for this week are ready. Start with: ${daily.quest.title}`
            : 'Your quests for this week are ready.',
          url: '/',
        });
        out.quests += 1;
      } catch (err) {
        deps.log?.warn({ err }, 'scheduled quest push failed');
      }
    }
  }

  if (hour >= REMINDER_HOURS[0] && hour < REMINDER_HOURS[1]) {
    const users = await db.users
      .find({
        _id: { $in: await tokenUsers() },
        onboarded: true,
        lastReminderOn: { $ne: today },
        'streak.lastCompletedOn': { $ne: today },
      })
      .limit(BATCH)
      .toArray();
    for (const u of users) {
      await db.users.updateOne({ _id: u._id }, { $set: { lastReminderOn: today } });
      const open = await db.userQuests.countDocuments({
        userId: u._id,
        weekStart: week,
        status: { $in: ['offered', 'active'] },
      });
      if (open === 0) continue; // everything is done this week: nothing to nudge about
      const streak = u.streak.lastCompletedOn === istDate(new Date(now.getTime() - 86_400_000)) ? u.streak.current : 0;
      notify.emit(u._id, {
        type: 'quest_reminder',
        subject:
          streak > 0
            ? `Your ${streak}-day streak ends tonight. One quest is enough to keep it.`
            : 'You still have a quest waiting today. Post proof and make it count.',
        url: '/',
      });
      out.reminders += 1;
    }
  }
  return out;
}
