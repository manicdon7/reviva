import { ObjectId } from 'mongodb';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { BucketItem, BucketList } from '../../../shared/api.js';
import type { BucketItemDoc } from '../db.js';
import type { Deps } from '../deps.js';
import { conflict, notFound } from '../lib/errors.js';
import { istDate } from '../lib/time.js';
import { activity, oid, parse, trimmed } from '../lib/validate.js';
import { friendIds, isFriend } from '../services/social.js';

const MAX_ITEMS = 100;
const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((d) => !Number.isNaN(Date.parse(`${d}T00:00:00Z`)), 'must be a real date');
const year = z.coerce.number().int().min(2020).max(2100);

const createBody = z.object({
  year,
  title: trimmed(3, 120),
  activity: activity.nullable().optional(),
  targetDate: date.nullable().optional(),
  notes: trimmed(0, 300).nullable().optional(),
});
const updateBody = z
  .object({
    title: trimmed(3, 120).optional(),
    activity: activity.nullable().optional(),
    targetDate: date.nullable().optional(),
    notes: trimmed(0, 300).nullable().optional(),
    done: z.boolean().optional(),
  })
  .strict();

const toItem = (b: BucketItemDoc): BucketItem => ({
  id: b._id.toHexString(),
  year: b.year,
  title: b.title,
  activity: b.activity,
  targetDate: b.targetDate,
  notes: b.notes,
  done: b.done,
  doneAt: b.doneAt ? b.doneAt.toISOString() : null,
  createdAt: b.createdAt.toISOString(),
});

/** Not done first (soonest target first, undated last), then done, newest first. */
const order = (a: BucketItem, b: BucketItem) =>
  Number(a.done) - Number(b.done) ||
  (a.done
    ? (b.doneAt ?? '').localeCompare(a.doneAt ?? '')
    : (a.targetDate ?? '9999').localeCompare(b.targetDate ?? '9999')) ||
  a.createdAt.localeCompare(b.createdAt);

/** A yearly bucket list: things to do this year, each with an optional target date. */
export async function bucketRoutes(app: FastifyInstance, { db, clock, notify }: Deps) {
  const thisYear = () => Number(istDate(clock()).slice(0, 4));

  async function list(owner: ObjectId, y: number): Promise<BucketItem[]> {
    const rows = await db.bucketItems.find({ userId: owner, year: y }).toArray();
    return rows.map(toItem).sort(order);
  }

  app.get<{ Querystring: { year?: string } }>('/bucket', async (req): Promise<BucketList> => {
    const y = req.query.year ? parse(year, req.query.year) : thisYear();
    const me = await db.users.findOne({ _id: req.userId }, { projection: { bucketVisibility: 1 } });
    return { year: y, items: await list(req.userId, y), visibility: me?.bucketVisibility ?? 'friends' };
  });

  /** Someone else's list, if they let you see it. */
  app.get<{ Params: { id: string }; Querystring: { year?: string } }>(
    '/users/:id/bucket',
    async (req): Promise<BucketList> => {
      const id = oid(req.params.id, 'This list');
      const y = req.query.year ? parse(year, req.query.year) : thisYear();
      const user = await db.users.findOne({ _id: id, onboarded: true }, { projection: { bucketVisibility: 1 } });
      if (!user) throw notFound('This list');
      const visibility = user.bucketVisibility ?? 'friends';
      const allowed =
        id.equals(req.userId) ||
        visibility === 'public' ||
        (visibility === 'friends' && (await isFriend(db, req.userId, id)));
      if (!allowed) throw notFound('This list');
      return { year: y, items: await list(id, y), visibility };
    },
  );

  app.post(
    '/bucket',
    { config: { rateLimit: { max: 60, timeWindow: '10 minutes' } } },
    async (req, reply): Promise<BucketItem> => {
      const body = parse(createBody, req.body);
      if (body.targetDate && Number(body.targetDate.slice(0, 4)) !== body.year)
        throw conflict(`Pick a date in ${body.year}, or leave it empty.`, 'date_outside_year');
      if ((await db.bucketItems.countDocuments({ userId: req.userId, year: body.year })) >= MAX_ITEMS)
        throw conflict(`A bucket list can hold ${MAX_ITEMS} things.`, 'list_full');
      const doc: BucketItemDoc = {
        _id: new ObjectId(),
        userId: req.userId,
        year: body.year,
        title: body.title,
        activity: body.activity ?? null,
        targetDate: body.targetDate ?? null,
        notes: body.notes || null,
        done: false,
        doneAt: null,
        createdAt: clock(),
      };
      await db.bucketItems.insertOne(doc);
      reply.status(201);
      return toItem(doc);
    },
  );

  app.patch<{ Params: { id: string } }>('/bucket/:id', async (req): Promise<BucketItem> => {
    const id = oid(req.params.id, 'This item');
    const body = parse(updateBody, req.body);
    const current = await db.bucketItems.findOne({ _id: id, userId: req.userId });
    if (!current) throw notFound('This item');
    const set: Partial<BucketItemDoc> = {};
    if (body.title !== undefined) set.title = body.title;
    if (body.activity !== undefined) set.activity = body.activity;
    if (body.notes !== undefined) set.notes = body.notes || null;
    if (body.targetDate !== undefined) {
      if (body.targetDate && Number(body.targetDate.slice(0, 4)) !== current.year)
        throw conflict(`Pick a date in ${current.year}, or leave it empty.`, 'date_outside_year');
      set.targetDate = body.targetDate;
    }
    if (body.done !== undefined && body.done !== current.done) {
      set.done = body.done;
      set.doneAt = body.done ? clock() : null;
    }
    const updated = await db.bucketItems.findOneAndUpdate({ _id: id }, { $set: set }, { returnDocument: 'after' });

    // Ticking something off tells the friend circle, unless the list is private.
    if (set.done === true) {
      const me = await db.users.findOne({ _id: req.userId }, { projection: { bucketVisibility: 1 } });
      if ((me?.bucketVisibility ?? 'friends') !== 'private') {
        for (const friend of (await friendIds(db, req.userId)).slice(0, 100))
          notify.emit(friend, {
            type: 'bucket_done',
            actorId: req.userId,
            subject: current.title,
            url: `/bucket/${req.userId.toHexString()}`,
          });
      }
    }
    return toItem(updated!);
  });

  app.delete<{ Params: { id: string } }>('/bucket/:id', async (req, reply) => {
    const res = await db.bucketItems.deleteOne({ _id: oid(req.params.id, 'This item'), userId: req.userId });
    if (!res.deletedCount) throw notFound('This item');
    return reply.status(204).send();
  });
}
