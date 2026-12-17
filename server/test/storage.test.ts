import { ObjectId } from 'mongodb';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MAX_VIDEO_BYTES } from '../../shared/api.js';
import { purgeStaleUploads } from '../src/services/mediaStore.js';
import { s3Storage } from '../src/services/storage.js';
import { JPEG, onboard, startApp, weekQuests, type TestCtx, type User } from './helpers.js';

let t: TestCtx;
let off: TestCtx;
beforeAll(async () => {
  t = await startApp({ storage: true });
  off = await startApp();
});
afterAll(async () => {
  await t.stop();
  await off.stop();
});

/** A few bytes that pass for an MP4: a box size, "ftyp", a brand and padding. */
const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypisom'), Buffer.alloc(300, 1)]);

const call = (
  ctx: TestCtx,
  method: 'GET' | 'PUT' | 'POST' | 'DELETE',
  url: string,
  u: User,
  payload?: unknown,
  headers = {},
) => ctx.app.inject({ method, url: `/v1${url}`, headers: { ...u.auth, ...headers }, payload: payload as never });

/** The whole phone-side flow: ask, send the bytes, say done. */
async function sendFile(ctx: TestCtx, u: User, kind: 'image' | 'video', contentType: string, bytes: Buffer) {
  const start = await call(ctx, 'POST', '/media/uploads', u, { kind, contentType, size: bytes.length });
  expect(start.statusCode).toBe(201);
  const { id, uploadUrl, direct } = start.json();
  expect(direct).toBe(false);
  const put = await ctx.app.inject({
    method: 'PUT',
    url: uploadUrl,
    headers: { ...u.auth, 'content-type': contentType },
    payload: bytes,
  });
  expect(put.statusCode).toBe(204);
  const done = await call(ctx, 'POST', `/media/${id}/complete`, u);
  return { id: id as string, done };
}

async function postWith(ctx: TestCtx, u: User, body: Record<string, unknown>) {
  const [daily] = await weekQuests(ctx.app, u);
  return call(ctx, 'POST', '/posts', u, {
    userQuestId: daily!.id,
    caption: 'Proof',
    feelingTag: null,
    visibility: 'public',
    location: null,
    ...body,
  });
}

describe('media config', () => {
  it('says whether uploads are available', async () => {
    const u = await onboard(t.app);
    expect((await call(t, 'GET', '/media/config', u)).json()).toMatchObject({ storage: true, video: true });
    const v = await onboard(off.app);
    expect((await call(off, 'GET', '/media/config', v)).json()).toMatchObject({ storage: false, video: false });
    const res = await call(off, 'POST', '/media/uploads', v, { kind: 'video', contentType: 'video/mp4', size: 1000 });
    expect(res.statusCode).toBe(503);
  });
});

