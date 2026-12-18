import { existsSync, readFileSync } from 'node:fs';
import { ObjectId } from 'mongodb';
import type { FastifyInstance } from 'fastify';
import { LINK_LETTERS, WEB_LINK_PREFIXES, appPath, parseLink, type LinkTarget } from '../../shared/links.js';
import { activityLabel } from '../../shared/api.js';
import { PRIVACY, TERMS } from '../../shared/legal.js';
import type { Database } from './db.js';

// The public site: a download page and the privacy policy, served by the same process as the API so
// there is nothing extra to deploy. Files live in server/public (and /app/public in the image).
const PUBLIC_DIR = new URL('../public/', import.meta.url);

const TYPES: Record<string, string> = {
  css: 'text/css; charset=utf-8',
  svg: 'image/svg+xml',
  png: 'image/png',
  ttf: 'font/ttf',
  json: 'application/json',
};

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

type Release = { version: string; date: string; sizeMb: number; sha256: string; apkUrl: string };

function readRelease(apkUrlOverride: string | null): Release {
  const file = new URL('release.json', PUBLIC_DIR);
  const base: Release = existsSync(file)
    ? (JSON.parse(readFileSync(file, 'utf8')) as Release)
    : { version: '', date: '', sizeMb: 0, sha256: '', apkUrl: '' };
  return { ...base, apkUrl: apkUrlOverride || base.apkUrl };
}

