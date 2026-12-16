import { ObjectId } from 'mongodb';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { UserQuest } from '../../../shared/api.js';
import type { Deps } from '../deps.js';
import { conflict, notFound } from '../lib/errors.js';
import { toUserQuest } from '../lib/mappers.js';
import { istWeekStart } from '../lib/time.js';
import { activity, oid, parse, trimmed } from '../lib/validate.js';
import { canonicalActivity } from '../services/activities.js';
import { assignWeek } from '../services/quests.js';

const customBody = z.object({
  title: trimmed(3, 80),
  activity,
  targetCount: z.number().int().min(1).max(14),
});

export async function questRoutes(app: FastifyInstance, { db, clock }: Deps) {
  async function load(userId: ObjectId, id: ObjectId): Promise<UserQuest> {
    const uq = await db.userQuests.findOne({ _id: id, userId });
    const quest = uq && (await db.quests.findOne({ _id: uq.questId }));
    if (!uq || !quest) throw notFound('This quest');
    return toUserQuest(uq, quest);
  }

  /** This week's quests; offers new ones for any missing type. */
  app.get('/quests/week', async (req) => assignWeek(db, req.userId, clock()));

  app.get<{ Params: { id: string } }>('/user-quests/:id', async (req) =>
    load(req.userId, oid(req.params.id, 'This quest')),
  );

  app.post<{ Params: { id: string } }>('/user-quests/:id/accept', async (req) => {
    const id = oid(req.params.id, 'This quest');
    await db.userQuests.updateOne(
      { _id: id, userId: req.userId, status: 'offered' },
      { $set: { status: 'active', startedAt: clock() } },
    );
    return load(req.userId, id);
  });

  /** Swap an offered or active library quest for another of the same type. */
  app.post<{ Params: { id: string } }>('/user-quests/:id/skip', async (req) => {
    const id = oid(req.params.id, 'This quest');
    const res = await db.userQuests.updateOne(
      { _id: id, userId: req.userId, status: { $in: ['offered', 'active'] } },
      { $set: { status: 'skipped' } },
    );
    if (res.matchedCount === 0) throw conflict('This quest can no longer be swapped.');
    return assignWeek(db, req.userId, clock());
  });

  /** Custom quests are weekly and start active. */
  app.post('/user-quests', async (req, reply) => {
    const body = parse(customBody, req.body);
    const now = clock();
    const questId = new ObjectId();
    await db.quests.insertOne({
      _id: questId,
      title: body.title,
      activity: await canonicalActivity(db, body.activity),
      type: 'weekly',
      difficulty: 1,
      description: '',
      targetCount: body.targetCount,
      xp: 20,
      authorId: req.userId,
      createdAt: now,
    });
    const id = new ObjectId();
    await db.userQuests.insertOne({
      _id: id,
      userId: req.userId,
      questId,
      status: 'active',
      progress: 0,
      weekStart: istWeekStart(now),
      startedAt: now,
      completedAt: null,
      createdAt: now,
    });
    return reply.status(201).send(await load(req.userId, id));
  });
}
