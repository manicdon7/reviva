import { existsSync, readFileSync } from 'node:fs';
import type { FastifyInstance } from 'fastify';
import { PRIVACY, TERMS } from '../../shared/legal.js';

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

export function webRoutes(app: FastifyInstance, opts: { apkUrl: string | null; supportEmail: string | null }) {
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
