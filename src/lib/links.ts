import { API_URL } from './config';

// Shared links. A share carries an https link on the Reviva site (https://<server>/m/<id>). With the app
// installed, Android opens it in the app (App Links, set up in app.config.ts and the server's
// /.well-known/assetlinks.json); otherwise the site shows a small page with "Open in Reviva" and a
// download button. reviva://meetup/<id> links (from that page) open the screen directly.

const SHORT = { m: 'meetup', p: 'post', u: 'user' } as const;
type Screen = (typeof SHORT)[keyof typeof SHORT];

const webLink = (kind: keyof typeof SHORT, id: string) => `${API_URL ?? ''}/${kind}/${id}`;

export const meetupLink = (id: string) => webLink('m', id);
export const postLink = (id: string) => webLink('p', id);
export const profileLink = (id: string) => webLink('u', id);

/**
 * The app screen for an incoming link, or null if it isn't one of ours. Accepts the web form
 * (https://host/m/<id>, or just /m/<id>) and the app form (reviva://meetup/<id>, /meetup/<id>).
 */
export function screenForLink(url: string): string | null {
  const path = url
    .replace(/^[a-z][\w+.-]*:\/\/[^/]*/i, '') // drop scheme and host (reviva://meetup/x has host "meetup")
    .replace(/[?#].*$/, '')
    .replace(/^\/--(?=\/)/, ''); // Expo Go and dev builds: exp://host:8081/--/m/<id>
  const host = /^reviva:\/\/([^/?#]+)/i.exec(url)?.[1];
  const parts = (host ? `/${host}${path}` : path).split('/').filter(Boolean);
  if (parts.length !== 2 || !/^[a-f\d]{24}$/i.test(parts[1])) return null;
  const [kind, id] = parts;
  const screen: Screen | undefined =
    kind in SHORT
      ? SHORT[kind as keyof typeof SHORT]
      : (Object.values(SHORT) as string[]).includes(kind)
        ? (kind as Screen)
        : undefined;
  return screen ? `/${screen}/${id}` : null;
}

// A link that arrives before the person is signed in (or while the app is still starting) is kept and
// opened once they are in, so tapping a shared meetup never just lands on Today.
let pending: string | null = null;
let inside = false;

/** Called by the root layout: true once signed in and onboarded. */
export function setSignedInForLinks(value: boolean) {
  inside = value;
}

/** Remembers a link to open after sign-in, unless the person is already inside the app. */
export function rememberLink(screen: string) {
  if (!inside) pending = screen;
}

/** The link waiting for sign-in, once. */
export function takePendingLink() {
  const p = pending;
  pending = null;
  return p;
}
