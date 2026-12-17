import { ObjectId, type Document, MongoServerError } from 'mongodb';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import {
  catalogEntry,
  type Activity,
  type Comment,
  type CreatePostResponse,
  type FeedPost,
  type ReactionType,
} from '../../../shared/api.js';
import type { Collections, PostDoc } from '../db.js';
import type { Deps } from '../deps.js';
import { badRequest, notFound } from '../lib/errors.js';
import { metresToKm, toPoint } from '../lib/geo.js';
import { avatarUrl, mediaUrl } from '../lib/mappers.js';
import { activity, coords, objectIdString, oid, parse, trimmed } from '../lib/validate.js';
import { removeMedia } from '../services/mediaStore.js';
import { logProgress, undoPostProgress } from '../services/quests.js';
import { blockedIds } from '../services/safety.js';

const NEARBY_METRES = 15_000;
const REACTIONS = ['respect', 'inspired', 'count_me_in'] as const;

const createBody = z.object({
  userQuestId: objectIdString,
  mediaId: objectIdString,
  thumbMediaId: objectIdString.nullable().optional(),
  caption: trimmed(0, 500).nullable(),
  feelingTag: trimmed(1, 30).nullable(),
  visibility: z.enum(['public', 'private']),
  location: coords.nullable(),
});

