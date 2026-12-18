import { ObjectId } from 'mongodb';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Me } from '../../../shared/api.js';
import type { Deps } from '../deps.js';
import { badRequest, notFound } from '../lib/errors.js';
import { toPoint } from '../lib/geo.js';
import { toMe } from '../lib/mappers.js';
import { activity, coords, objectIdString, parse, trimmed } from '../lib/validate.js';
import { MAX_INTERESTS } from '../../../shared/api.js';
import { removeMedia } from '../services/mediaStore.js';
import { assignWeek } from '../services/quests.js';
import { checkUsername, isDuplicateKey, requireUsername, usernameTaken } from '../services/usernames.js';

const interest = z.object({ activity, skillLevel: z.enum(['beginner', 'intermediate', 'advanced']) });

const onboardingBody = z.object({
  name: trimmed(2, 40),
  username: z.string().max(40),
  interests: z.array(interest).min(1).max(MAX_INTERESTS),
  goal: z.object({ title: trimmed(3, 120), category: activity }),
  neverTried: trimmed(0, 120).nullable(),
});

const goalBody = z.object({ title: trimmed(3, 120), category: activity });
const interestsBody = z.object({ interests: z.array(interest).min(1).max(MAX_INTERESTS) });

/** One entry per activity (the latest wins), so "Yoga" and "yoga " do not clash. */
const unique = <T extends { activity: string }>(items: T[]) => [...new Map(items.map((i) => [i.activity, i])).values()];

const updateBody = z
  .object({
    name: trimmed(2, 40).optional(),
    username: z.string().max(40).optional(),
    city: trimmed(2, 40).optional(),
    bio: trimmed(0, 160).nullable().optional(),
    avatarMediaId: objectIdString.optional(),
    bucketVisibility: z.enum(['private', 'friends', 'public']).optional(),
  })
  .strict();

