import { ObjectId, type Document } from 'mongodb';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { MeetupDetail, MeetupSummary, Venue } from '../../../shared/api.js';
import type { MeetupDoc } from '../db.js';
import type { Deps } from '../deps.js';
import { conflict, forbidden, gone, notFound } from '../lib/errors.js';
import { fromPoint, metresToKm, toPoint } from '../lib/geo.js';
import { avatarUrl } from '../lib/mappers.js';
import { activity, coords, oid, parse, trimmed } from '../lib/validate.js';
import { canonicalActivity } from '../services/activities.js';
import { blockedIds, isBlocked } from '../services/safety.js';

const NEARBY_METRES = 15_000;
const HOUR_MS = 60 * 60 * 1000;

const createBody = z.object({
  activity,
  title: trimmed(3, 80),
  placeName: trimmed(3, 80),
  location: coords,
  startsAt: z.iso.datetime(),
  maxPeople: z.number().int().min(2).max(30),
  notes: trimmed(0, 300).nullable(),
  beginnerFriendly: z.boolean(),
  womenOnly: z.boolean(),
});

const updateBody = createBody.omit({ activity: true }).partial().strict();

const listQuery = z.object({ activity: activity.optional() });
const venueQuery = z.object({
  activity,
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
});

type Row = MeetupDoc & { distance?: number; host: { _id: ObjectId; name: string } };

function toSummary(m: Row, me: ObjectId): MeetupSummary {
  return {
    id: m._id.toHexString(),
    host: { id: m.hostId.toHexString(), name: m.host.name },
    activity: m.activity,
    title: m.title,
    placeName: m.placeName,
    startsAt: m.startsAt.toISOString(),
    maxPeople: m.maxPeople,
    going: m.attendees.length,
    joined: m.attendees.some((a) => a.equals(me)),
    beginnerFriendly: m.beginnerFriendly,
    womenOnly: m.womenOnly,
    cancelled: m.cancelled,
    distanceKm: m.distance != null ? metresToKm(m.distance) : null,
  };
}

const hostLookup: Document[] = [
  {
    $lookup: {
      from: 'users',
      localField: 'hostId',
      foreignField: '_id',
      as: 'host',
      pipeline: [{ $project: { name: 1 } }],
    },
  },
  { $unwind: '$host' },
];

