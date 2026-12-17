import { ObjectId } from 'mongodb';
import type { FastifyInstance } from 'fastify';
import { Transform, type Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { MAX_IMAGE_BYTES } from '../../../shared/api.js';
import type { Deps } from '../deps.js';
import { HttpError, badRequest, notFound } from '../lib/errors.js';
import { oid } from '../lib/validate.js';
import { blockedIds } from '../services/safety.js';

export const MAX_UPLOAD_BYTES = MAX_IMAGE_BYTES;
const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp']);

/** Checks the first bytes, so a renamed text file or script is never stored as a "photo". */
export function looksLikeImage(head: Buffer): boolean {
  if (head.length < 4) return false;
  const jpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
  const png = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
  const webp = head.length >= 12 && head.toString('ascii', 0, 4) === 'RIFF' && head.toString('ascii', 8, 12) === 'WEBP';
  return jpeg || png || webp;
}

/** Passes bytes through while enforcing the size limit and the file signature. */
function guard(limit: number) {
  let seen = 0;
  let checked = false;
  return new Transform({
    transform(chunk: Buffer, _enc, cb) {
      seen += chunk.length;
      if (seen > limit) return cb(new HttpError(413, 'too_large', 'That photo is too large. Try a smaller one.'));
      if (!checked) {
        if (!looksLikeImage(chunk)) return cb(badRequest('That file is not a photo.', 'not_an_image'));
        checked = true;
      }
      cb(null, chunk);
    },
  });
}

/**
 * Streams the request into GridFS through the guard. If the guard rejects the file, the rest of the
 * request is read and thrown away instead of being destroyed, so the client gets a proper error
 * response rather than a dropped connection.
 */
async function storeStream(source: Readable, upload: NodeJS.WritableStream) {
  const checked = guard(MAX_UPLOAD_BYTES);
  source.on('error', (err) => checked.destroy(err));
  source.pipe(checked);
  try {
    await pipeline(checked, upload);
  } catch (err) {
    source.unpipe(checked);
    source.resume(); // drain
    throw err;
  }
}

/**
 * Photos live in MongoDB GridFS. The app compresses them to about 1080 px, then sends the bytes as the
 * request body (Content-Type: image/jpeg). That works the same on every phone, unlike multipart form
 * data from React Native, which is flaky on Android. Multipart is still accepted for other clients.
 */
export async function mediaRoutes(app: FastifyInstance, { db, storage }: Deps) {
  // Raw image bodies are handed to the route as a stream; the route enforces the size limit itself.
  app.addContentTypeParser([...ALLOWED], (_req, payload, done) => done(null, payload));

  app.post('/media', { config: { rateLimit: { max: 30, timeWindow: '10 minutes' } } }, async (req, reply) => {
    const declared = req.headers['content-type']?.split(';')[0]?.trim().toLowerCase() ?? '';
    let source: Readable;
    let mimetype: string;
    if (ALLOWED.has(declared)) {
      const length = Number(req.headers['content-length'] ?? 0);
      if (length > MAX_UPLOAD_BYTES)
        throw new HttpError(413, 'too_large', 'That photo is too large. Try a smaller one.');
      source = req.body as Readable;
      mimetype = declared;
    } else {
      if (!req.isMultipart()) throw badRequest('Send the photo as a JPEG, PNG or WebP image.', 'unsupported_type');
      const file = await req.file();
      if (!file) throw badRequest('Attach a photo.');
      if (!ALLOWED.has(file.mimetype)) throw badRequest('Use a JPEG, PNG or WebP photo.', 'unsupported_type');
      source = file.file;
      mimetype = file.mimetype;
    }

    const id = new ObjectId();
    const upload = db.media.openUploadStreamWithId(id, `${id.toHexString()}`, {
      metadata: { ownerId: req.userId, contentType: mimetype },
    });
    try {
      await storeStream(source, upload);
      if ((source as Readable & { truncated?: boolean }).truncated) {
        throw new HttpError(413, 'too_large', 'That photo is too large. Try a smaller one.');
      }
    } catch (err) {
      await db.media.delete(id).catch(() => {}); // never leave half a photo behind
      throw err;
    }
    return reply.status(201).send({ id: id.toHexString() });
  });

  /** Signed-in people only. Photos of private posts and of blocked people are hidden. */
  app.get<{ Params: { id: string } }>('/media/:id', async (req, reply) => {
    const id = oid(req.params.id, 'This photo');
    const file = await db.media.find({ _id: id }).next();
    const item = file ? null : await db.mediaItems.findOne({ _id: id, status: 'ready' });
    if (!file && !item) throw notFound('This photo');

    const owner = (file?.metadata?.ownerId ?? item?.ownerId) as ObjectId | undefined;
    if (owner && !owner.equals(req.userId)) {
      const blocked = await blockedIds(db, req.userId);
      if (blocked.some((b) => b.equals(owner))) throw notFound('This photo');
      const isPrivate = await db.posts.countDocuments(
        { $or: [{ mediaId: id }, { thumbId: id }], visibility: 'private' },
        { limit: 1 },
      );
      if (isPrivate) throw notFound('This photo');
    }

    if (item) {
      // Stored in object storage: stream it back, passing Range through so videos can seek.
      if (!storage) throw notFound('This photo');
      const range = typeof req.headers.range === 'string' ? req.headers.range : undefined;
      const obj = await storage.get(item.key, range);
      if (obj.status === 404) throw notFound('This file');
      if (!obj.body) throw new HttpError(502, 'storage_failed', 'We could not load that file. Try again.');
      reply.status(obj.status).header('Cache-Control', 'private, max-age=86400').header('Accept-Ranges', 'bytes');
      reply.header('Content-Type', obj.headers['content-type'] ?? item.contentType);
      if (obj.headers['content-length']) reply.header('Content-Length', obj.headers['content-length']);
      if (obj.headers['content-range']) reply.header('Content-Range', obj.headers['content-range']);
      return reply.send(obj.body);
    }
    if (!file) throw notFound('This photo');

    return reply
      .header('Content-Type', String(file.metadata?.contentType ?? 'image/jpeg'))
      .header('Content-Length', file.length)
      .header('Cache-Control', 'private, max-age=86400, immutable')
      .send(db.media.openDownloadStream(id));
  });
}
