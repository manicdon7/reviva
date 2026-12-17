import { ObjectId } from 'mongodb';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { catalogEntry, type UserQuest } from '../../../shared/api.js';
import type { Deps } from '../deps.js';
import { badRequest, conflict, forbidden, notFound } from '../lib/errors.js';
import { toUserQuest } from '../lib/mappers.js';
import { istWeekStart } from '../lib/time.js';
import { activity, oid, parse, trimmed } from '../lib/validate.js';
import { assignWeek } from '../services/quests.js';

const customBody = z.object({
  title: trimmed(3, 80),
  activity,
  targetCount: z.number().int().min(1).max(14),
  ackSafety: z.boolean().optional(),
});

const acceptBody = z.object({ ackSafety: z.boolean().optional() }).optional();

/** Challenges with some risk need the person to say they have read the safety notes. */
function needsAck(activityName: string) {
  return (catalogEntry(activityName)?.risk ?? 'low') !== 'low';
}
const ackRequired = () =>
  badRequest('Read the safety notes and agree before you take this challenge.', 'safety_ack_required');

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
    const body = parse(acceptBody, req.body) ?? {};
    const current = await load(req.userId, id);
    const acked = body.ackSafety === true;
    if (current.status === 'offered') {
      if (needsAck(current.quest.activity) && !acked) throw ackRequired();
      await db.userQuests.updateOne(
        { _id: id, userId: req.userId, status: 'offered' },
        { $set: { status: 'active', startedAt: clock(), ...(acked ? { safetyAckedAt: clock() } : {}) } },
      );
    }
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
    if (needsAck(body.activity) && body.ackSafety !== true) throw ackRequired();
    const now = clock();
    const questId = new ObjectId();
    await db.quests.insertOne({
      _id: questId,
      title: body.title,
      activity: body.activity,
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
      safetyAckedAt: body.ackSafety === true ? now : null,
      weekStart: istWeekStart(now),
      startedAt: now,
      completedAt: null,
      createdAt: now,
    });
    return reply.status(201).send(await load(req.userId, id));
  });

  /** Rename your own quest or change how many sessions it takes. Library quests cannot be edited. */
  app.patch<{ Params: { id: string } }>('/user-quests/:id', async (req) => {
    const id = oid(req.params.id, 'This quest');
    const body = parse(
      z.object({ title: trimmed(3, 80).optional(), targetCount: z.number().int().min(1).max(14).optional() }).strict(),
      req.body,
    );
    const uq = await db.userQuests.findOne({ _id: id, userId: req.userId });
    const quest = uq && (await db.quests.findOne({ _id: uq.questId }));
    if (!uq || !quest) throw notFound('This quest');
    if (!quest.authorId?.equals(req.userId)) throw forbidden('Only quests you made yourself can be edited.');

    const set: Record<string, unknown> = {};
    if (body.title !== undefined) set.title = body.title;
    if (body.targetCount !== undefined) set.targetCount = body.targetCount;
    if (Object.keys(set).length) await db.quests.updateOne({ _id: quest._id }, { $set: set });

    // A lower target can finish the quest; a higher one reopens it.
    const target = body.targetCount ?? quest.targetCount;
    if (uq.status === 'completed' && uq.progress < target)
      await db.userQuests.updateOne({ _id: id }, { $set: { status: 'active', completedAt: null } });
    else if (uq.status === 'active' && uq.progress >= target)
      await db.userQuests.updateOne({ _id: id }, { $set: { status: 'completed', completedAt: clock() } });
    return load(req.userId, id);
  });

  /** Remove a quest you made. Proof posts you already shared stay. */
  app.delete<{ Params: { id: string } }>('/user-quests/:id', async (req, reply) => {
    const id = oid(req.params.id, 'This quest');
    const uq = await db.userQuests.findOne({ _id: id, userId: req.userId });
    const quest = uq && (await db.quests.findOne({ _id: uq.questId }));
    if (!uq || !quest) throw notFound('This quest');
    if (!quest.authorId?.equals(req.userId))
      throw forbidden('Only quests you made yourself can be removed. Swap it instead.');
    await db.userQuests.deleteOne({ _id: id });
    if (!(await db.userQuests.countDocuments({ questId: quest._id }, { limit: 1 })))
      await db.quests.deleteOne({ _id: quest._id });
    return reply.status(204).send();
  });
}
