import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ObjectId } from 'mongodb';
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

  it('verifies the Android app for shared links', async () => {
    const res = await t.app.inject({ method: 'GET', url: '/.well-known/assetlinks.json' });
    expect(res.statusCode).toBe(200);
    const [entry] = res.json();
    expect(entry.target.package_name).toBe('app.reviva.mobile');
    expect(entry.target.sha256_cert_fingerprints[0]).toMatch(/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/);
  });

  it('shows a shared meetup with its title and time but not its place, and opens the app', async () => {
    const id = new ObjectId();
    await t.db.meetups.insertOne({
      _id: id,
      hostId: new ObjectId(),
      activity: 'running',
      title: 'Sunrise 5K',
      placeName: 'Marina Beach lighthouse',
      location: { type: 'Point', coordinates: [80.28, 13.04] },
      startsAt: new Date('2027-01-10T00:30:00Z'),
      maxPeople: 8,
      attendees: [],
      notes: null,
      beginnerFriendly: true,
      womenOnly: false,
      cancelled: false,
      createdAt: new Date(),
    });
    const res = await t.app.inject({ method: 'GET', url: `/m/${id.toHexString()}` });
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain('Sunrise 5K');
    expect(res.body).toContain('10 Jan');
    expect(res.body).not.toContain('Marina');
    expect(res.body).toContain(`intent://meetup/${id.toHexString()}#Intent;scheme=reviva;package=app.reviva.mobile`);
  });

  it('shows a plain page for shared posts and passports, and rejects bad ids', async () => {
    const id = new ObjectId().toHexString();
    const post = await t.app.inject({ method: 'GET', url: `/p/${id}` });
    expect(post.statusCode).toBe(200);
    expect(post.body).toContain(`intent://post/${id}`);
    expect((await t.app.inject({ method: 'GET', url: `/u/${id}` })).body).toContain(`intent://user/${id}`);
    expect((await t.app.inject({ method: 'GET', url: '/m/not-an-id' })).statusCode).toBe(404);
  });
});
