import { appPath, parseLink, webPath, type LinkTarget } from '@shared/links';
import { API_URL } from './config';

// Shared links. A share carries an https link on the Reviva site (https://<server>/m/<id>). With the app
// installed it opens in the app: Android App Links and iOS Universal Links (set up in app.config.ts and the
// server's /.well-known files); otherwise the site shows a small page with "Open in Reviva" and a download
// button. reviva:// links (from that page) open the screen directly on both platforms.
// The link formats live in shared/links.ts.

const site = (t: LinkTarget) => `${API_URL ?? ''}${webPath(t)}`;

export const meetupLink = (id: string) => site({ kind: 'meetup', id });
export const postLink = (id: string) => site({ kind: 'post', id });
export const profileLink = (id: string, username?: string | null) =>
  username ? site({ kind: 'username', username }) : site({ kind: 'user', id });
export const tagLink = (tag: string) => site({ kind: 'tag', tag });
export const bucketLink = (userId: string) => site({ kind: 'bucket', id: userId });
export const groupInviteLink = (code: string) => site({ kind: 'group', code });
/** The download page, for inviting someone who does not have the app. */
export const appLink = () => `${API_URL ?? ''}/`;

/** The app screen for an incoming link, or null if it isn't one of ours. */
export function screenForLink(url: string): string | null {
  const target = parseLink(url);
  return target ? appPath(target) : null;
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