export async function meRoutes(app: FastifyInstance, { db, clock, storage }: Deps) {
  async function loadMe(userId: ObjectId): Promise<Me> {
    const [user, goal, followers, following] = await Promise.all([
      db.users.findOne({ _id: userId }),
      db.goals.findOne({ userId, status: 'active' }),
      db.follows.countDocuments({ followeeId: userId }),
      db.follows.countDocuments({ followerId: userId }),
    ]);
    if (!user) throw notFound('Your account');
    return toMe(user, goal, { followers, following });
  }

  app.get('/me', async (req) => loadMe(req.userId));

  app.patch('/me', async (req) => {
    const body = parse(updateBody, req.body);
    const set: Record<string, unknown> = {};
    if (body.name !== undefined) set.name = body.name;
    if (body.city !== undefined) set.city = body.city;
    if (body.bucketVisibility !== undefined) set.bucketVisibility = body.bucketVisibility;
    if (body.username !== undefined) set.username = requireUsername(body.username);
    if (body.bio !== undefined) set.bio = body.bio || null;
    if (body.avatarMediaId) {
      const mediaId = new ObjectId(body.avatarMediaId);
      const file =
        (await db.mediaItems.findOne({ _id: mediaId, ownerId: req.userId, status: 'ready', kind: 'image' })) ??
        (await db.media.find({ _id: mediaId, 'metadata.ownerId': req.userId }).next());
      if (!file) throw badRequest('Upload the photo first.');
      set.avatarMediaId = mediaId;
    }
    if (Object.keys(set).length) {
      try {
        await db.users.updateOne({ _id: req.userId }, { $set: set });
      } catch (e) {
        throw isDuplicateKey(e) ? usernameTaken() : e;
      }
    }
    return loadMe(req.userId);
  });

  /** Live "is this free?" check while someone types a username. */
  app.get<{ Params: { name: string } }>('/usernames/:name', async (req) =>
    checkUsername(db, req.params.name, req.userId),
  );

  app.post('/me/onboarding', async (req) => {
    const body = parse(onboardingBody, req.body);
    const interests = unique(body.interests);
    const goalCategory = body.goal.category;
    const username = requireUsername(body.username);

    try {
      await db.users.updateOne(
        { _id: req.userId },
        { $set: { name: body.name, username, interests, neverTried: body.neverTried || null, onboarded: true } },
      );
    } catch (e) {
      throw isDuplicateKey(e) ? usernameTaken() : e;
    }
    // One main goal: retire the old one before adding the new one (a unique index enforces this).
    await db.goals.updateMany({ userId: req.userId, status: 'active' }, { $set: { status: 'dropped' } });
    await db.goals.insertOne({
      _id: new ObjectId(),
      userId: req.userId,
      title: body.goal.title,
      category: goalCategory,
      status: 'active',
      createdAt: clock(),
    });
    await assignWeek(db, req.userId, clock());
    return loadMe(req.userId);
  });

  /** Replace the list of activities a person follows. New activities get quests straight away. */
  app.put('/me/interests', async (req) => {
    const { interests } = parse(interestsBody, req.body);
    await db.users.updateOne({ _id: req.userId }, { $set: { interests: unique(interests) } });
    await assignWeek(db, req.userId, clock());
    return loadMe(req.userId);
  });

  /** Change the main goal. There is only ever one active goal. */
  app.put('/me/goal', async (req) => {
    const body = parse(goalBody, req.body);
    await db.goals.updateMany({ userId: req.userId, status: 'active' }, { $set: { status: 'dropped' } });
    await db.goals.insertOne({
      _id: new ObjectId(),
      userId: req.userId,
      title: body.title,
      category: body.category,
      status: 'active',
      createdAt: clock(),
    });
    await assignWeek(db, req.userId, clock());
    return loadMe(req.userId);
  });

  /**
   * Deletes the account and everything it owns: posts and their photos, comments, Respect, saves,
   * quests, chats, meetups they host, sessions and push tokens. Counters on other people's posts are
   * corrected. Reports someone filed stay, because they are evidence for moderators.
   */
  app.delete('/me', async (req, reply) => {
    parse(z.object({ confirm: z.literal(true) }), req.body);
    const me = req.userId;
    const user = await db.users.findOne({ _id: me }, { projection: { avatarMediaId: 1, phone: 1 } });
    if (!user) throw notFound('Your account');

    // Give back what this person added to other people's posts.
    const [mine, myComments, myPosts] = await Promise.all([
      db.reactions.find({ userId: me }).toArray(),
      db.comments.find({ userId: me }).toArray(),
      db.posts.find({ userId: me }, { projection: { mediaId: 1, thumbId: 1 } }).toArray(),
    ]);
    const postIds = myPosts.map((p) => p._id);
    const ownPost = (id: ObjectId) => postIds.some((p) => p.equals(id));
    const counters = [
      ...mine
        .filter((r) => !ownPost(r.postId))
        .map((r) => ({
          updateOne: { filter: { _id: r.postId }, update: { $inc: { [`reactionCounts.${r.type}`]: -1 } } },
        })),
      ...myComments
        .filter((c) => !ownPost(c.postId))
        .map((c) => ({ updateOne: { filter: { _id: c.postId }, update: { $inc: { commentCount: -1 } } } })),
    ];
    if (counters.length) await db.posts.bulkWrite(counters);

    // Direct chats go. Groups carry on without them (and pick a new admin if they were the only one).
    const all = await db.conversations.find({ participants: me }).toArray();
    for (const g of all.filter((c) => c.kind === 'group')) {
      const left = g.participants.filter((p) => !p.equals(me));
      if (left.length === 0) {
        await db.messages.deleteMany({ conversationId: g._id });
        await db.conversations.deleteOne({ _id: g._id });
        continue;
      }
      const admins = (g.adminIds ?? []).filter((a) => !a.equals(me));
      await db.conversations.updateOne(
        { _id: g._id },
        { $set: { participants: left, adminIds: admins.length ? admins : [left[0]!] }, $pull: { mutedBy: me } },
      );
      await db.messages.deleteMany({ conversationId: g._id, senderId: me });
    }
    const conversations = all.filter((c) => c.kind !== 'group');
    // Respect this person gave to comments is taken back.
    const likes = await db.commentLikes.find({ userId: me }).toArray();
    if (likes.length)
      await db.comments.bulkWrite(
        likes.map((l) => ({ updateOne: { filter: { _id: l.commentId }, update: { $inc: { likeCount: -1 } } } })),
      );
    await Promise.all([
      db.reactions.deleteMany({ $or: [{ userId: me }, { postId: { $in: postIds } }] }),
      db.comments.deleteMany({ $or: [{ userId: me }, { postId: { $in: postIds } }] }),
      db.saves.deleteMany({ $or: [{ userId: me }, { postId: { $in: postIds } }] }),
      db.messages.deleteMany({ conversationId: { $in: conversations.map((c) => c._id) } }),
      db.conversations.deleteMany({ _id: { $in: conversations.map((c) => c._id) } }),
      db.meetups.deleteMany({ hostId: me }),
      db.meetups.updateMany({ attendees: me }, { $pull: { attendees: me } }),
      db.userQuests.deleteMany({ userId: me }),
      db.quests.deleteMany({ authorId: me }),
      db.goals.deleteMany({ userId: me }),
      db.blocks.deleteMany({ $or: [{ blockerId: me }, { blockedId: me }] }),
      db.sessions.deleteMany({ userId: me }),
      db.follows.deleteMany({ $or: [{ followerId: me }, { followeeId: me }] }),
      db.notifications.deleteMany({ $or: [{ userId: me }, { actorId: me }] }),
      db.bucketItems.deleteMany({ userId: me }),
      db.challenges.deleteMany({ $or: [{ fromId: me }, { toId: me }] }),
      db.commentLikes.deleteMany({ userId: me }),
      db.pushTokens.deleteMany({ userId: me }),
      db.otps.deleteMany({ phone: user.phone }),
    ]);
    await db.posts.deleteMany({ userId: me });
    const files = [
      ...myPosts.flatMap((p) => [p.mediaId, p.thumbId ?? null]),
      ...(user.avatarMediaId ? [user.avatarMediaId] : []),
    ];
    await Promise.all(files.map((id) => removeMedia(db, storage, id)));
    // Anything else they uploaded (unfinished uploads, unused videos) goes too.
    const leftovers = await db.mediaItems.find({ ownerId: me }, { projection: { _id: 1 } }).toArray();
    await Promise.all(leftovers.map((i) => removeMedia(db, storage, i._id)));
    await db.users.deleteOne({ _id: me });
    return reply.status(204).send();
  });

  app.put('/me/location', async (req, reply) => {
    const c = parse(coords, req.body);
    await db.users.updateOne({ _id: req.userId }, { $set: { location: toPoint(c) } });
    return reply.status(204).send();
  });

  app.post('/me/push-tokens', async (req, reply) => {
    const { token } = parse(z.object({ token: z.string().regex(/^Expo(nent)?PushToken\[.+\]$/) }), req.body);
    await db.pushTokens.updateOne(
      { token },
      { $set: { userId: req.userId, updatedAt: clock() }, $setOnInsert: { _id: new ObjectId() } },
      { upsert: true },
    );
    return reply.status(204).send();
  });
}