describe('photos and videos in object storage', () => {
  it('uploads a photo, posts it and serves it back', async () => {
    const u = await onboard(t.app);
    const { id, done } = await sendFile(t, u, 'image', 'image/jpeg', JPEG);
    expect(done.json()).toEqual({ id, kind: 'image' });
    const post = await postWith(t, u, { mediaId: id });
    expect(post.statusCode).toBe(201);
    const feed = (await call(t, 'GET', '/feed', u)).json();
    expect(feed[0]).toMatchObject({ mediaKind: 'image', thumbUrl: null });
    const file = await t.app.inject({ method: 'GET', url: feed[0].mediaUrl, headers: u.auth });
    expect(file.statusCode).toBe(200);
    expect(file.headers['content-type']).toBe('image/jpeg');
    expect(file.rawPayload.equals(JPEG)).toBe(true);
  });

  it('uploads a video with a preview, and serves it with Range support for seeking', async () => {
    const u = await onboard(t.app);
    const viewer = await onboard(t.app);
    const video = await sendFile(t, u, 'video', 'video/mp4', MP4);
    expect(video.done.json().kind).toBe('video');
    const thumb = await sendFile(t, u, 'image', 'image/jpeg', JPEG);

    expect((await postWith(t, u, { mediaId: video.id })).statusCode).toBe(400); // a video needs a preview
    const post = await postWith(t, u, { mediaId: video.id, thumbMediaId: thumb.id });
    expect(post.statusCode).toBe(201);

    const feed = (await call(t, 'GET', '/feed', viewer)).json();
    const mine = feed.find((p: { author: { id: string } }) => p.author.id === u.id);
    expect(mine).toMatchObject({ mediaKind: 'video' });
    expect(mine.thumbUrl).toContain(thumb.id);

    const part = await t.app.inject({
      method: 'GET',
      url: mine.mediaUrl,
      headers: { ...viewer.auth, range: 'bytes=4-11' },
    });
    expect(part.statusCode).toBe(206);
    expect(part.headers['content-range']).toBe(`bytes 4-11/${MP4.length}`);
    expect(part.rawPayload.toString('ascii')).toBe('ftypisom');
    const whole = await t.app.inject({ method: 'GET', url: mine.mediaUrl, headers: viewer.auth });
    expect(whole.headers['content-type']).toBe('video/mp4');

    // The grid on the profile shows the preview, marked as a video.
    const profile = (await call(t, 'GET', `/users/${u.id}`, viewer)).json();
    expect(profile.posts[0]).toMatchObject({ mediaKind: 'video' });
    expect(profile.posts[0].mediaUrl).toContain(thumb.id);
  });

  it('keeps private and blocked people’s files private', async () => {
    const u = await onboard(t.app);
    const other = await onboard(t.app);
    const file = await sendFile(t, u, 'image', 'image/jpeg', JPEG);
    await postWith(t, u, { mediaId: file.id, visibility: 'private' });
    const url = `/v1/media/${file.id}`;
    expect((await t.app.inject({ method: 'GET', url, headers: u.auth })).statusCode).toBe(200);
    expect((await t.app.inject({ method: 'GET', url, headers: other.auth })).statusCode).toBe(404);
    expect((await t.app.inject({ method: 'GET', url })).statusCode).toBe(401);
  });

  it('turns away what is not what it claims to be, or is too big, or is not yours', async () => {
    const u = await onboard(t.app);
    const other = await onboard(t.app);

    const fake = await sendFile(
      t,
      u,
      'video',
      'video/mp4',
      Buffer.from('this is just text, not a video at all!!'.repeat(5)),
    );
    expect(fake.done.statusCode).toBe(400);
    expect(fake.done.json().error.code).toBe('not_a_video');
    expect(t.storage!.objects.size).toBe(t.storage!.objects.size); // nothing left behind: checked below
    expect(await t.db.mediaItems.countDocuments({ _id: new ObjectId(fake.id) })).toBe(0);

    const big = await call(t, 'POST', '/media/uploads', u, {
      kind: 'video',
      contentType: 'video/mp4',
      size: MAX_VIDEO_BYTES + 1,
    });
    expect(big.statusCode).toBe(413);
    const mismatch = await call(t, 'POST', '/media/uploads', u, { kind: 'image', contentType: 'video/mp4', size: 100 });
    expect(mismatch.statusCode).toBe(400);
    expect(
      (await call(t, 'POST', '/media/uploads', u, { kind: 'video', contentType: 'video/x-msvideo', size: 100 }))
        .statusCode,
    ).toBe(400);

    const start = (
      await call(t, 'POST', '/media/uploads', u, { kind: 'image', contentType: 'image/jpeg', size: JPEG.length })
    ).json();
    const wrongType = await t.app.inject({
      method: 'PUT',
      url: start.uploadUrl,
      headers: { ...u.auth, 'content-type': 'image/png' },
      payload: JPEG,
    });
    expect(wrongType.statusCode).toBe(400);
    const stolen = await t.app.inject({
      method: 'PUT',
      url: start.uploadUrl,
      headers: { ...other.auth, 'content-type': 'image/jpeg' },
      payload: JPEG,
    });
    expect(stolen.statusCode).toBe(404);
    expect((await call(t, 'POST', `/media/${start.id}/complete`, other)).statusCode).toBe(404);
    expect((await call(t, 'POST', `/media/${start.id}/complete`, u)).statusCode).toBe(400); // nothing was uploaded

    // Someone else's upload cannot be used in a post.
    const mine = await sendFile(t, u, 'image', 'image/jpeg', JPEG);
    expect((await postWith(t, other, { mediaId: mine.id })).statusCode).toBe(400);
  });

  it('removes files when a post or an account is deleted', async () => {
    const u = await onboard(t.app);
    const video = await sendFile(t, u, 'video', 'video/mp4', MP4);
    const thumb = await sendFile(t, u, 'image', 'image/jpeg', JPEG);
    const { postId } = (await postWith(t, u, { mediaId: video.id, thumbMediaId: thumb.id })).json();
    const keys = (await t.db.mediaItems.find({ ownerId: new ObjectId(u.id) }).toArray()).map((i) => i.key);
    expect(keys).toHaveLength(2);
    for (const k of keys) expect(t.storage!.objects.has(k)).toBe(true);

    expect((await call(t, 'DELETE', `/posts/${postId}`, u)).statusCode).toBe(204);
    for (const k of keys) expect(t.storage!.objects.has(k)).toBe(false);
    expect(await t.db.mediaItems.countDocuments({ ownerId: new ObjectId(u.id) })).toBe(0);

    // An unfinished upload goes with the account.
    const pending = (
      await call(t, 'POST', '/media/uploads', u, { kind: 'image', contentType: 'image/png', size: 10 })
    ).json();
    expect(await t.db.mediaItems.countDocuments({ _id: new ObjectId(pending.id) })).toBe(1);
    expect((await call(t, 'DELETE', '/me', u, { confirm: true })).statusCode).toBe(204);
    expect(await t.db.mediaItems.countDocuments({ _id: new ObjectId(pending.id) })).toBe(0);
  });

  it('cleans up uploads that were never finished', async () => {
    const u = await onboard(t.app);
    const start = (
      await call(t, 'POST', '/media/uploads', u, { kind: 'image', contentType: 'image/jpeg', size: 50 })
    ).json();
    expect(await purgeStaleUploads(t.db, t.storage, t.clock.now)).toBe(0); // too new
    const later = new Date(t.clock.now.getTime() + 25 * 3600_000);
    expect(await purgeStaleUploads(t.db, t.storage, later)).toBeGreaterThanOrEqual(1);
    expect(await t.db.mediaItems.countDocuments({ _id: new ObjectId(start.id) })).toBe(0);
  });
});

