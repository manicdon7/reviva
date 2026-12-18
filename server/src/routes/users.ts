import type { FastifyInstance } from 'fastify';
import type { PublicProfile } from '../../../shared/api.js';
import type { QuestDoc, UserQuestDoc } from '../db.js';
import type { Deps } from '../deps.js';
import { notFound } from '../lib/errors.js';
import { avatarUrl, toGoal, toUserQuest } from '../lib/mappers.js';
import { oid } from '../lib/validate.js';
import { isBlocked } from '../services/safety.js';
import { isFriend } from '../services/social.js';
import { queryFeed } from './posts.js';

export async function userRoutes(app: FastifyInstance, { db }: Deps) {
  app.get<{ Params: { id: string } }>('/users/:id', async (req): Promise<PublicProfile> => {
    const id = oid(req.params.id, 'This profile');
    const user = await db.users.findOne({ _id: id, onboarded: true });
    if (!user || (!id.equals(req.userId) && (await isBlocked(db, req.userId, id)))) throw notFound('This profile');

    const [followerCount, followingCount, followRows, friend] = await Promise.all([
      db.follows.countDocuments({ followeeId: id }),
      db.follows.countDocuments({ followerId: id }),
      db.follows
        .find({
          $or: [
            { followerId: req.userId, followeeId: id },
            { followerId: id, followeeId: req.userId },
          ],
        })
        .toArray(),
      id.equals(req.userId) ? Promise.resolve(false) : isFriend(db, req.userId, id),
    ]);
    const following = followRows.some((f) => f.followerId.equals(req.userId));
    const followsYou = followRows.some((f) => f.followeeId.equals(req.userId));
    const visibility = user.bucketVisibility ?? 'friends';
    const bucketVisible = id.equals(req.userId) || visibility === 'public' || (visibility === 'friends' && friend);

    const [goal, done, posts, questCount, meetupCount, xpTotal] = await Promise.all([
      db.goals.findOne({ userId: id, status: 'active' }),
      db.userQuests
        .aggregate<UserQuestDoc & { quest: QuestDoc }>([
          { $match: { userId: id, status: 'completed' } },
          { $sort: { completedAt: -1 } },
          { $limit: 50 },
          { $lookup: { from: 'quests', localField: 'questId', foreignField: '_id', as: 'quest' } },
          { $unwind: '$quest' },
        ])
        .toArray(),
      queryFeed(db, req.userId, { authorId: id, limit: 30 }),
      db.userQuests.countDocuments({ userId: id, status: 'completed' }),
      db.meetups.countDocuments({ attendees: id, cancelled: false }),
      // Lifetime XP: the sum over every finished quest, for levels.
      db.userQuests
        .aggregate<{ xp: number }>([
          { $match: { userId: id, status: 'completed' } },
          { $lookup: { from: 'quests', localField: 'questId', foreignField: '_id', as: 'quest' } },
          { $unwind: '$quest' },
          { $group: { _id: null, xp: { $sum: '$quest.xp' } } },
        ])
        .toArray(),
    ]);

    return {
      id: user._id.toHexString(),
      name: user.name,
      username: user.username ?? null,
      avatarUrl: avatarUrl(user),
      bio: user.bio,
      city: user.city,
      verified: user.verified,
      interests: user.interests,
      goal: toGoal(goal),
      streak: user.streak,
      followerCount,
      followingCount,
      following,
      followsYou,
      isFriend: friend,
      bucketVisible,
      questCount,
      meetupCount,
      xp: xpTotal[0]?.xp ?? 0,
      completedQuests: done.map((uq) => toUserQuest(uq, uq.quest)),
      posts: posts.map((p) => ({
        id: p.id,
        mediaUrl: p.thumbUrl ?? p.mediaUrl,
        mediaKind: p.mediaKind,
        activity: p.activity,
        createdAt: p.createdAt,
      })),
    };
  });
}
