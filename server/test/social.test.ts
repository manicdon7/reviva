import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { onboard, startApp, upload, weekQuests, type TestCtx, type User } from './helpers.js';

let t: TestCtx;
beforeAll(async () => {
  t = await startApp();
});
afterAll(async () => {
  await t.stop();
});

async function publish(
  u: User,
  opts: { visibility?: 'public' | 'private'; location?: { lat: number; lng: number } | null } = {},
) {
  const [daily] = await weekQuests(t.app, u);
  const mediaId = await upload(t.app, u);
  const res = await t.app.inject({
    method: 'POST',
    url: '/v1/posts',
    headers: u.auth,
    payload: {
      userQuestId: daily!.id,
      mediaId,
      caption: 'Proof',
      feelingTag: 'Felt great',
      visibility: opts.visibility ?? 'public',
      location: opts.location ?? null,
    },
  });
  return { postId: res.json().postId as string, mediaId };
}

const feed = async (u: User, qs = '') =>
  (await t.app.inject({ method: 'GET', url: `/v1/feed${qs}`, headers: u.auth })).json() as {
    id: string;
    distanceKm: number | null;
  }[];

describe('feed and reactions', () => {
  it('shows public posts, hides private ones from others, and counts reactions once', async () => {
    const a = await onboard(t.app);
    const b = await onboard(t.app);
    const pub = await publish(a);
    const priv = await publish(a, { visibility: 'private' });

    const seen = (await feed(b)).map((p) => p.id);
    expect(seen).toContain(pub.postId);
    expect(seen).not.toContain(priv.postId);
    expect((await feed(a)).map((p) => p.id)).toContain(priv.postId);

    const url = `/v1/posts/${pub.postId}/reactions/respect`;
    await t.app.inject({ method: 'PUT', url, headers: b.auth });
    await t.app.inject({ method: 'PUT', url, headers: b.auth }); // idempotent
    let p = (await t.app.inject({ method: 'GET', url: `/v1/posts/${pub.postId}`, headers: b.auth })).json();
    expect(p.reactions.respect).toBe(1);
    expect(p.myReactions).toEqual(['respect']);
    await t.app.inject({ method: 'DELETE', url, headers: b.auth });
    await t.app.inject({ method: 'DELETE', url, headers: b.auth });
    p = (await t.app.inject({ method: 'GET', url: `/v1/posts/${pub.postId}`, headers: b.auth })).json();
    expect(p.reactions.respect).toBe(0);
  });

  it('keeps photos of private posts private', async () => {
    const a = await onboard(t.app);
    const b = await onboard(t.app);
    const priv = await publish(a, { visibility: 'private' });
    expect((await t.app.inject({ method: 'GET', url: `/v1/media/${priv.mediaId}`, headers: a.auth })).statusCode).toBe(
      200,
    );
    expect((await t.app.inject({ method: 'GET', url: `/v1/media/${priv.mediaId}`, headers: b.auth })).statusCode).toBe(
      404,
    );
    expect((await t.app.inject({ method: 'GET', url: `/v1/media/${priv.mediaId}` })).statusCode).toBe(401);
  });

  it('rejects files that are not images', async () => {
    const a = await onboard(t.app);
    const boundary = '----x';
    const res = await t.app.inject({
      method: 'POST',
      url: '/v1/media',
      headers: { ...a.auth, 'content-type': `multipart/form-data; boundary=${boundary}` },
      payload: `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="a.txt"\r\nContent-Type: text/plain\r\n\r\nhello\r\n--${boundary}--\r\n`,
    });
    expect(res.statusCode).toBe(400);
  });

  it('Nearby returns posts within 15 km with a distance, and never exact coordinates', async () => {
    const viewer = await onboard(t.app);
    await t.app.inject({
      method: 'PUT',
      url: '/v1/me/location',
      headers: viewer.auth,
      payload: { lat: 13.0827, lng: 80.2707 },
    });
    const near = await publish(await onboard(t.app), { location: { lat: 13.05, lng: 80.28 } }); // about 4 km
    const far = await publish(await onboard(t.app), { location: { lat: 12.97, lng: 77.59 } }); // Bengaluru

    const rows = await feed(viewer, '?nearby=true');
    const ids = rows.map((r) => r.id);
    expect(ids).toContain(near.postId);
    expect(ids).not.toContain(far.postId);
    const row = rows.find((r) => r.id === near.postId)!;
    expect(row.distanceKm).toBeGreaterThan(0);
    expect(row.distanceKm).toBeLessThan(15);
    expect(JSON.stringify(row)).not.toMatch(/coordinates|"lat"|"lng"/);
  });
});

describe('blocking', () => {
  it('hides content both ways and stops chat', async () => {
    const a = await onboard(t.app);
    const b = await onboard(t.app);
    const { postId } = await publish(a);
    const conv = await t.app.inject({
      method: 'POST',
      url: '/v1/conversations',
      headers: b.auth,
      payload: { userId: a.id },
    });
    expect(conv.statusCode).toBe(200);

    await t.app.inject({ method: 'PUT', url: `/v1/blocks/${b.id}`, headers: a.auth });

    expect((await feed(b)).map((p) => p.id)).not.toContain(postId);
    expect((await t.app.inject({ method: 'GET', url: `/v1/users/${a.id}`, headers: b.auth })).statusCode).toBe(404);
    expect((await t.app.inject({ method: 'GET', url: `/v1/users/${b.id}`, headers: a.auth })).statusCode).toBe(404);
    const send = await t.app.inject({
      method: 'POST',
      url: `/v1/conversations/${conv.json().id}/messages`,
      headers: b.auth,
      payload: { body: 'hi' },
    });
    expect(send.statusCode).toBe(403);
    expect(
      (await t.app.inject({ method: 'POST', url: '/v1/conversations', headers: b.auth, payload: { userId: a.id } }))
        .statusCode,
    ).toBe(403);

    const list = (await t.app.inject({ method: 'GET', url: '/v1/blocks', headers: a.auth })).json();
    expect(list).toEqual([{ id: b.id, name: 'Test Person' }]);
  });
});

describe('chat', () => {
  it('reuses one conversation per pair and tracks unread', async () => {
    const a = await onboard(t.app);
    const b = await onboard(t.app);
    const c1 = (
      await t.app.inject({ method: 'POST', url: '/v1/conversations', headers: a.auth, payload: { userId: b.id } })
    ).json().id;
    const c2 = (
      await t.app.inject({ method: 'POST', url: '/v1/conversations', headers: b.auth, payload: { userId: a.id } })
    ).json().id;
    expect(c2).toBe(c1);

    await t.app.inject({
      method: 'POST',
      url: `/v1/conversations/${c1}/messages`,
      headers: a.auth,
      payload: { body: 'Badminton Saturday?' },
    });
    let list = (await t.app.inject({ method: 'GET', url: '/v1/conversations', headers: b.auth })).json();
    expect(list[0]).toMatchObject({ id: c1, unread: true, lastMessage: 'Badminton Saturday?' });
    expect(t.pushes.some((p) => p.userId === b.id)).toBe(true); // b is offline

    await t.app.inject({ method: 'POST', url: `/v1/conversations/${c1}/read`, headers: b.auth });
    list = (await t.app.inject({ method: 'GET', url: '/v1/conversations', headers: b.auth })).json();
    expect(list[0].unread).toBe(false);

    const outsider = await onboard(t.app);
    expect(
      (await t.app.inject({ method: 'GET', url: `/v1/conversations/${c1}/messages`, headers: outsider.auth }))
        .statusCode,
    ).toBe(404);
  });
});
