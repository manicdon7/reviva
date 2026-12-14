import type { ObjectId } from 'mongodb';
import type { Collections } from '../db.js';

/** Everyone the person has blocked or been blocked by. Their content is hidden both ways. */
export async function blockedIds(db: Collections, me: ObjectId): Promise<ObjectId[]> {
  const rows = await db.blocks.find({ $or: [{ blockerId: me }, { blockedId: me }] }).toArray();
  return rows.map((b) => (b.blockerId.equals(me) ? b.blockedId : b.blockerId));
}

export async function isBlocked(db: Collections, a: ObjectId, b: ObjectId): Promise<boolean> {
  const n = await db.blocks.countDocuments(
    {
      $or: [
        { blockerId: a, blockedId: b },
        { blockerId: b, blockedId: a },
      ],
    },
    { limit: 1 },
  );
  return n > 0;
}
