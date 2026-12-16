import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { JPEG, multipart, onboard, startApp, type TestCtx } from './helpers.js';

let t: TestCtx;
beforeAll(async () => {
  t = await startApp();
});
afterAll(async () => {
  await t.stop();
});

/** A JPEG header followed by filler, so the size is realistic for a phone photo. */
const photo = (bytes: number) => Buffer.concat([JPEG, randomBytes(bytes)]);

describe('photo uploads at real sizes', () => {
  for (const kb of [50, 300, 900, 3000, 5500]) {
    it(`accepts a ${kb} KB photo`, async () => {
      const u = await onboard(t.app);
      const m = multipart(photo(kb * 1024));
      const res = await t.app.inject({
        method: 'POST',
        url: '/v1/media',
        headers: { ...u.auth, ...m.headers },
        payload: m.payload,
      });
      expect(res.statusCode, res.body).toBe(201);
    });
  }

  it('refuses a photo over the limit with a readable message', async () => {
    const u = await onboard(t.app);
    const m = multipart(photo(7 * 1024 * 1024));
    const res = await t.app.inject({
      method: 'POST',
      url: '/v1/media',
      headers: { ...u.auth, ...m.headers },
      payload: m.payload,
    });
    expect(res.statusCode).toBe(413);
    expect(res.json().error.message).toMatch(/too large/i);
  });
});

describe('raw photo uploads (what the app sends)', () => {
  const post = async (u: Awaited<ReturnType<typeof onboard>>, body: Buffer, type = 'image/jpeg') =>
    t.app.inject({ method: 'POST', url: '/v1/media', headers: { ...u.auth, 'content-type': type }, payload: body });

  it('accepts the photo as the request body, at real sizes', async () => {
    const u = await onboard(t.app);
    for (const kb of [20, 400, 3000]) {
      const res = await post(u, photo(kb * 1024));
      expect(res.statusCode, res.body).toBe(201);
      const got = await t.app.inject({ method: 'GET', url: `/v1/media/${res.json().id}`, headers: u.auth });
      expect(got.statusCode).toBe(200);
      expect(got.rawPayload.length).toBe(JPEG.length + kb * 1024);
      expect(got.headers['content-type']).toBe('image/jpeg');
    }
  });

  it('refuses oversized bodies and leaves no file behind', async () => {
    const u = await onboard(t.app);
    const before = await t.db.db.collection('media.files').countDocuments();
    const res = await post(u, photo(7 * 1024 * 1024));
    expect(res.statusCode).toBe(413);
    expect(await t.db.db.collection('media.files').countDocuments()).toBe(before);
  });

  it('refuses files that are not really images', async () => {
    const u = await onboard(t.app);
    const res = await post(u, Buffer.from('<?php echo "hi"; ?> definitely not a photo'));
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('not_an_image');
    expect((await post(u, Buffer.from('plain text'), 'text/plain')).statusCode).toBe(400);
  });

  it('needs a signed-in person', async () => {
    const res = await t.app.inject({
      method: 'POST',
      url: '/v1/media',
      headers: { 'content-type': 'image/jpeg' },
      payload: JPEG,
    });
    expect(res.statusCode).toBe(401);
  });
});