function formatDate(iso: string) {
  const d = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

function renderHome(release: Release) {
  const template = readFileSync(new URL('index.html', PUBLIC_DIR), 'utf8');
  return template
    .replaceAll('{{VERSION}}', escapeHtml(release.version))
    .replaceAll('{{SIZE}}', release.sizeMb ? `${release.sizeMb} MB` : 'Android app')
    .replaceAll('{{DATE}}', escapeHtml(formatDate(release.date)))
    .replaceAll('{{SHA}}', escapeHtml(release.sha256 || 'Published with each release.'));
}

function renderPrivacy(supportEmail: string | null) {
  const section = ([title, body]: readonly [string, string]) =>
    `<h3>${escapeHtml(title)}</h3><p>${escapeHtml(body)}</p>`;
  const contact = supportEmail
    ? `Questions or requests about your data: <a href="mailto:${escapeHtml(supportEmail)}">${escapeHtml(supportEmail)}</a>.`
    : 'Questions or requests about your data: use Report on any profile, post or chat in the app.';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Privacy and terms · Reviva</title><meta name="theme-color" content="#FBF7F2"><link rel="icon" href="/assets/favicon.png"><link rel="stylesheet" href="/assets/site.css?v=1.5.0"></head>
<body><header class="bar"><a class="brand" href="/"><img src="/assets/icon.png" width="36" height="36" alt=""><span>Reviva</span></a></header>
<main class="doc"><h1>Privacy and terms</h1>
<h2>Privacy</h2>${PRIVACY.map(section).join('')}
<h2>Terms of use</h2><ul>${TERMS.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}</ul>
<h2>Contact</h2><p>${contact}</p></main>
<footer><span>&copy; Reviva</span><nav><a href="/">Home</a></nav></footer></body></html>`;
}

/** The Android app's package name and the iOS bundle id (app.json), for App Links, Universal Links and "Open in Reviva". */
const ANDROID_PACKAGE = 'app.reviva.mobile';
const IOS_BUNDLE_ID = 'app.reviva.mobile';

const NOUNS: Record<LinkTarget['kind'], string> = {
  meetup: 'meetup',
  post: 'post',
  user: 'passport',
  username: 'passport',
  bucket: 'bucket list',
  tag: 'topic',
  group: 'group',
};

const meetupWhen = (d: Date) =>
  d.toLocaleString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });

type Preview = { title: string; detail: string };
type Store = { androidDownload: string; iosAppUrl: string | null };

/**
 * The page a shared link shows when the app isn't installed (or the browser opened it anyway). With the
 * app installed, Android and iPhone open the link in the app straight away (App Links and Universal
 * Links), and "Open in Reviva" does the same from here. It shows only what is safe to show anyone: a
 * meetup's title and time (never its place), a public post's caption, a person's name and username.
 */
export function renderLinkPage(target: LinkTarget, preview: Preview | null, ua: string, store: Store) {
  const noun = NOUNS[target.kind];
  const heading = preview?.title ?? `Someone shared a ${noun} with you`;
  const detail = preview?.detail ?? 'Open it in Reviva to see it.';
  const path = appPath(target).slice(1); // "meetup/<id>"
  const ios = /iPhone|iPad|iPod/i.test(ua);
  const android = /Android/i.test(ua);
  // Android: an intent link opens the app or falls back to the download. iPhone: the reviva:// link opens the app.
  const open = ios
    ? `reviva://${path}`
    : `intent://${path}#Intent;scheme=reviva;package=${ANDROID_PACKAGE};S.browser_fallback_url=${encodeURIComponent('/download')};end`;
  const title = preview ? `${preview.title} · Reviva` : 'Reviva: go do the thing';
  const getApp = ios
    ? store.iosAppUrl
      ? `<a class="btn btn-ghost" href="${escapeHtml(store.iosAppUrl)}">Get Reviva for iPhone</a>`
      : '<p class="link-note">Reviva for iPhone is coming soon.</p>'
    : `<a class="btn btn-ghost" href="${escapeHtml(store.androidDownload)}">Get the app for Android</a>${
        android || !store.iosAppUrl
          ? ''
          : `<a class="btn btn-ghost" href="${escapeHtml(store.iosAppUrl)}">Get Reviva for iPhone</a>`
      }`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<meta property="og:title" content="${escapeHtml(heading)}"><meta property="og:description" content="${escapeHtml(detail)}">
<meta property="og:image" content="/assets/og.png"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#FBF7F2"><meta name="robots" content="noindex">
<meta name="apple-itunes-app" content="app-id=${IOS_BUNDLE_ID}, app-argument=reviva://${escapeHtml(path)}">
<link rel="icon" href="/assets/favicon.png"><link rel="stylesheet" href="/assets/site.css?v=1.8.0"></head>
<body class="link-page"><main class="link-card">
<a class="brand" href="/"><img src="/assets/icon.png" width="44" height="44" alt=""><span>Reviva</span></a>
<p class="link-kind">${escapeHtml(preview ? `A Reviva ${noun}` : 'Shared from Reviva')}</p>
<h1>${escapeHtml(heading)}</h1><p class="link-detail">${escapeHtml(detail)}</p>
<a class="btn" href="${escapeHtml(open)}">Open in Reviva</a>
${getApp}
<p class="link-note">Already have it? Tap Open in Reviva. New here? Install the app, sign in, then tap the link again.</p>
</main></body></html>`;
}

export function webRoutes(
  app: FastifyInstance,
  opts: {
    apkUrl: string | null;
    supportEmail: string | null;
    androidCerts: string[];
    iosTeamId?: string | null;
    iosAppUrl?: string | null;
    db: Database;
  },
) {
  const release = readRelease(opts.apkUrl);
  const home = existsSync(new URL('index.html', PUBLIC_DIR)) ? renderHome(release) : null;
  const privacy = renderPrivacy(opts.supportEmail);

  // The site loads only its own files, so the API's strict content policy stays as it is.
  const page = (html: string) => (_req: unknown, reply: import('fastify').FastifyReply) =>
    reply.header('cache-control', 'public, max-age=300').type('text/html; charset=utf-8').send(html);

  if (home) app.get('/', page(home));
  app.get('/privacy', page(privacy));

  app.get('/download', (_req, reply) => {
    if (!release.apkUrl) return reply.status(404).send({ error: { code: 'not_found', message: 'No download yet.' } });
    return reply.header('cache-control', 'no-store').redirect(release.apkUrl, 302);
  });

  // Android App Links: lets the installed app open https://<this host>/m/..., /p/..., /@name and the rest itself.
  app.get('/.well-known/assetlinks.json', (_req, reply) =>
    reply
      .header('cache-control', 'public, max-age=3600')
      .type('application/json')
      .send([
        {
          relation: ['delegate_permission/common.handle_all_urls'],
          target: {
            namespace: 'android_app',
            package_name: ANDROID_PACKAGE,
            sha256_cert_fingerprints: opts.androidCerts,
          },
        },
      ]),
  );

  // iPhone Universal Links: the same idea. Needs the Apple Team ID (IOS_TEAM_ID); without it the file is
  // served empty, so the links still work through the web page and the reviva:// button.
  const universal = {
    applinks: {
      details: opts.iosTeamId
        ? [
            {
              appIDs: [`${opts.iosTeamId}.${IOS_BUNDLE_ID}`],
              components: WEB_LINK_PREFIXES.map((p) => ({ '/': p === '/@' ? '/@*' : `${p}*` })),
            },
          ]
        : [],
    },
  };
  for (const path of ['/.well-known/apple-app-site-association', '/apple-app-site-association'])
    app.get(path, (_req, reply) =>
      reply.header('cache-control', 'public, max-age=3600').type('application/json').send(universal),
    );

  const store: Store = { androidDownload: '/download', iosAppUrl: opts.iosAppUrl ?? null };
  const send = (
    reply: import('fastify').FastifyReply,
    ua: string | undefined,
    target: LinkTarget,
    preview: Preview | null,
  ) =>
    reply
      .header('cache-control', 'private, max-age=60')
      .header('vary', 'user-agent')
      .type('text/html; charset=utf-8')
      .send(renderLinkPage(target, preview, ua ?? '', store));
  const notFoundLink = (reply: import('fastify').FastifyReply) =>
    reply.status(404).send({ error: { code: 'not_found', message: 'This link is not valid.' } });

  // Links by id: /m/<id> meetup, /p/<id> post, /u/<id> profile, /b/<id> bucket list.
  for (const [letter, kind] of Object.entries(LINK_LETTERS) as [string, 'meetup' | 'post' | 'user' | 'bucket'][]) {
    app.get<{ Params: { id: string } }>(`/${letter}/:id`, async (req, reply) => {
      const id = req.params.id;
      if (!/^[a-f\d]{24}$/i.test(id)) return notFoundLink(reply);
      const _id = new ObjectId(id);
      let preview: Preview | null = null;
      if (kind === 'meetup') {
        const m = await opts.db.meetups.findOne({ _id }, { projection: { title: 1, startsAt: 1, cancelled: 1 } });
        if (m)
          preview = m.cancelled
            ? { title: m.title, detail: 'This meetup was cancelled.' }
            : { title: m.title, detail: `${meetupWhen(m.startsAt)}. Join in the Reviva app.` };
      } else if (kind === 'post') {
        const p = await opts.db.posts.findOne(
          { _id, visibility: 'public' },
          { projection: { caption: 1, userId: 1, activity: 1 } },
        );
        const who = p ? await opts.db.users.findOne({ _id: p.userId }, { projection: { name: 1 } }) : null;
        if (p && who)
          preview = {
            title: `${who.name}'s ${activityLabel(p.activity)} proof`,
            detail: p.caption ? p.caption.slice(0, 140) : 'See it in the Reviva app.',
          };
      } else if (kind === 'user') {
        const u = await opts.db.users.findOne(
          { _id, onboarded: true },
          { projection: { name: 1, username: 1, bio: 1 } },
        );
        if (u)
          preview = {
            title: u.name,
            detail:
              [u.username ? `@${u.username}` : null, u.bio].filter(Boolean).join(' · ') || 'Follow them on Reviva.',
          };
      } else if (kind === 'bucket') {
        const u = await opts.db.users.findOne(
          { _id, onboarded: true, bucketVisibility: 'public' },
          { projection: { name: 1 } },
        );
        if (u) preview = { title: `${u.name}'s bucket list`, detail: 'Things they want to do this year, on Reviva.' };
      }
      return send(reply, req.headers['user-agent'], { kind, id }, preview);
    });
  }

  // /@username
  app.get<{ Params: { handle: string } }>('/:handle', async (req, reply) => {
    const handle = req.params.handle;
    if (!handle.startsWith('@')) return reply.callNotFound();
    const target = parseLink(`/${handle}`);
    if (!target || target.kind !== 'username') return notFoundLink(reply);
    const u = await opts.db.users.findOne(
      { username: target.username, onboarded: true },
      { projection: { name: 1, bio: 1 } },
    );
    return send(
      reply,
      req.headers['user-agent'],
      target,
      u ? { title: u.name, detail: u.bio || `@${target.username} on Reviva.` } : null,
    );
  });

  // /t/<tag>
  app.get<{ Params: { tag: string } }>('/t/:tag', async (req, reply) => {
    const target = parseLink(`/t/${req.params.tag}`);
    if (!target || target.kind !== 'tag') return notFoundLink(reply);
    const n = await opts.db.posts.countDocuments({ tags: target.tag, visibility: 'public' });
    return send(reply, req.headers['user-agent'], target, {
      title: `#${target.tag}`,
      detail: `${n} ${n === 1 ? 'post' : 'posts'} on Reviva.`,
    });
  });

  // /g/<code>: a group invite
  app.get<{ Params: { code: string } }>('/g/:code', async (req, reply) => {
    const target = parseLink(`/g/${req.params.code}`);
    if (!target || target.kind !== 'group') return notFoundLink(reply);
    const g = await opts.db.conversations.findOne(
      { inviteCode: target.code, kind: 'group' },
      { projection: { name: 1, participants: 1 } },
    );
    return send(
      reply,
      req.headers['user-agent'],
      target,
      g
        ? {
            title: `Join ${g.name ?? 'a group'}`,
            detail: `${g.participants.length} people are in this group chat on Reviva.`,
          }
        : null,
    );
  });

  app.get<{ Params: { name: string } }>('/assets/:name', (req, reply) => {
    const name = req.params.name;
    const ext = name.split('.').pop() ?? '';
    const file = new URL(`assets/${name}`, PUBLIC_DIR);
    if (!/^[\w.-]+$/.test(name) || !TYPES[ext] || !existsSync(file))
      return reply.status(404).send({ error: { code: 'not_found', message: 'Not found.' } });
    return reply
      .header('cache-control', 'public, max-age=86400')
      .header('cross-origin-resource-policy', 'cross-origin')
      .type(TYPES[ext])
      .send(readFileSync(file));
  });
}
