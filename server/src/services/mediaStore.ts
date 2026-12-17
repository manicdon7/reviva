import type { ObjectId } from 'mongodb';
import type { Database } from '../db.js';
import type { MediaStorage } from './storage.js';

/** Deletes a photo or video wherever it lives: object storage (a media item) or GridFS (older photos). */
export async function removeMedia(db: Database, storage: MediaStorage | null, id: ObjectId | null | undefined) {
  if (!id) return;
  const item = await db.mediaItems.findOneAndDelete({ _id: id });
  if (item) await storage?.delete(item.key).catch(() => {});
  else await db.media.delete(id).catch(() => {});
}

/** Uploads that were started but never finished are cleaned up after a day. */
export async function purgeStaleUploads(db: Database, storage: MediaStorage | null, now: Date) {
  const cutoff = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const stale = await db.mediaItems
    .find({ status: 'pending', createdAt: { $lt: cutoff } })
    .limit(200)
    .toArray();
  for (const item of stale) {
    await storage?.delete(item.key).catch(() => {});
    await db.mediaItems.deleteOne({ _id: item._id });
  }
  return stale.length;
}
