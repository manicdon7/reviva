import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { appPath, parseLink, webPath, type LinkTarget } from '../../shared/links.js';
import { onboard, startApp, upload, weekQuests, type TestCtx, type User } from './helpers.js';

let t: TestCtx;
beforeAll(async () => {
  t = await startApp();
});
afterAll(async () => {
  await t.stop();
});

const call = (method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, u: User, payload?: object) =>
  t.app.inject({ method, url: `/v1${url}`, headers: u.auth, payload });
const ID = 'a'.repeat(24);

describe('link formats', () => {
  it('round-trips every kind through the web form and the app form', () => {
    const targets: LinkTarget[] = [
      { kind: 'meetup', id: ID },
      { kind: 'post', id: ID },
      { kind: 'user', id: ID },
      { kind: 'bucket', id: ID },
      { kind: 'username', username: 'priya.runs' },
      { kind: 'tag', tag: 'marina_beach' },
      { kind: 'group', code: 'AbC123xyZ9' },
    ];
    for (const target of targets) {
      expect(parseLink(`https://reviva.example${webPath(target)}`), webPath(target)).toEqual(target);
      expect(parseLink(webPath(target))).toEqual(target);
      expect(parseLink(appPath(target)), appPath(target)).toEqual(target);
      expect(parseLink(`reviva:/${appPath(target)}`.replace('reviva:/', 'reviva:/'))).toEqual(target);
    }
  });

  it('understands reviva:// links, dev-build links, and tags in other scripts', () => {
    expect(parseLink(`reviva://meetup/${ID}`)).toEqual({ kind: 'meetup', id: ID });
    expect(parseLink(`reviva://user/@Priya`)).toEqual({ kind: 'username', username: 'priya' });
    expect(parseLink(`exp://192.168.1.4:8081/--/p/${ID}`)).toEqual({ kind: 'post', id: ID });
    expect(parseLink(`https://x.test/t/${encodeURIComponent('நடனம்')}`)).toEqual({ kind: 'tag', tag: 'நடனம்' });
    expect(parseLink('https://x.test/@Priya.Runs?utm=1#top')).toEqual({ kind: 'username', username: 'priya.runs' });
  });

  it('turns away anything that is not ours', () => {
    for (const bad of [
      '',
      'https://x.test/',
      '/m/not-an-id',
      `/z/${ID}`,
      '/t/x',
      '/g/short',
      '/@ab',
      `/m/${ID}/extra`,
      'https://x.test/privacy',
    ])
      expect(parseLink(bad), bad).toBeNull();
  });
});

describe('link pages', () => {
  const get = (url: string, ua = '') => t.app.inject({ method: 'GET', url, headers: { 'user-agent': ua } });

  it('opens every kind of link with a safe preview, and the right button for each phone', async () => {
    const owner = await onboard(t.app, undefined, { name: 'Asha Menon' });
    await call('PATCH', '/me', owner, { username: 'asha_links' });
    const [daily] = await weekQuests(t.app, owner);
    const post = (
      await call('POST', '/posts', owner, {
        userQuestId: daily!.id,
        mediaId: await upload(t.app, owner),
        caption: 'Morning lap #swim',
        feelingTag: null,
        visibility: 'public',
        location: null,
      })
    ).json().postId as string;

    const android = 'Mozilla/5.0 (Linux; Android 14) Chrome/120';
    const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1';

    const p = await get(`/p/${post}`, android);
    expect(p.statusCode).toBe(200);
    expect(p.body).toContain('Asha Menon');
    expect(p.body).toContain('Morning lap');
    expect(p.body).toContain(`intent://post/${post}#Intent;scheme=reviva;package=app.reviva.mobile`);
    expect(p.body).toContain('Get the app for Android');

    const ios = await get(`/p/${post}`, iphone);
    expect(ios.body).toContain(`href="reviva://post/${post}"`);
    expect(ios.body).toContain('coming soon'); // no App Store link configured yet
    expect(ios.body).not.toContain('Get the app for Android');

    const u = await get('/@asha_links', android);
    expect(u.statusCode).toBe(200);
    expect(u.body).toContain('Asha Menon');
    expect(u.body).toContain('intent://user/@asha_links');
    expect((await get(`/u/${owner.id}`)).body).toContain('@asha_links');

    const tag = await get('/t/swim');
    expect(tag.body).toContain('#swim');
    expect(tag.body).toContain('1 post');

    // Private things stay private: no preview, just the generic page.
    expect((await get(`/b/${owner.id}`)).body).toContain('Someone shared a bucket list with you');
    await call('PATCH', '/me', owner, { bucketVisibility: 'public' });
    expect((await get(`/b/${owner.id}`)).body).toContain('Asha Menon&#39;s bucket list');

    expect((await get('/m/not-an-id')).statusCode).toBe(404);
    expect((await get('/@x')).statusCode).toBe(404);
    expect((await get('/nothing-here')).statusCode).toBe(404);
  });

  it('serves group invites, and lets people join with the code', async () => {
    const admin = await onboard(t.app);
    const friend = await onboard(t.app);
    const stranger = await onboard(t.app);
    const group = (await call('POST', '/groups', admin, { name: 'Trail Club', memberIds: [friend.id] })).json().id;

    expect((await call('POST', `/conversations/${group}/invite`, friend)).statusCode).toBe(403);
    const { code } = (await call('POST', `/conversations/${group}/invite`, admin)).json();
    expect(code).toMatch(/^[A-Za-z0-9]{10}$/);
    expect((await call('POST', `/conversations/${group}/invite`, admin)).json().code).toBe(code); // stable

    const page = await get(`/g/${code}`);
    expect(page.body).toContain('Join Trail Club');
    expect(page.body).toContain('2 people');

    expect((await call('GET', `/invites/${code}`, stranger)).json()).toMatchObject({
      name: 'Trail Club',
      memberCount: 2,
      member: false,
    });
    const joined = await call('POST', `/invites/${code}/join`, stranger);
    expect(joined.json().id).toBe(group);
    expect((await call('POST', `/invites/${code}/join`, stranger)).statusCode).toBe(200); // again: fine
    expect((await call('GET', `/conversations/${group}`, stranger)).json().members).toHaveLength(3);

    await call('DELETE', `/conversations/${group}/invite`, admin);
    expect((await call('GET', `/invites/${code}`, stranger)).statusCode).toBe(404);
    expect((await get(`/g/${code}`)).body).toContain('Someone shared a group with you');
  });

  it('serves the Apple and Android association files', async () => {
    const apple = await get('/.well-known/apple-app-site-association');
    expect(apple.statusCode).toBe(200);
    expect(apple.headers['content-type']).toContain('application/json');
    expect(apple.json()).toEqual({ applinks: { details: [] } }); // no Team ID set in tests
    expect((await get('/apple-app-site-association')).statusCode).toBe(200);
    expect((await get('/.well-known/assetlinks.json')).json()[0].target.package_name).toBe('app.reviva.mobile');
  });
});

describe('app configuration', () => {
  it('lists the same link prefixes as the shared formats', async () => {
    const { readFileSync } = await import('node:fs');
    const { WEB_LINK_PREFIXES } = await import('../../shared/links.js');
    const config = readFileSync(new URL('../../app.config.ts', import.meta.url), 'utf8');
    expect(config).toContain(
      `const WEB_LINK_PREFIXES = [${WEB_LINK_PREFIXES.map((p) => `'${p}'`).join(', ')}] as const;`,
    );
  });
});
