import { ObjectId, MongoServerError } from 'mongodb';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Comment } from '../../../shared/api.js';
import type { CommentDoc, UserDoc } from '../db.js';
import type { Deps } from '../deps.js';
import { badRequest, notFound } from '../lib/errors.js';
import { avatarUrl } from '../lib/mappers.js';
import { objectIdString, oid, parse, trimmed } from '../lib/validate.js';
import { resolveMentions } from '../services/mentions.js';
import { blockedIds } from '../services/safety.js';
import { queryFeed } from './posts.js';

const PAGE = 100;
const listQuery = z.object({
  /** Replies to this comment; leave out for the top-level comments. */
  parent: objectIdString.optional(),
  sort: z.enum(['top', 'new', 'old']).default('top'),
});
const createBody = z.object({ body: trimmed(1, 500), parentId: objectIdString.nullable().optional() });

/**
 * Comments on a post: top-level comments with replies one level deep, Respect on any comment, @mentions,
 * and edit and delete. The post's commentCount counts comments and replies together.
 */
export async function commentRoutes(app: FastifyInstance, { db, clock, notify }: Deps) {
  /** The post, if the viewer may see it. */
  async function visible(me: ObjectId, postId: ObjectId) {
    const [post] = await queryFeed(db, me, { postId, limit: 1 });
    if (!post) throw notFound('This post');
    return post;
  }

  type Row = CommentDoc & { author: Pick<UserDoc, '_id' | 'name' | 'username' | 'avatarMediaId'> };

  async function shape(me: ObjectId, rows: Row[]): Promise<Comment[]> {
    const liked = new Set(
      (
        await db.commentLikes
          .find({ userId: me, commentId: { $in: rows.map((r) => r._id) } }, { projection: { commentId: 1 } })
          .toArray()
      ).map((l) => l.commentId.toHexString()),
    );
    const mentionIds = rows.flatMap((r) => r.mentions ?? []);
    const mentioned = mentionIds.length
      ? await db.users.find({ _id: { $in: mentionIds } }, { projection: { username: 1 } }).toArray()
      : [];
    return rows.map((c) => ({
      id: c._id.toHexString(),
      author: {
        id: c.author._id.toHexString(),
        name: c.author.name,
        username: c.author.username ?? null,
        avatarUrl: avatarUrl(c.author),
      },
      body: c.body,
      createdAt: c.createdAt.toISOString(),
      editedAt: c.editedAt ? c.editedAt.toISOString() : null,
      parentId: c.parentId ? c.parentId.toHexString() : null,
      likes: c.likeCount ?? 0,
      liked: liked.has(c._id.toHexString()),
      replyCount: c.replyCount ?? 0,
      mentions: (c.mentions ?? []).flatMap((id) => {
        const u = mentioned.find((m) => m._id.equals(id));
        return u?.username ? [{ id: id.toHexString(), username: u.username }] : [];
      }),
    }));
  }

  async function load(me: ObjectId, id: ObjectId): Promise<Comment> {
    const [row] = await db.comments
      .aggregate<Row>([
        { $match: { _id: id } },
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
      ])
      .toArray();
    if (!row) throw notFound('This comment');
    return (await shape(me, [row]))[0]!;
  }

  app.get<{ Params: { id: string } }>('/posts/:id/comments', async (req): Promise<Comment[]> => {
    const postId = oid(req.params.id, 'This post');
    const q = parse(listQuery, req.query);
    await visible(req.userId, postId);
    const blocked = await blockedIds(db, req.userId);
    const parent = q.parent ? new ObjectId(q.parent) : null;
    // Top: most Respect first, then newest. Replies read oldest first, like a conversation.
    const sort =
      parent || q.sort === 'old'
        ? { createdAt: 1 as const }
        : q.sort === 'new'
          ? { createdAt: -1 as const }
          : { likeCount: -1 as const, createdAt: -1 as const };
    const rows = await db.comments
      .aggregate<Row>([
        { $match: { postId, userId: { $nin: blocked }, parentId: parent ?? { $in: [null, undefined] } } },
        { $sort: sort },
        { $limit: PAGE },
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
      ])
      .toArray();
    return shape(req.userId, rows);
  });

  app.post<{ Params: { id: string } }>(
    '/posts/:id/comments',
    { config: { rateLimit: { max: 40, timeWindow: '10 minutes' } } },
    async (req, reply): Promise<Comment> => {
      const postId = oid(req.params.id, 'This post');
      const { body, parentId } = parse(createBody, req.body);
      const post = await visible(req.userId, postId);

      // Replies sit one level deep: a reply to a reply attaches to the same top-level comment.
      let parent: CommentDoc | null = null;
      if (parentId) {
        const found = await db.comments.findOne({ _id: new ObjectId(parentId), postId });
        if (!found) throw badRequest('The comment you are replying to is gone.', 'parent_missing');
        parent = found.parentId ? await db.comments.findOne({ _id: found.parentId }) : found;
        if (!parent) throw badRequest('The comment you are replying to is gone.', 'parent_missing');
      }

      const people = await resolveMentions(db, req.userId, body);
      const id = new ObjectId();
      await db.comments.insertOne({
        _id: id,
        postId,
        userId: req.userId,
        body,
        createdAt: clock(),
        parentId: parent?._id ?? null,
        likeCount: 0,
        replyCount: 0,
        mentions: people.filter((p) => p.inText).map((p) => p.id),
      });
      await db.posts.updateOne({ _id: postId }, { $inc: { commentCount: 1 } });
      if (parent) await db.comments.updateOne({ _id: parent._id }, { $inc: { replyCount: 1 } });

      // Tell the post's owner, the person replied to, and anyone mentioned, once each.
      const told = new Set<string>([req.userId.toHexString()]);
      const tell = (userId: ObjectId, type: 'comment' | 'reply' | 'mention') => {
        if (told.has(userId.toHexString())) return;
        told.add(userId.toHexString());
        notify.emit(userId, {
          type,
          actorId: req.userId,
          subject: body,
          url: `/post/${postId.toHexString()}`,
          postId,
          commentId: id,
        });
      };
      if (parent) tell(parent.userId, 'reply');
      for (const p of people.filter((x) => x.inText)) tell(p.id, 'mention');
      tell(new ObjectId(post.author.id), 'comment');

      reply.status(201);
      return load(req.userId, id);
    },
  );

  /** Edit your own comment. */
  app.patch<{ Params: { id: string } }>('/comments/:id', async (req): Promise<Comment> => {
    const id = oid(req.params.id, 'This comment');
    const { body } = parse(z.object({ body: trimmed(1, 500) }), req.body);
    const people = await resolveMentions(db, req.userId, body);
    const res = await db.comments.updateOne(
      { _id: id, userId: req.userId },
      { $set: { body, editedAt: clock(), mentions: people.filter((p) => p.inText).map((p) => p.id) } },
    );
    if (!res.matchedCount) throw notFound('This comment');
    return load(req.userId, id);
  });

  /** Delete your own comment, or any comment on your own post. Replies to it go with it. */
  app.delete<{ Params: { id: string } }>('/comments/:id', async (req, reply) => {
    const id = oid(req.params.id, 'This comment');
    const comment = await db.comments.findOne({ _id: id });
    if (!comment) throw notFound('This comment');
    const mine = comment.userId.equals(req.userId);
    const onMyPost =
      !mine && (await db.posts.countDocuments({ _id: comment.postId, userId: req.userId }, { limit: 1 }));
    if (!mine && !onMyPost) throw notFound('This comment');

    const replies = await db.comments.find({ parentId: id }, { projection: { _id: 1 } }).toArray();
    const gone = [id, ...replies.map((r) => r._id)];
    const removed = (await db.comments.deleteMany({ _id: { $in: gone } })).deletedCount;
    await db.commentLikes.deleteMany({ commentId: { $in: gone } });
    if (removed) await db.posts.updateOne({ _id: comment.postId }, { $inc: { commentCount: -removed } });
    if (comment.parentId) await db.comments.updateOne({ _id: comment.parentId }, { $inc: { replyCount: -1 } });
    return reply.status(204).send();
  });

  /** Respect on a comment. Idempotent: PUT adds, DELETE removes. */
  app.put<{ Params: { id: string } }>('/comments/:id/like', async (req, reply) => {
    const id = oid(req.params.id, 'This comment');
    const comment = await db.comments.findOne({ _id: id });
    if (!comment) throw notFound('This comment');
    await visible(req.userId, comment.postId);
    try {
      await db.commentLikes.insertOne({ _id: new ObjectId(), commentId: id, userId: req.userId, createdAt: clock() });
      await db.comments.updateOne({ _id: id }, { $inc: { likeCount: 1 } });
      notify.emit(comment.userId, {
        type: 'comment_like',
        actorId: req.userId,
        url: `/post/${comment.postId.toHexString()}`,
        postId: comment.postId,
        commentId: id,
      });
    } catch (e) {
      if (!(e instanceof MongoServerError && e.code === 11000)) throw e;
    }
    return reply.status(204).send();
  });

  app.delete<{ Params: { id: string } }>('/comments/:id/like', async (req, reply) => {
    const id = oid(req.params.id, 'This comment');
    const res = await db.commentLikes.deleteOne({ commentId: id, userId: req.userId });
    if (res.deletedCount) await db.comments.updateOne({ _id: id }, { $inc: { likeCount: -1 } });
    return reply.status(204).send();
  });
}
