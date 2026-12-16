import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CODE, nextPhone, signIn, startApp, type TestCtx } from './helpers.js';

let t: TestCtx;
beforeAll(async () => {
  t = await startApp();
});
afterAll(async () => {
  await t.stop();
});

describe('auth', () => {
  it('signs in with a phone code and creates an un-onboarded, verified account', async () => {
    const u = await signIn(t.app);
    expect(u.me.onboarded).toBe(false);
    expect(u.me.verified).toBe(true);
    const me = await t.app.inject({ method: 'GET', url: '/v1/me', headers: u.auth });
    expect(me.statusCode).toBe(200);
    expect(me.json().id).toBe(u.id);
  });

  it('accepts local formats and stores E.164', async () => {
    const phone = nextPhone();
    await t.app.inject({ method: 'POST', url: '/v1/auth/otp', payload: { phone: phone.slice(3) } });
    const res = await t.app.inject({
      method: 'POST',
      url: '/v1/auth/verify',
      payload: { phone: phone.slice(3), code: CODE },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().me.phone).toBe(phone);
  });

  it('rejects a wrong code and invalid numbers', async () => {
    const phone = nextPhone();
    await t.app.inject({ method: 'POST', url: '/v1/auth/otp', payload: { phone } });
    const wrong = await t.app.inject({ method: 'POST', url: '/v1/auth/verify', payload: { phone, code: '000000' } });
    expect(wrong.statusCode).toBe(400);
    expect(wrong.json().error.code).toBe('invalid_code');
    const bad = await t.app.inject({ method: 'POST', url: '/v1/auth/otp', payload: { phone: '12345' } });
    expect(bad.statusCode).toBe(400);
  });

  it('requires a token on protected routes', async () => {
    const res = await t.app.inject({ method: 'GET', url: '/v1/me' });
    expect(res.statusCode).toBe(401);
    const forged = await t.app.inject({ method: 'GET', url: '/v1/me', headers: { authorization: 'Bearer nope' } });
    expect(forged.statusCode).toBe(401);
  });

  it('rotates refresh tokens and rejects reuse', async () => {
    const u = await signIn(t.app);
    const first = await t.app.inject({
      method: 'POST',
      url: '/v1/auth/refresh',
      payload: { refreshToken: u.refreshToken },
    });
    expect(first.statusCode).toBe(200);
    const reuse = await t.app.inject({
      method: 'POST',
      url: '/v1/auth/refresh',
      payload: { refreshToken: u.refreshToken },
    });
    expect(reuse.statusCode).toBe(401);
    const next = first.json().refreshToken;
    await t.app.inject({ method: 'POST', url: '/v1/auth/logout', payload: { refreshToken: next } });
    const afterLogout = await t.app.inject({
      method: 'POST',
      url: '/v1/auth/refresh',
      payload: { refreshToken: next },
    });
    expect(afterLogout.statusCode).toBe(401);
  });
});

describe('code abuse limits', () => {
  it('makes people wait before asking for another code, and locks after 5 wrong tries', async () => {
    const phone = nextPhone();
    expect((await t.app.inject({ method: 'POST', url: '/v1/auth/otp', payload: { phone } })).statusCode).toBe(204);
    expect((await t.app.inject({ method: 'POST', url: '/v1/auth/otp', payload: { phone } })).statusCode).toBe(429);
    for (let i = 0; i < 5; i++) {
      await t.app.inject({ method: 'POST', url: '/v1/auth/verify', payload: { phone, code: '000000' } });
    }
    const locked = await t.app.inject({ method: 'POST', url: '/v1/auth/verify', payload: { phone, code: CODE } });
    expect(locked.statusCode).toBe(400);
    expect(locked.json().error.code).toBe('too_many_attempts');
  });
});

describe('CORS', () => {
  it('lets a web page use every method the API has', async () => {
    for (const method of ['PUT', 'PATCH', 'DELETE']) {
      const res = await t.app.inject({
        method: 'OPTIONS',
        url: '/v1/me/interests',
        headers: {
          origin: 'http://localhost:8099',
          'access-control-request-method': method,
          'access-control-request-headers': 'authorization,content-type',
        },
      });
      expect(res.statusCode).toBe(204);
      expect(res.headers['access-control-allow-methods']).toContain(method);
    }
  });
});

describe('profile photo', () => {
  it('sets an uploaded photo as the avatar, and refuses someone else’s file', async () => {
    const { onboard, upload } = await import('./helpers.js');
    const me = await onboard(t.app);
    const other = await onboard(t.app);
    const mediaId = await upload(t.app, me);

    const res = await t.app.inject({
      method: 'PATCH',
      url: '/v1/me',
      headers: me.auth,
      payload: { avatarMediaId: mediaId },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().avatarUrl).toBe(`/v1/media/${mediaId}`);
    // Other people can see it on the profile and in the feed.
    expect((await t.app.inject({ method: 'GET', url: `/v1/media/${mediaId}`, headers: other.auth })).statusCode).toBe(
      200,
    );
    expect(
      (await t.app.inject({ method: 'GET', url: `/v1/users/${me.id}`, headers: other.auth })).json().avatarUrl,
    ).toBe(`/v1/media/${mediaId}`);

    const stolen = await t.app.inject({
      method: 'PATCH',
      url: '/v1/me',
      headers: other.auth,
      payload: { avatarMediaId: mediaId },
    });
    expect(stolen.statusCode).toBe(400);
  });
});