const feedQuery = z.object({
  activity: activity.optional(),
  nearby: z.enum(['true', 'false']).optional(),
  before: z.iso.datetime().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

type FeedRow = PostDoc & {
  distance?: number;
  author: { _id: ObjectId; name: string; username?: string; avatarMediaId: ObjectId | null };
  questTitle: string | null;
  questCompleted: boolean;
  respectBy: string | null;
};

/**
 * Posts the person may see: public or their own, never from someone in a block either way.
 * Nearby uses $geoNear on rounded locations and returns only the distance.
 */
export async function queryFeed(
  db: Collections,
  me: ObjectId,
  opts: {
    activity?: Activity;
    nearby?: boolean;
    before?: Date;
    limit: number;
    postId?: ObjectId;
    postIds?: ObjectId[];
    authorId?: ObjectId;
  },
): Promise<FeedPost[]> {
  const blocked = await blockedIds(db, me);
  const match: Document = {
    $or: [{ visibility: 'public' }, { userId: me }],
    userId: { $nin: blocked, ...(opts.authorId ? { $eq: opts.authorId } : {}) },
  };
  if (opts.activity) match.activity = opts.activity;
  if (opts.before) match.createdAt = { $lt: opts.before };
  if (opts.postId) match._id = opts.postId;
  if (opts.postIds) match._id = { $in: opts.postIds };

  const pipeline: Document[] = [];
  if (opts.nearby) {
    const user = await db.users.findOne({ _id: me }, { projection: { location: 1 } });
    if (!user?.location) return [];
    pipeline.push({
      $geoNear: {
        near: user.location,
        distanceField: 'distance',
        maxDistance: NEARBY_METRES,
        spherical: true,
        query: match,
      },
    });
  } else {
    pipeline.push({ $match: match });
  }
  pipeline.push(
    { $sort: { createdAt: -1 } },
    { $limit: opts.limit },
    {
      $lookup: {
        from: 'users',
        localField: 'userId',
        foreignField: '_id',
        as: 'author',
        pipeline: [{ $project: { name: 1, username: 1, avatarMediaId: 1 } }],
      },
    },
    { $unwind: '$author' },
    {
      $lookup: {
        from: 'userQuests',
        localField: 'userQuestId',
        foreignField: '_id',
        as: 'uq',
        pipeline: [{ $project: { questId: 1, status: 1 } }],
      },
    },
    {
      $lookup: {
        from: 'quests',
        localField: 'uq.questId',
        foreignField: '_id',
        as: 'q',
        pipeline: [{ $project: { title: 1 } }],
      },
    },
    // The most recent Respect, for "Respect from X and N others".
    {
      $lookup: {
        from: 'reactions',
        let: { postId: '$_id' },
        as: 'lastRespect',
        pipeline: [
          { $match: { $expr: { $eq: ['$postId', '$$postId'] }, type: 'respect', userId: { $nin: blocked } } },
          { $sort: { createdAt: -1 } },
          { $limit: 1 },
          {
            $lookup: {
              from: 'users',
              localField: 'userId',
              foreignField: '_id',
              as: 'u',
              pipeline: [{ $project: { name: 1 } }],
            },
          },
          { $project: { name: { $first: '$u.name' } } },
        ],
      },
    },
    {
      $set: {
        questTitle: { $ifNull: [{ $first: '$q.title' }, null] },
        questCompleted: { $eq: [{ $first: '$uq.status' }, 'completed'] },
        respectBy: { $ifNull: [{ $first: '$lastRespect.name' }, null] },
      },
    },
    { $project: { uq: 0, q: 0, lastRespect: 0 } },
  );

  const rows = await db.posts.aggregate<FeedRow>(pipeline).toArray();
  const ids = rows.map((r) => r._id);
  const [mine, saves] = await Promise.all([
    db.reactions.find({ postId: { $in: ids }, userId: me }, { projection: { postId: 1, type: 1 } }).toArray(),
    db.saves.find({ postId: { $in: ids }, userId: me }, { projection: { postId: 1 } }).toArray(),
  ]);

  return rows.map((p) => ({
    id: p._id.toHexString(),
    author: {
      id: p.author._id.toHexString(),
      name: p.author.name,
      username: p.author.username ?? null,
      avatarUrl: avatarUrl(p.author),
    },
    activity: p.activity,
    questTitle: p.questTitle,
    mediaUrl: mediaUrl(p.mediaId),
    mediaKind: p.mediaKind ?? 'image',
    thumbUrl: p.thumbId ? mediaUrl(p.thumbId) : null,
    caption: p.caption,
    feelingTag: p.feelingTag,
    visibility: p.visibility,
    createdAt: p.createdAt.toISOString(),
    editedAt: p.editedAt ? p.editedAt.toISOString() : null,
    distanceKm: p.distance != null ? metresToKm(p.distance) : null,
    reactions: p.reactionCounts,
    myReactions: mine.filter((r) => r.postId.equals(p._id)).map((r) => r.type),
    commentCount: p.commentCount,
    questCompleted: p.questCompleted,
    respectBy: p.respectBy,
    saved: saves.some((s) => s.postId.equals(p._id)),
  }));
}

export async function postRoutes(app: FastifyInstance, { db, clock, storage }: Deps) {
  async function visiblePost(me: ObjectId, id: ObjectId) {
    const [post] = await queryFeed(db, me, { postId: id, limit: 1 });
    if (!post) throw notFound('This post');
    return post;
  }

  /** A ready photo or video owned by this person, wherever it is stored. */
  async function findOwnedMedia(id: ObjectId, owner: ObjectId): Promise<{ kind: 'image' | 'video' } | null> {
    const item = await db.mediaItems.findOne({ _id: id, ownerId: owner, status: 'ready' });
    if (item) return { kind: item.kind };
    const file = await db.media.find({ _id: id, 'metadata.ownerId': owner }).next();
    return file ? { kind: 'image' } : null;
  }

  app.post('/posts', async (req, reply): Promise<CreatePostResponse> => {
    const body = parse(createBody, req.body);
    const userQuestId = new ObjectId(body.userQuestId);
    const mediaId = new ObjectId(body.mediaId);

    const uq = await db.userQuests.findOne({ _id: userQuestId, userId: req.userId });
    if (!uq || uq.status === 'skipped') throw notFound('This quest');
    const quest = await db.quests.findOne({ _id: uq.questId });
    if (!quest) throw notFound('This quest');
    // Proof for a risky challenge you have not accepted yet: accept it (with the safety notes) first.
    if (uq.status === 'offered' && (catalogEntry(quest.activity)?.risk ?? 'low') !== 'low' && !uq.safetyAckedAt)
      throw badRequest('Read the safety notes and accept this challenge first.', 'safety_ack_required');
    // The proof is a photo (in GridFS or object storage) or a video (object storage), uploaded by this person.
    const found = await findOwnedMedia(mediaId, req.userId);
    if (!found) throw badRequest('Add a photo or video to post your proof.', 'missing_media');
    let thumbId: ObjectId | null = null;
    if (body.thumbMediaId) {
      const thumb = await findOwnedMedia(new ObjectId(body.thumbMediaId), req.userId);
      if (!thumb || thumb.kind !== 'image') throw badRequest('That preview image is not valid.', 'missing_media');
      thumbId = new ObjectId(body.thumbMediaId);
    }
    if (found.kind === 'video' && !thumbId) throw badRequest('Add a preview image for the video.', 'missing_media');

    const postId = new ObjectId();
    await db.posts.insertOne({
      _id: postId,
      userId: req.userId,
      userQuestId,
      activity: quest.activity,
      mediaId,
      mediaKind: found.kind,
      thumbId,
      caption: body.caption || null,
      feelingTag: body.feelingTag,
      visibility: body.visibility,
      location: body.location ? toPoint(body.location) : null,
      reactionCounts: { respect: 0, inspired: 0, count_me_in: 0 },
      commentCount: 0,
      createdAt: clock(),
    });
    const { counted, ...progress } = await logProgress(db, req.userId, userQuestId, clock());
    if (!counted) await db.posts.updateOne({ _id: postId }, { $set: { counted: false } });
    reply.status(201);
    return { postId: postId.toHexString(), progress };
  });

  app.get('/feed', async (req) => {
    const q = parse(feedQuery, req.query);
    return queryFeed(db, req.userId, {
      activity: q.activity,
      nearby: q.nearby === 'true',
      before: q.before ? new Date(q.before) : undefined,
      limit: q.limit,
    });
  });

  app.get<{ Params: { id: string } }>('/posts/:id', async (req) =>
    visiblePost(req.userId, oid(req.params.id, 'This post')),
  );

  app.delete<{ Params: { id: string } }>('/posts/:id', async (req, reply) => {
    const id = oid(req.params.id, 'This post');
    const post = await db.posts.findOneAndDelete({ _id: id, userId: req.userId });
    if (!post) throw notFound('This post');
    await Promise.all([
      db.reactions.deleteMany({ postId: id }),
      db.comments.deleteMany({ postId: id }),
      db.saves.deleteMany({ postId: id }),
      removeMedia(db, storage, post.mediaId), // the photo or video goes too, so no file is left behind
      removeMedia(db, storage, post.thumbId),
    ]);
    await undoPostProgress(db, post, clock()); // quest progress and the streak go back too
    return reply.status(204).send();
  });

  /** Change the caption, the feeling or who can see a post. The photo and the quest stay. */
  app.patch<{ Params: { id: string } }>('/posts/:id', async (req) => {
    const id = oid(req.params.id, 'This post');
    const body = parse(
      z
        .object({
          caption: trimmed(0, 500).nullable().optional(),
          feelingTag: trimmed(1, 30).nullable().optional(),
          visibility: z.enum(['public', 'private']).optional(),
        })
        .strict(),
      req.body,
    );
    const set: Record<string, unknown> = {};
    if (body.caption !== undefined) set.caption = body.caption || null;
    if (body.feelingTag !== undefined) set.feelingTag = body.feelingTag;
    if (body.visibility !== undefined) set.visibility = body.visibility;
    if (Object.keys(set).length) {
      const res = await db.posts.updateOne({ _id: id, userId: req.userId }, { $set: { ...set, editedAt: clock() } });
      if (!res.matchedCount) throw notFound('This post');
    } else if (!(await db.posts.countDocuments({ _id: id, userId: req.userId }, { limit: 1 }))) {
      throw notFound('This post');
    }
    return visiblePost(req.userId, id);
  });

  // Reactions are idempotent: PUT adds, DELETE removes. Counts change only when a row really changes.
  app.put<{ Params: { id: string; type: string } }>('/posts/:id/reactions/:type', async (req, reply) => {
    const type = parse(z.enum(REACTIONS), req.params.type) as ReactionType;
    const postId = oid(req.params.id, 'This post');
    await visiblePost(req.userId, postId);
    try {
      await db.reactions.insertOne({ _id: new ObjectId(), postId, userId: req.userId, type, createdAt: clock() });
      await db.posts.updateOne({ _id: postId }, { $inc: { [`reactionCounts.${type}`]: 1 } });
    } catch (e) {
      if (!(e instanceof MongoServerError && e.code === 11000)) throw e;
    }
    return reply.status(204).send();
  });

  app.delete<{ Params: { id: string; type: string } }>('/posts/:id/reactions/:type', async (req, reply) => {
    const type = parse(z.enum(REACTIONS), req.params.type) as ReactionType;
    const postId = oid(req.params.id, 'This post');
    const res = await db.reactions.deleteOne({ postId, userId: req.userId, type });
    if (res.deletedCount) await db.posts.updateOne({ _id: postId }, { $inc: { [`reactionCounts.${type}`]: -1 } });
    return reply.status(204).send();
  });

  // Saving is idempotent too. Saved posts are private to the person who saved them.
  app.put<{ Params: { id: string } }>('/posts/:id/save', async (req, reply) => {
    const postId = oid(req.params.id, 'This post');
    await visiblePost(req.userId, postId);
    await db.saves.updateOne(
      { userId: req.userId, postId },
      { $setOnInsert: { _id: new ObjectId(), createdAt: clock() } },
      { upsert: true },
    );
    return reply.status(204).send();
  });

  app.delete<{ Params: { id: string } }>('/posts/:id/save', async (req, reply) => {
    await db.saves.deleteOne({ userId: req.userId, postId: oid(req.params.id, 'This post') });
    return reply.status(204).send();
  });

  /** Your saved posts, most recently saved first. Posts that are now hidden drop out. */
  app.get('/me/saved', async (req): Promise<FeedPost[]> => {
    const saves = await db.saves.find({ userId: req.userId }).sort({ createdAt: -1 }).limit(60).toArray();
    const posts = await queryFeed(db, req.userId, { postIds: saves.map((s) => s.postId), limit: 60 });
    const order = new Map(saves.map((s, i) => [s.postId.toHexString(), i]));
    return posts.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
  });

  app.get<{ Params: { id: string } }>('/posts/:id/comments', async (req): Promise<Comment[]> => {
    const postId = oid(req.params.id, 'This post');
    await visiblePost(req.userId, postId);
    const blocked = await blockedIds(db, req.userId);
    const rows = await db.comments
      .aggregate<{
        _id: ObjectId;
        body: string;
        createdAt: Date;
        editedAt?: Date | null;
        author: { _id: ObjectId; name: string; username?: string };
      }>([
        { $match: { postId, userId: { $nin: blocked } } },
        { $sort: { createdAt: 1 } },
        { $limit: 200 },
        {
          $lookup: {
            from: 'users',
            localField: 'userId',
            foreignField: '_id',
            as: 'author',
            pipeline: [{ $project: { name: 1, username: 1 } }],
          },
        },
        { $unwind: '$author' },
      ])
      .toArray();
    return rows.map((c) => ({
      id: c._id.toHexString(),
      author: { id: c.author._id.toHexString(), name: c.author.name, username: c.author.username ?? null },
      body: c.body,
      createdAt: c.createdAt.toISOString(),
      editedAt: c.editedAt ? c.editedAt.toISOString() : null,
    }));
  });

  app.post<{ Params: { id: string } }>('/posts/:id/comments', async (req, reply) => {
    const postId = oid(req.params.id, 'This post');
    const { body } = parse(z.object({ body: trimmed(1, 500) }), req.body);
    await visiblePost(req.userId, postId);
    await db.comments.insertOne({ _id: new ObjectId(), postId, userId: req.userId, body, createdAt: clock() });
    await db.posts.updateOne({ _id: postId }, { $inc: { commentCount: 1 } });
    return reply.status(201).send();
  });

  /** Edit your own comment. */
  app.patch<{ Params: { id: string } }>('/comments/:id', async (req, reply) => {
    const id = oid(req.params.id, 'This comment');
    const { body } = parse(z.object({ body: trimmed(1, 500) }), req.body);
    const res = await db.comments.updateOne({ _id: id, userId: req.userId }, { $set: { body, editedAt: clock() } });
    if (!res.matchedCount) throw notFound('This comment');
    return reply.status(204).send();
  });

  /** Delete your own comment, or any comment on your own post. */
  app.delete<{ Params: { id: string } }>('/comments/:id', async (req, reply) => {
    const id = oid(req.params.id, 'This comment');
    const comment = await db.comments.findOne({ _id: id });
    if (!comment) throw notFound('This comment');
    const mine = comment.userId.equals(req.userId);
    const onMyPost =
      !mine && (await db.posts.countDocuments({ _id: comment.postId, userId: req.userId }, { limit: 1 }));
    if (!mine && !onMyPost) throw notFound('This comment');
    if ((await db.comments.deleteOne({ _id: id })).deletedCount)
      await db.posts.updateOne({ _id: comment.postId }, { $inc: { commentCount: -1 } });
    return reply.status(204).send();
  });
}
