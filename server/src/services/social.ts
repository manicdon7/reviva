import type { ObjectId } from 'mongodb';
import type { PersonCard } from '../../../shared/api.js';
import type { Collections, UserDoc } from '../db.js';
import { avatarUrl } from '../lib/mappers.js';

/** The people this person follows. */
export async function followingIds(db: Collections, me: ObjectId, limit = 5000): Promise<ObjectId[]> {
  const rows = await db.follows
    .find({ followerId: me }, { projection: { followeeId: 1 } })
    .limit(limit)
    .toArray();
  return rows.map((r) => r.followeeId);
}

/** The friend circle: people who follow each other. */
export async function friendIds(db: Collections, me: ObjectId, limit = 1000): Promise<ObjectId[]> {
  const following = await followingIds(db, me);
  if (following.length === 0) return [];
  const back = await db.follows
    .find({ followerId: { $in: following }, followeeId: me }, { projection: { followerId: 1 } })
    .limit(limit)
    .toArray();
  return back.map((r) => r.followerId);
}

export async function isFriend(db: Collections, a: ObjectId, b: ObjectId): Promise<boolean> {
  const n = await db.follows.countDocuments({
    $or: [
      { followerId: a, followeeId: b },
      { followerId: b, followeeId: a },
    ],
  });
  return n === 2;
}

/** For each of `ids`: does `me` follow them, and do they follow `me`? */
export async function relations(db: Collections, me: ObjectId, ids: ObjectId[]) {
  const [out, inn] = await Promise.all([
    db.follows.find({ followerId: me, followeeId: { $in: ids } }, { projection: { followeeId: 1 } }).toArray(),
    db.follows.find({ followeeId: me, followerId: { $in: ids } }, { projection: { followerId: 1 } }).toArray(),
  ]);
  const following = new Set(out.map((r) => r.followeeId.toHexString()));
  const followsYou = new Set(inn.map((r) => r.followerId.toHexString()));
  return (id: ObjectId) => ({
    following: following.has(id.toHexString()),
    followsYou: followsYou.has(id.toHexString()),
  });
}

type CardUser = Pick<UserDoc, '_id' | 'name' | 'username' | 'avatarMediaId' | 'city'>;

/** People as cards with the viewer's follow state, in the order given. */
export async function personCards(
  db: Collections,
  me: ObjectId,
  users: CardUser[],
  reasons?: Map<string, string>,
): Promise<PersonCard[]> {
  const rel = await relations(
    db,
    me,
    users.map((u) => u._id),
  );
  return users.map((u) => ({
    id: u._id.toHexString(),
    name: u.name,
    username: u.username ?? null,
    avatarUrl: avatarUrl(u),
    city: u.city,
    ...rel(u._id),
    ...(reasons?.has(u._id.toHexString()) ? { reason: reasons.get(u._id.toHexString()) } : {}),
  }));
}
