import { ObjectId, MongoServerError } from 'mongodb';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { BlockedUser } from '../../../shared/api.js';
import type { Deps } from '../deps.js';
import { badRequest } from '../lib/errors.js';
import { objectIdString, oid, parse, trimmed } from '../lib/validate.js';

const reportBody = z.object({
  targetType: z.enum(['user', 'post', 'comment', 'message', 'meetup']),
  targetId: objectIdString,
  reason: trimmed(1, 500),
});

export async function safetyRoutes(app: FastifyInstance, { db, clock }: Deps) {
  /** Reports go to a review queue (the `reports` collection, status "open"). */
  app.post('/reports', { config: { rateLimit: { max: 20, timeWindow: '1 hour' } } }, async (req, reply) => {
    const body = parse(reportBody, req.body);
    await db.reports.insertOne({
      _id: new ObjectId(),
      reporterId: req.userId,
      targetType: body.targetType,
      targetId: new ObjectId(body.targetId),
      reason: body.reason,
      status: 'open',
      createdAt: clock(),
    });
    return reply.status(201).send();
  });

  app.get('/blocks', async (req): Promise<BlockedUser[]> => {
    const rows = await db.blocks
      .aggregate<{ blockedId: ObjectId; user: { name: string }[] }>([
        { $match: { blockerId: req.userId } },
        { $sort: { createdAt: -1 } },
        {
          $lookup: {
            from: 'users',
            localField: 'blockedId',
            foreignField: '_id',
            as: 'user',
            pipeline: [{ $project: { name: 1 } }],
          },
        },
      ])
      .toArray();
    return rows.map((b) => ({ id: b.blockedId.toHexString(), name: b.user[0]?.name ?? '' }));
  });

  app.put<{ Params: { userId: string } }>('/blocks/:userId', async (req, reply) => {
    const blockedId = oid(req.params.userId, 'This person');
    if (blockedId.equals(req.userId)) throw badRequest('You cannot block yourself.');
    try {
      await db.blocks.insertOne({ _id: new ObjectId(), blockerId: req.userId, blockedId, createdAt: clock() });
    } catch (e) {
      if (!(e instanceof MongoServerError && e.code === 11000)) throw e;
    }
    // Blocking ends any following, both ways.
    await db.follows.deleteMany({
      $or: [
        { followerId: req.userId, followeeId: blockedId },
        { followerId: blockedId, followeeId: req.userId },
      ],
    });
    return reply.status(204).send();
  });

  app.delete<{ Params: { userId: string } }>('/blocks/:userId', async (req, reply) => {
    await db.blocks.deleteOne({ blockerId: req.userId, blockedId: oid(req.params.userId, 'This person') });
    return reply.status(204).send();
  });
}