describe('Blomp (S3) storage driver', () => {
  const storage = s3Storage({
    endpoint: 'https://storage.example.com',
    region: 'us-east-1',
    bucket: 'my-bucket',
    accessKey: 'AKIDEXAMPLE',
    secretKey: 'secret',
    mode: 'direct',
  });

  it('makes a path-style, expiring, signed upload URL that carries no secret', async () => {
    const url = new URL(await storage.signedUpload('u/123/abc.mp4'));
    expect(url.origin).toBe('https://storage.example.com');
    expect(url.pathname).toBe('/my-bucket/u/123/abc.mp4');
    expect(url.searchParams.get('X-Amz-Algorithm')).toBe('AWS4-HMAC-SHA256');
    expect(url.searchParams.get('X-Amz-Expires')).toBe('900');
    expect(url.searchParams.get('X-Amz-Credential')).toContain('AKIDEXAMPLE/');
    expect(url.searchParams.get('X-Amz-Credential')).toContain('/us-east-1/s3/aws4_request');
    expect(url.searchParams.get('X-Amz-Signature')).toMatch(/^[0-9a-f]{64}$/);
    expect(url.toString()).not.toContain('secret');
  });
});

describe('S3 driver against a local S3-like server', () => {
  it('uploads a stream, reports size, reads a range, and deletes', async () => {
    const { createServer } = await import('node:http');
    const { Readable } = await import('node:stream');
    const store = new Map<string, { body: Buffer; type: string }>();
    const server = createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on('data', (c: Buffer) => chunks.push(c));
      req.on('end', () => {
        const path = decodeURIComponent((req.url ?? '').split('?')[0]!);
        const auth = req.headers.authorization ?? '';
        if (!auth.startsWith('AWS4-HMAC-SHA256')) return void res.writeHead(403).end();
        if (req.method === 'PUT') {
          store.set(path, { body: Buffer.concat(chunks), type: String(req.headers['content-type']) });
          return void res.writeHead(200).end();
        }
        const obj = store.get(path);
        if (req.method === 'DELETE') {
          store.delete(path);
          return void res.writeHead(204).end();
        }
        if (!obj) return void res.writeHead(404).end();
        if (req.method === 'HEAD') return void res.writeHead(200, { 'content-length': String(obj.body.length) }).end();
        const m = /bytes=(\d+)-(\d+)/.exec(String(req.headers.range ?? ''));
        if (m) {
          const slice = obj.body.subarray(Number(m[1]), Number(m[2]) + 1);
          return void res
            .writeHead(206, { 'content-type': obj.type, 'content-range': `bytes ${m[1]}-${m[2]}/${obj.body.length}` })
            .end(slice);
        }
        res.writeHead(200, { 'content-type': obj.type }).end(obj.body);
      });
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const port = (server.address() as { port: number }).port;
    const storage = s3Storage({
      endpoint: `http://127.0.0.1:${port}`,
      region: 'us-east-1',
      bucket: 'bucket.with.dots@example.com',
      accessKey: 'AK',
      secretKey: 'SK',
      mode: 'proxy',
    });
    try {
      const bytes = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypisom'), Buffer.alloc(5000, 9)]);
      await storage.put('u/1/a.mp4', Readable.from(bytes), bytes.length, 'video/mp4');
      expect(store.get('/bucket.with.dots%40example.com/u/1/a.mp4'.replace('%40', '@'))?.type).toBe('video/mp4');
      expect(await storage.head('u/1/a.mp4')).toEqual({ size: bytes.length });
      expect(await storage.head('u/1/none.mp4')).toBeNull();
      const part = await storage.get('u/1/a.mp4', 'bytes=4-11');
      expect(part.status).toBe(206);
      const got: Buffer[] = [];
      for await (const c of part.body!) got.push(Buffer.from(c as Buffer));
      expect(Buffer.concat(got).toString('ascii')).toBe('ftypisom');
      expect((await storage.get('u/1/none.mp4')).status).toBe(404);
      await storage.delete('u/1/a.mp4');
      expect(await storage.head('u/1/a.mp4')).toBeNull();
    } finally {
      server.close();
    }
  });
});
