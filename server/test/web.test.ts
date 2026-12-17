import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startApp, type TestCtx } from './helpers.js';

let t: TestCtx;
beforeAll(async () => {
  t = await startApp();
});
afterAll(async () => {
  await t.stop();
});

describe('public site', () => {
  it('serves the download page with the release details filled in', async () => {
    const res = await t.app.inject({ method: 'GET', url: '/' });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toContain('text/html');
    expect(res.body).toContain('Download for Android');
    expect(res.body).not.toContain('{{'); // every placeholder was replaced
  });

  it('sends the download button to the APK', async () => {
    const res = await t.app.inject({ method: 'GET', url: '/download' });
    expect(res.statusCode).toBe(302);
    expect(res.headers.location).toMatch(/^https:\/\/.+\.apk$/);
  });

  it('serves the privacy policy and its own assets, and nothing outside the assets folder', async () => {
    const privacy = await t.app.inject({ method: 'GET', url: '/privacy' });
    expect(privacy.statusCode).toBe(200);
    expect(privacy.body).toContain('What we collect');
    for (const [file, type] of [
      ['site.css', 'text/css'],
      ['icon.png', 'image/png'],
      ['og.png', 'image/png'],
      ['bricolage-800.ttf', 'font/ttf'],
    ] as const) {
      const res = await t.app.inject({ method: 'GET', url: `/assets/${file}` });
      expect(res.statusCode, file).toBe(200);
      expect(res.headers['content-type']).toContain(type);
    }
    expect((await t.app.inject({ method: 'GET', url: '/assets/..%2Frelease.json' })).statusCode).toBe(404);
    expect((await t.app.inject({ method: 'GET', url: '/assets/missing.png' })).statusCode).toBe(404);
  });

  it('keeps the API and health check working', async () => {
    expect((await t.app.inject({ method: 'GET', url: '/health' })).json()).toEqual({ ok: true });
    expect((await t.app.inject({ method: 'GET', url: '/v1/me' })).statusCode).toBe(401);
  });
});