export async function meetupRoutes(app: FastifyInstance, { db, push, clock }: Deps) {
  /** Upcoming meetups within 15 km (or everywhere if the person has no location yet). */
  app.get('/meetups', async (req): Promise<MeetupSummary[]> => {
    const q = parse(listQuery, req.query);
    const [me, blocked] = await Promise.all([
      db.users.findOne({ _id: req.userId }, { projection: { location: 1 } }),
      blockedIds(db, req.userId),
    ]);
    const match: Document = {
      cancelled: false,
      startsAt: { $gt: new Date(clock().getTime() - HOUR_MS) },
      hostId: { $nin: blocked },
      ...(q.activity ? { activity: q.activity } : {}),
    };
    const first: Document = me?.location
      ? {
          $geoNear: {
            near: me.location,
            distanceField: 'distance',
            maxDistance: NEARBY_METRES,
            spherical: true,
            query: match,
          },
        }
      : { $match: match };
    const rows = await db.meetups
      .aggregate<Row>([first, { $sort: { startsAt: 1 } }, { $limit: 100 }, ...hostLookup])
      .toArray();
    return rows.map((m) => toSummary(m, req.userId));
  });

  app.post('/meetups', async (req, reply) => {
    const body = parse(createBody, req.body);
    const startsAt = new Date(body.startsAt);
    if (startsAt.getTime() < clock().getTime()) throw conflict('Pick a time in the future.', 'in_past');
    const id = new ObjectId();
    await db.meetups.insertOne({
      _id: id,
      hostId: req.userId,
      activity: await canonicalActivity(db, body.activity),
      title: body.title,
      placeName: body.placeName,
      location: toPoint(body.location, false), // a public venue, so the exact point is fine
      startsAt,
      maxPeople: body.maxPeople,
      attendees: [req.userId],
      notes: body.notes || null,
      beginnerFriendly: body.beginnerFriendly,
      womenOnly: body.womenOnly,
      cancelled: false,
      createdAt: clock(),
    });
    return reply.status(201).send({ id: id.toHexString() });
  });

  async function detail(me: ObjectId, id: ObjectId): Promise<MeetupDetail> {
    const [m] = await db.meetups.aggregate<Row>([{ $match: { _id: id } }, ...hostLookup]).toArray();
    if (!m || (await isBlocked(db, me, m.hostId))) throw notFound('This meetup');
    const people = await db.users
      .find({ _id: { $in: m.attendees } }, { projection: { name: 1, avatarMediaId: 1 } })
      .toArray();
    return {
      ...toSummary(m, me),
      notes: m.notes,
      attendees: m.attendees
        .map((a) => people.find((p) => p._id.equals(a)))
        .filter((p) => !!p)
        .map((p) => ({ id: p._id.toHexString(), name: p.name, avatarUrl: avatarUrl(p) })),
    };
  }

  app.get<{ Params: { id: string } }>('/meetups/:id', async (req) =>
    detail(req.userId, oid(req.params.id, 'This meetup')),
  );

  /** Atomic: the capacity check and the join are one write, so a meetup can never overfill. */
  app.post<{ Params: { id: string } }>('/meetups/:id/join', async (req, reply) => {
    const id = oid(req.params.id, 'This meetup');
    const m = await db.meetups.findOne({ _id: id });
    if (!m) throw notFound('This meetup');
    if (await isBlocked(db, req.userId, m.hostId)) throw forbidden('You cannot join this meetup.');
    if (m.attendees.some((a) => a.equals(req.userId))) return reply.status(204).send();

    const res = await db.meetups.updateOne(
      {
        _id: id,
        cancelled: false,
        startsAt: { $gt: clock() },
        attendees: { $ne: req.userId },
        $expr: { $lt: [{ $size: '$attendees' }, '$maxPeople'] },
      },
      { $push: { attendees: req.userId } },
    );
    if (res.modifiedCount === 0) {
      const now = await db.meetups.findOne({ _id: id });
      if (!now || now.cancelled) throw gone('This meetup is no longer on.');
      if (now.startsAt <= clock()) throw gone('This meetup has already started.');
      if (now.attendees.some((a) => a.equals(req.userId))) return reply.status(204).send();
      throw conflict('This meetup is full.', 'full');
    }
    const joiner = await db.users.findOne({ _id: req.userId }, { projection: { name: 1 } });
    push.notify(m.hostId, {
      title: `${joiner?.name || 'Someone'} joined your meetup`,
      body: m.title,
      data: { url: `/meetup/${id.toHexString()}` },
    });
    return reply.status(204).send();
  });

  app.post<{ Params: { id: string } }>('/meetups/:id/leave', async (req, reply) => {
    const id = oid(req.params.id, 'This meetup');
    const m = await db.meetups.findOne({ _id: id });
    if (!m) throw notFound('This meetup');
    if (m.hostId.equals(req.userId)) throw conflict('Hosts cancel the meetup instead of leaving.');
    await db.meetups.updateOne({ _id: id }, { $pull: { attendees: req.userId } });
    return reply.status(204).send();
  });

  /** The host can change details any time before it starts. Everyone going gets a nudge if the time or place moved. */
  app.patch<{ Params: { id: string } }>('/meetups/:id', async (req): Promise<MeetupDetail> => {
    const id = oid(req.params.id, 'This meetup');
    const body = parse(updateBody, req.body);
    const m = await db.meetups.findOne({ _id: id, hostId: req.userId });
    if (!m) throw notFound('This meetup');
    if (m.cancelled) throw gone('This meetup is no longer on.');
    if (m.startsAt <= clock()) throw conflict('This meetup has already started.', 'started');

    const set: Partial<MeetupDoc> = {};
    if (body.title !== undefined) set.title = body.title;
    if (body.placeName !== undefined) set.placeName = body.placeName;
    if (body.location !== undefined) set.location = toPoint(body.location, false);
    if (body.notes !== undefined) set.notes = body.notes || null;
    if (body.beginnerFriendly !== undefined) set.beginnerFriendly = body.beginnerFriendly;
    if (body.womenOnly !== undefined) set.womenOnly = body.womenOnly;
    if (body.startsAt !== undefined) {
      const startsAt = new Date(body.startsAt);
      if (startsAt <= clock()) throw conflict('Pick a time in the future.', 'in_past');
      set.startsAt = startsAt;
    }
    if (body.maxPeople !== undefined) {
      if (body.maxPeople < m.attendees.length)
        throw conflict(`${m.attendees.length} people are already going, so the limit cannot be lower.`, 'too_small');
      set.maxPeople = body.maxPeople;
    }
    if (Object.keys(set).length) await db.meetups.updateOne({ _id: id, hostId: req.userId }, { $set: set });

    const moved = body.startsAt !== undefined || body.placeName !== undefined || body.location !== undefined;
    if (moved) {
      for (const a of m.attendees) {
        if (!a.equals(req.userId))
          push.notify(a, {
            title: 'Meetup updated',
            body: `${body.title ?? m.title}: the time or place changed`,
            data: { url: `/meetup/${id.toHexString()}` },
          });
      }
    }
    return detail(req.userId, id);
  });

  app.post<{ Params: { id: string } }>('/meetups/:id/cancel', async (req, reply) => {
    const id = oid(req.params.id, 'This meetup');
    const m = await db.meetups.findOneAndUpdate({ _id: id, hostId: req.userId }, { $set: { cancelled: true } });
    if (!m) throw notFound('This meetup');
    for (const a of m.attendees) {
      if (!a.equals(req.userId))
        push.notify(a, { title: 'Meetup cancelled', body: m.title, data: { url: `/meetup/${id.toHexString()}` } });
    }
    return reply.status(204).send();
  });

  /** Suggested public places near a point, for hosting. */
  app.get('/venues', async (req): Promise<Venue[]> => {
    const q = parse(venueQuery, req.query);
    const rows = await db.venues
      .aggregate<{ _id: ObjectId; name: string; location: MeetupDoc['location']; distance: number }>([
        {
          $geoNear: {
            near: toPoint({ lat: q.lat, lng: q.lng }, false),
            distanceField: 'distance',
            spherical: true,
            query: { activity: q.activity },
          },
        },
        { $limit: 8 },
      ])
      .toArray();
    return rows.map((v) => ({
      id: v._id.toHexString(),
      name: v.name,
      location: fromPoint(v.location),
      distanceKm: metresToKm(v.distance),
    }));
  });
}
