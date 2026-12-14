import { ObjectId } from 'mongodb';
import type { Collections } from '../db.js';
import { QUESTS, VENUES } from './data.js';

/** Idempotent: upserts by title (quests) and by city + name (venues). Edits to the text are applied. */
export async function seed(db: Collections) {
  const now = new Date();
  const quests = await db.quests.bulkWrite(
    QUESTS.map(([title, activity, type, difficulty, targetCount, xp, description]) => ({
      updateOne: {
        filter: { title, authorId: null },
        update: {
          $set: { activity, type, difficulty, targetCount, xp, description },
          $setOnInsert: { _id: new ObjectId(), title, authorId: null, createdAt: now },
        },
        upsert: true,
      },
    })),
  );
  const venues = await db.venues.bulkWrite(
    VENUES.map(([name, activity, lat, lng]) => ({
      updateOne: {
        filter: { city: 'Chennai', name },
        update: {
          $set: { activity, location: { type: 'Point' as const, coordinates: [lng, lat] as [number, number] } },
          $setOnInsert: { _id: new ObjectId() },
        },
        upsert: true,
      },
    })),
  );
  return {
    quests: { added: quests.upsertedCount, updated: quests.modifiedCount },
    venues: { added: venues.upsertedCount, updated: venues.modifiedCount },
  };
}
