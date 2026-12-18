import { existsSync, readFileSync } from 'node:fs';
import { ObjectId } from 'mongodb';
import type { FastifyInstance } from 'fastify';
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

/** The Android app's package name (app.json), for App Links and the "Open in Reviva" button. */
const ANDROID_PACKAGE = 'app.reviva.mobile';

/** Shared links: the short web path, and the screen it opens in the app. */
const LINKS = {
  m: { screen: 'meetup', noun: 'meetup' },
  p: { screen: 'post', noun: 'post' },
  u: { screen: 'user', noun: 'passport' },
} as const;
type LinkKind = keyof typeof LINKS;

const meetupWhen = (d: Date) =>
  d.toLocaleString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });

/**
 * The page a shared link shows when the app isn't installed (or the browser opened it anyway). With the
 * app installed, Android opens the link in the app straight away (App Links), and "Open in Reviva" does
 * the same from here. Shows only what is safe to show anyone: a meetup's title and time, never its place.
 */
function renderLinkPage(kind: LinkKind, id: string, preview: { title: string; detail: string } | null) {
  const { screen, noun } = LINKS[kind];
  const heading = preview?.title ?? `Someone shared a ${noun} with you`;
  const detail = preview?.detail ?? 'Open it in Reviva to see it.';
  const intent = `intent://${screen}/${id}#Intent;scheme=reviva;package=${ANDROID_PACKAGE};S.browser_fallback_url=${encodeURIComponent('/download')};end`;
  const title = preview ? `${preview.title} · Reviva` : 'Reviva: go do the thing';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<meta property="og:title" content="${escapeHtml(heading)}"><meta property="og:description" content="${escapeHtml(detail)}">
<meta property="og:image" content="/assets/og.png"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#FBF7F2"><meta name="robots" content="noindex">
<link rel="icon" href="/assets/favicon.png"><link rel="stylesheet" href="/assets/site.css?v=1.7.0"></head>
<body class="link-page"><main class="link-card">
<a class="brand" href="/"><img src="/assets/icon.png" width="44" height="44" alt=""><span>Reviva</span></a>
<p class="link-kind">${escapeHtml(preview ? `A Reviva ${noun}` : 'Shared from Reviva')}</p>
<h1>${escapeHtml(heading)}</h1><p class="link-detail">${escapeHtml(detail)}</p>
<a class="btn" href="${escapeHtml(intent)}">Open in Reviva</a>
<a class="btn btn-ghost" href="/download">Get the app for Android</a>
<p class="link-note">Already have it? Tap Open in Reviva. New here? Install the app, sign in, then tap the link again.</p>
</main></body></html>`;
}

export function webRoutes(
  app: FastifyInstance,
  opts: { apkUrl: string | null; supportEmail: string | null; androidCerts: string[]; db: Database },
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

  // Android App Links: lets the installed app open https://<this host>/m/..., /p/... and /u/... itself.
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

  for (const kind of Object.keys(LINKS) as LinkKind[]) {
    app.get<{ Params: { id: string } }>(`/${kind}/:id`, async (req, reply) => {
      const id = req.params.id;
      if (!ObjectId.isValid(id) || !/^[a-f\d]{24}$/i.test(id))
        return reply.status(404).send({ error: { code: 'not_found', message: 'This link is not valid.' } });
      let preview: { title: string; detail: string } | null = null;
      if (kind === 'm') {
        const m = await opts.db.meetups.findOne(
          { _id: new ObjectId(id) },
          { projection: { title: 1, startsAt: 1, cancelled: 1 } },
        );
        if (m)
          preview = m.cancelled
            ? { title: m.title, detail: 'This meetup was cancelled.' }
            : { title: m.title, detail: `${meetupWhen(m.startsAt)}. Join in the Reviva app.` };
      }
      return reply
        .header('cache-control', 'public, max-age=60')
        .type('text/html; charset=utf-8')
        .send(renderLinkPage(kind, id, preview));
    });
  }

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
