import { ObjectId } from 'mongodb';
import type { FastifyInstance } from 'fastify';
import { pipeline } from 'node:stream/promises';
import type { Deps } from '../deps.js';
import { HttpError, badRequest, notFound } from '../lib/errors.js';
import { oid } from '../lib/validate.js';
import { blockedIds } from '../services/safety.js';

export const MAX_UPLOAD_BYTES = 6 * 1024 * 1024;
const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp']);

/** Photos live in MongoDB GridFS. The app compresses them to about 1080 px before upload. */
export async function mediaRoutes(app: FastifyInstance, { db }: Deps) {
  app.post('/media', { config: { rateLimit: { max: 30, timeWindow: '10 minutes' } } }, async (req, reply) => {
    const file = await req.file();
    if (!file) throw badRequest('Attach a photo.');
    if (!ALLOWED.has(file.mimetype)) throw badRequest('Use a JPEG, PNG or WebP photo.', 'unsupported_type');

    const id = new ObjectId();
    const upload = db.media.openUploadStreamWithId(id, `${id.toHexString()}`, {
      metadata: { ownerId: req.userId, contentType: file.mimetype },
    });
    await pipeline(file.file, upload);
    if (file.file.truncated) {
      await db.media.delete(id).catch(() => {});
      throw new HttpError(413, 'too_large', 'That photo is too large. Try a smaller one.');
    }
    return reply.status(201).send({ id: id.toHexString() });
  });

  /** Signed-in people only. Photos of private posts and of blocked people are hidden. */
  app.get<{ Params: { id: string } }>('/media/:id', async (req, reply) => {
    const id = oid(req.params.id, 'This photo');
    const file = await db.media.find({ _id: id }).next();
    if (!file) throw notFound('This photo');

    const owner = file.metadata?.ownerId as ObjectId | undefined;
    if (owner && !owner.equals(req.userId)) {
      const blocked = await blockedIds(db, req.userId);
      if (blocked.some((b) => b.equals(owner))) throw notFound('This photo');
      const isPrivate = await db.posts.countDocuments({ mediaId: id, visibility: 'private' }, { limit: 1 });
      if (isPrivate) throw notFound('This photo');
    }

    return reply
      .header('Content-Type', String(file.metadata?.contentType ?? 'image/jpeg'))
      .header('Content-Length', file.length)
      .header('Cache-Control', 'private, max-age=86400, immutable')
      .send(db.media.openDownloadStream(id));
  });
}
