import { ObjectId, MongoServerError } from 'mongodb';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  catalogEntry,
  type AppNotification,
  type NotificationList,
  type NotificationSettings,
  type PersonCard,
} from '../../../shared/api.js';
import type { Deps } from '../deps.js';
import { badRequest, conflict, forbidden, notFound } from '../lib/errors.js';
import { avatarUrl, mediaUrl } from '../lib/mappers.js';
import { objectIdString, oid, parse, trimmed } from '../lib/validate.js';
import { friendIds, personCards } from '../services/social.js';
import { blockedIds, isBlocked } from '../services/safety.js';
import { istWeekStart } from '../lib/time.js';

const PAGE = 50;
const isDuplicateKey = (e: unknown) => e instanceof MongoServerError && e.code === 11000;
const settingsBody = z
  .object({
    messages: z.boolean(),
    quests: z.boolean(),
    social: z.boolean(),
    friends: z.boolean(),
    calls: z.boolean(),
  })
  .partial()
  .strict();

/** Following, the friend circle, people to follow, notifications and challenges between friends. */
export async function socialRoutes(app: FastifyInstance, { db, clock, notify }: Deps) {
  // --- Following ---------------------------------------------------------------------------------------

  app.put<{ Params: { userId: string } }>('/follows/:userId', async (req, reply) => {
    const target = oid(req.params.userId, 'This person');
    if (target.equals(req.userId)) throw badRequest('You cannot follow yourself.');
    const exists = await db.users.countDocuments({ _id: target, onboarded: true }, { limit: 1 });
    if (!exists || (await isBlocked(db, req.userId, target))) throw notFound('This person');
    try {
      await db.follows.insertOne({
        _id: new ObjectId(),
        followerId: req.userId,
        followeeId: target,
        createdAt: clock(),
      });
      notify.emit(target, { type: 'follow', actorId: req.userId, url: `/user/${req.userId.toHexString()}` });
    } catch (e) {
      if (!isDuplicateKey(e)) throw e; // already following: fine
    }
    return reply.status(204).send();
  });

  app.delete<{ Params: { userId: string } }>('/follows/:userId', async (req, reply) => {
    await db.follows.deleteOne({ followerId: req.userId, followeeId: oid(req.params.userId, 'This person') });
    return reply.status(204).send();
  });

  async function listFollow(
    req: { userId: ObjectId; params: { id: string }; query: { before?: string } },
    field: 'followeeId' | 'followerId',
  ) {
    const id = oid(req.params.id, 'This person');
    if (!id.equals(req.userId) && (await isBlocked(db, req.userId, id))) throw notFound('This person');
    const other = field === 'followeeId' ? 'followerId' : 'followeeId';
    const before = req.query.before ? new Date(req.query.before) : null;
    const rows = await db.follows
      .find({ [field]: id, ...(before && !Number.isNaN(before.getTime()) ? { createdAt: { $lt: before } } : {}) })
      .sort({ createdAt: -1 })
      .limit(PAGE)
      .toArray();
    const blocked = await blockedIds(db, req.userId);
    const users = await db.users
      .find({
        _id: { $in: rows.map((r) => r[other]).filter((u) => !blocked.some((b) => b.equals(u))) },
        onboarded: true,
      })
      .toArray();
    const order = new Map(rows.map((r, i) => [r[other].toHexString(), i]));
    users.sort((a, b) => order.get(a._id.toHexString())! - order.get(b._id.toHexString())!);
    return personCards(db, req.userId, users);
  }

  app.get<{ Params: { id: string }; Querystring: { before?: string } }>(
    '/users/:id/followers',
    (req): Promise<PersonCard[]> => listFollow(req, 'followeeId'),
  );
  app.get<{ Params: { id: string }; Querystring: { before?: string } }>(
    '/users/:id/following',
    (req): Promise<PersonCard[]> => listFollow(req, 'followerId'),
  );

  /** The friend circle: people who follow each other. */
  app.get('/me/friends', async (req): Promise<PersonCard[]> => {
    const ids = await friendIds(db, req.userId);
    const users = await db.users
      .find({ _id: { $in: ids }, onboarded: true })
      .sort({ name: 1 })
      .toArray();
    return personCards(db, req.userId, users);
  });

  /** People worth following: they share your activities (and city), you do not follow them yet. */
  app.get('/people/suggested', async (req): Promise<PersonCard[]> => {
    const me = await db.users.findOne({ _id: req.userId }, { projection: { interests: 1, city: 1 } });
    if (!me) throw notFound('Your account');
    const mine = me.interests.map((i) => i.activity);
    const [following, blocked] = await Promise.all([
      db.follows.find({ followerId: req.userId }, { projection: { followeeId: 1 } }).toArray(),
      blockedIds(db, req.userId),
    ]);
    const skip = [req.userId, ...following.map((f) => f.followeeId), ...blocked];
    const pool = await db.users
      .find({ onboarded: true, _id: { $nin: skip }, 'interests.activity': { $in: mine } })
      .limit(200)
      .toArray();
    const scored = pool
      .map((u) => {
        const shared = u.interests.filter((i) => mine.includes(i.activity)).map((i) => i.activity);
        const sameCity = u.city === me.city;
        return { u, shared, score: shared.length * 2 + (sameCity ? 1 : 0) };
      })
      .sort((a, b) => b.score - a.score || a.u.name.localeCompare(b.u.name))
      .slice(0, 12);
    const reasons = new Map(
      scored.map(({ u, shared }) => [
        u._id.toHexString(),
        shared.length === 1 ? `Also into ${shared[0]}` : `${shared.length} shared activities`,
      ]),
    );
    return personCards(
      db,
      req.userId,
      scored.map((s) => s.u),
      reasons,
    );
  });

  // --- Notifications -----------------------------------------------------------------------------------

  app.get<{ Querystring: { before?: string } }>('/notifications', async (req): Promise<NotificationList> => {
    const before = req.query.before ? new Date(req.query.before) : null;
    const rows = await db.notifications
      .find({
        userId: req.userId,
        ...(before && !Number.isNaN(before.getTime()) ? { createdAt: { $lt: before } } : {}),
      })
      .sort({ createdAt: -1 })
      .limit(PAGE)
      .toArray();
    const actors = await db.users
      .find(
        { _id: { $in: rows.flatMap((r) => (r.actorId ? [r.actorId] : [])) } },
        { projection: { name: 1, username: 1, avatarMediaId: 1 } },
      )
      .toArray();
    const pending = new Set(
      (
        await db.challenges
          .find(
            { _id: { $in: rows.flatMap((r) => (r.challengeId ? [r.challengeId] : [])) }, status: 'pending' },
            { projection: { _id: 1 } },
          )
          .toArray()
      ).map((c) => c._id.toHexString()),
    );
    const items: AppNotification[] = rows.map((r) => {
      const a = actors.find((x) => r.actorId && x._id.equals(r.actorId));
      return {
        id: r._id.toHexString(),
        type: r.type,
        actor: a
          ? { id: a._id.toHexString(), name: a.name, username: a.username ?? null, avatarUrl: avatarUrl(a) }
          : null,
        text: r.text,
        url: r.url,
        mediaUrl: r.mediaId ? mediaUrl(r.mediaId) : null,
        createdAt: r.createdAt.toISOString(),
        read: r.readAt !== null,
        challengeId: r.challengeId && pending.has(r.challengeId.toHexString()) ? r.challengeId.toHexString() : null,
      };
    });
    return { items, unread: await notify.unread(req.userId) };
  });

  app.get('/notifications/unread', async (req) => ({ unread: await notify.unread(req.userId) }));

  /** Mark some (or, with no ids, all) notifications as read. */
  app.post('/notifications/read', async (req, reply) => {
    const { ids } = parse(z.object({ ids: z.array(objectIdString).max(100).optional() }), req.body ?? {});
    await db.notifications.updateMany(
      { userId: req.userId, readAt: null, ...(ids ? { _id: { $in: ids.map((i) => new ObjectId(i)) } } : {}) },
      { $set: { readAt: clock() } },
    );
    return reply.status(204).send();
  });

  app.put('/me/notification-settings', async (req): Promise<NotificationSettings> => {
    const body = parse(settingsBody, req.body);
    const user = await db.users.findOne({ _id: req.userId }, { projection: { notifPrefs: 1 } });
    const next = { ...DEFAULT_NOTIFICATION_SETTINGS, ...(user?.notifPrefs ?? {}), ...body };
    await db.users.updateOne({ _id: req.userId }, { $set: { notifPrefs: next } });
    return next;
  });

  // --- Challenges between friends ----------------------------------------------------------------------

  /** Dare a friend to take a quest. They get a notification and can accept it as one of their own. */
  app.post('/challenges', { config: { rateLimit: { max: 30, timeWindow: '1 hour' } } }, async (req, reply) => {
    const body = parse(
      z.object({ toUserId: objectIdString, questId: objectIdString, note: trimmed(0, 140).nullable().optional() }),
      req.body,
    );
    const to = new ObjectId(body.toUserId);
    const friends = await friendIds(db, req.userId);
    if (!friends.some((f) => f.equals(to))) throw forbidden('You can only challenge people in your friend circle.');
    const quest = await db.quests.findOne({ _id: new ObjectId(body.questId), authorId: null });
    if (!quest) throw notFound('This quest');
    const id = new ObjectId();
    await db.challenges.insertOne({
      _id: id,
      fromId: req.userId,
      toId: to,
      questId: quest._id,
      note: body.note || null,
      status: 'pending',
      createdAt: clock(),
    });
    notify.emit(to, {
      type: 'challenge',
      actorId: req.userId,
      subject: quest.title,
      url: '/notifications',
      challengeId: id,
    });
    return reply.status(201).send({ id: id.toHexString() });
  });

  /** Accepting makes it one of this week's quests (they still read the safety notes before starting it). */
  app.post<{ Params: { id: string } }>('/challenges/:id/accept', async (req) => {
    const id = oid(req.params.id, 'This challenge');
    const c = await db.challenges.findOneAndUpdate(
      { _id: id, toId: req.userId, status: 'pending' },
      { $set: { status: 'accepted' } },
    );
    if (!c) throw notFound('This challenge');
    const quest = await db.quests.findOne({ _id: c.questId });
    if (!quest) throw notFound('This quest');
    const now = clock();
    let userQuestId = new ObjectId();
    try {
      await db.userQuests.insertOne({
        _id: userQuestId,
        userId: req.userId,
        questId: quest._id,
        status: 'offered',
        progress: 0,
        weekStart: istWeekStart(now),
        startedAt: null,
        completedAt: null,
        createdAt: now,
      });
    } catch (e) {
      if (!isDuplicateKey(e)) throw e;
      const existing = await db.userQuests.findOne({
        userId: req.userId,
        questId: quest._id,
        weekStart: istWeekStart(now),
      });
      if (!existing) throw conflict('You already have this quest.');
      userQuestId = existing._id;
    }
    notify.emit(c.fromId, {
      type: 'challenge_accepted',
      actorId: req.userId,
      subject: quest.title,
      url: `/user/${req.userId.toHexString()}`,
    });
    return { userQuestId: userQuestId.toHexString(), risk: catalogEntry(quest.activity)?.risk ?? 'low' };
  });

  app.post<{ Params: { id: string } }>('/challenges/:id/decline', async (req, reply) => {
    const res = await db.challenges.updateOne(
      { _id: oid(req.params.id, 'This challenge'), toId: req.userId, status: 'pending' },
      { $set: { status: 'declined' } },
    );
    if (!res.matchedCount) throw notFound('This challenge');
    return reply.status(204).send();
  });
}
