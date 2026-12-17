import { ObjectId } from 'mongodb';
import type { FastifyInstance } from 'fastify';
import { Transform, type Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { z } from 'zod';
import type { MediaConfig, MediaUpload } from '../../../shared/api.js';
import { MAX_IMAGE_BYTES, MAX_VIDEO_BYTES, MAX_VIDEO_SECONDS } from '../../../shared/api.js';
import type { Deps } from '../deps.js';
import { HttpError, badRequest, notFound } from '../lib/errors.js';
import { oid, parse } from '../lib/validate.js';
import { looksLikeImage } from './media.js';

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
const VIDEO_TYPES = ['video/mp4', 'video/quicktime'] as const;
const EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
};

/** MP4 and QuickTime files start with a size and then "ftyp". */
const looksLikeVideo = (head: Buffer) => head.length >= 12 && head.toString('ascii', 4, 8) === 'ftyp';

const startBody = z.object({
  kind: z.enum(['image', 'video']),
  contentType: z.enum([...IMAGE_TYPES, ...VIDEO_TYPES]),
  size: z.number().int().min(1),
});

/**
 * Photos and videos go to object storage (Blomp). The phone asks for an upload, sends the file to the
 * address it is given, then says it is done; the API checks the file is really what it claims before
 * it can be used in a post. Reads stream back through GET /media/:id, so access rules always apply.
 */
export async function uploadRoutes(app: FastifyInstance, { db, storage, clock }: Deps) {
  // Video bodies are handed to the route as a stream when the API is the upload target (proxy mode).
  app.addContentTypeParser([...VIDEO_TYPES], (_req, payload, done) => done(null, payload));

  const limit = (kind: 'image' | 'video') => (kind === 'video' ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES);

  /** What this server can do, so the app shows the video button only when it will work. */
  app.get('/media/config', async (): Promise<MediaConfig> => ({
    storage: !!storage,
    video: !!storage,
    maxImageBytes: MAX_IMAGE_BYTES,
    maxVideoBytes: MAX_VIDEO_BYTES,
    maxVideoSeconds: MAX_VIDEO_SECONDS,
  }));

  app.post('/media/uploads', { config: { rateLimit: { max: 40, timeWindow: '10 minutes' } } }, async (req, reply) => {
    if (!storage) throw new HttpError(503, 'storage_unavailable', 'Uploads are not available right now.');
    const body = parse(startBody, req.body);
    const isVideo = (VIDEO_TYPES as readonly string[]).includes(body.contentType);
    if ((body.kind === 'video') !== isVideo) throw badRequest('That file type does not match.', 'unsupported_type');
    if (body.size > limit(body.kind))
      throw new HttpError(
        413,
        'too_large',
        body.kind === 'video'
          ? `That video is too large. Keep it under ${Math.round(MAX_VIDEO_BYTES / 1048576)} MB.`
          : 'That photo is too large. Try a smaller one.',
      );

    const id = new ObjectId();
    const key = `u/${req.userId.toHexString()}/${id.toHexString()}.${EXT[body.contentType]}`;
    await db.mediaItems.insertOne({
      _id: id,
      ownerId: req.userId,
      kind: body.kind,
      contentType: body.contentType,
      key,
      size: body.size,
      status: 'pending',
      createdAt: clock(),
    });
    const direct = storage.mode === 'direct';
    const out: MediaUpload = {
      id: id.toHexString(),
      uploadUrl: direct ? await storage.signedUpload(key) : `/v1/media/${id.toHexString()}/content`,
      method: 'PUT',
      headers: { 'Content-Type': body.contentType },
      direct,
    };
    return reply.status(201).send(out);
  });

  /** Proxy mode: the phone sends the file here and the API streams it on to storage. */
  app.put<{ Params: { id: string } }>('/media/:id/content', async (req, reply) => {
    if (!storage) throw new HttpError(503, 'storage_unavailable', 'Uploads are not available right now.');
    const item = await db.mediaItems.findOne({
      _id: oid(req.params.id, 'This upload'),
      ownerId: req.userId,
      status: 'pending',
    });
    if (!item) throw notFound('This upload');
    const declared = req.headers['content-type']?.split(';')[0]?.trim().toLowerCase();
    if (declared !== item.contentType) throw badRequest('That file type does not match.', 'unsupported_type');
    const max = limit(item.kind);
    const length = Number(req.headers['content-length'] ?? 0);
    if (!length) throw new HttpError(411, 'length_required', 'Send the file size with the upload.');
    if (length > max) throw new HttpError(413, 'too_large', 'That file is too large.');

    const source = req.body as Readable;
    let seen = 0;
    const counter = new Transform({
      transform(chunk: Buffer, _enc, cb) {
        seen += chunk.length;
        if (seen > max) return cb(new HttpError(413, 'too_large', 'That file is too large.'));
        cb(null, chunk);
      },
    });
    source.on('error', (err) => counter.destroy(err));
    source.pipe(counter);
    try {
      await storage.put(item.key, counter, length, item.contentType);
    } catch (err) {
      source.unpipe(counter);
      source.resume(); // drain, so the client gets a response instead of a dropped connection
      await storage.delete(item.key).catch(() => {});
      if (err instanceof HttpError) throw err;
      req.log.error({ err }, 'storage upload failed');
      throw new HttpError(502, 'storage_failed', 'We could not save that file. Try again.');
    }
    return reply.status(204).send();
  });

  /** Checks what arrived is really a photo or video of the size promised, then makes it usable. */
  app.post<{ Params: { id: string } }>('/media/:id/complete', async (req) => {
    if (!storage) throw new HttpError(503, 'storage_unavailable', 'Uploads are not available right now.');
    const id = oid(req.params.id, 'This upload');
    const item = await db.mediaItems.findOne({ _id: id, ownerId: req.userId });
    if (!item) throw notFound('This upload');
    if (item.status === 'ready') return { id: id.toHexString(), kind: item.kind };

    const discard = async () => {
      await storage.delete(item.key).catch(() => {});
      await db.mediaItems.deleteOne({ _id: id });
    };
    const head = await storage.head(item.key).catch(() => null);
    if (!head || head.size === 0) {
      await db.mediaItems.deleteOne({ _id: id });
      throw badRequest('The upload did not arrive. Try again.', 'upload_missing');
    }
    if (head.size > limit(item.kind) || head.size < 64) {
      await discard();
      throw new HttpError(413, 'too_large', 'That file is too large.');
    }
    const first = await storage.get(item.key, 'bytes=0-31');
    const chunks: Buffer[] = [];
    if (first.body) for await (const c of first.body) chunks.push(Buffer.from(c as Buffer));
    const bytes = Buffer.concat(chunks);
    const ok = item.kind === 'video' ? looksLikeVideo(bytes) : looksLikeImage(bytes);
    if (!ok) {
      await discard();
      throw badRequest(
        item.kind === 'video' ? 'That file is not a video.' : 'That file is not a photo.',
        item.kind === 'video' ? 'not_a_video' : 'not_an_image',
      );
    }
    await db.mediaItems.updateOne({ _id: id }, { $set: { status: 'ready', size: head.size, readyAt: clock() } });
    return { id: id.toHexString(), kind: item.kind };
  });
}
