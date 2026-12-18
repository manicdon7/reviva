// Links to things in Reviva, for sharing and for opening shared links. Pure, no imports: the app, the API's
// web pages and the tests all use these, so a link built in one place is understood in every other.
//
//   https://<host>/m/<id>        a meetup              reviva://meetup/<id>
//   https://<host>/p/<id>        a post                reviva://post/<id>
//   https://<host>/u/<id>        a profile             reviva://user/<id>
//   https://<host>/@<username>   a profile by name     reviva://user/@<username>
//   https://<host>/t/<tag>       a hashtag             reviva://tag/<tag>
//   https://<host>/b/<id>        someone's bucket list reviva://bucket/<id>
//   https://<host>/g/<code>      a group invite        reviva://join/<code>

export type LinkTarget =
  | { kind: 'meetup' | 'post' | 'user' | 'bucket'; id: string }
  | { kind: 'username'; username: string }
  | { kind: 'tag'; tag: string }
  | { kind: 'group'; code: string };

/** Short web path letter for each kind that has an id. */
export const LINK_LETTERS = { m: 'meetup', p: 'post', u: 'user', b: 'bucket' } as const;
export const WEB_LINK_PREFIXES = ['/m/', '/p/', '/u/', '/t/', '/b/', '/g/', '/@'] as const;

const ID = /^[a-f\d]{24}$/i;
const TAG = /^[\p{L}\p{M}\p{N}_]{2,30}$/u;
const NAME = /^[a-z][a-z0-9_.]{2,19}$/i;
const CODE = /^[A-Za-z0-9]{8,16}$/;

/** The path on the website for a target ("/m/<id>"). Prefix it with the site's address. */
export function webPath(t: LinkTarget): string {
  switch (t.kind) {
    case 'meetup':
      return `/m/${t.id}`;
    case 'post':
      return `/p/${t.id}`;
    case 'user':
      return `/u/${t.id}`;
    case 'bucket':
      return `/b/${t.id}`;
    case 'username':
      return `/@${t.username.toLowerCase()}`;
    case 'tag':
      return `/t/${encodeURIComponent(t.tag.toLowerCase())}`;
    case 'group':
      return `/g/${t.code}`;
  }
}

/** The screen in the app for a target ("/meetup/<id>"). */
export function appPath(t: LinkTarget): string {
  switch (t.kind) {
    case 'meetup':
    case 'post':
    case 'user':
    case 'bucket':
      return `/${t.kind}/${t.id}`;
    case 'username':
      return `/user/@${t.username.toLowerCase()}`;
    case 'tag':
      return `/tag/${encodeURIComponent(t.tag.toLowerCase())}`;
    case 'group':
      return `/join/${t.code}`;
  }
}

/** Reads "https://host/m/<id>", "/m/<id>", "reviva://meetup/<id>" and the other forms. Null if it is not ours. */
export function parseLink(input: string): LinkTarget | null {
  const url = input.trim();
  const host = /^reviva:\/\/([^/?#]+)/i.exec(url)?.[1];
  let path = url
    .replace(/^[a-z][\w+.-]*:\/\/[^/]*/i, '') // scheme and host (reviva://meetup/x has host "meetup")
    .replace(/[?#].*$/, '')
    .replace(/^\/--(?=\/)/, ''); // Expo Go and dev builds: exp://host:8081/--/m/<id>
  if (host) path = `/${host}${path}`;
  const parts = path
    .split('/')
    .filter(Boolean)
    .map((p) => {
      try {
        return decodeURIComponent(p);
      } catch {
        return p;
      }
    });

  if (parts.length === 1 && parts[0]!.startsWith('@') && NAME.test(parts[0]!.slice(1)))
    return { kind: 'username', username: parts[0]!.slice(1).toLowerCase() };
  if (parts.length !== 2) return null;
  const [word, value] = parts as [string, string];

  const byLetter = (LINK_LETTERS as Record<string, 'meetup' | 'post' | 'user' | 'bucket'>)[word];
  const kind = byLetter ?? (Object.values(LINK_LETTERS) as string[]).find((k) => k === word);
  if (kind)
    return ID.test(value)
      ? { kind: kind as 'meetup' | 'post' | 'user' | 'bucket', id: value }
      : value.startsWith('@') && kind === 'user' && NAME.test(value.slice(1))
        ? { kind: 'username', username: value.slice(1).toLowerCase() }
        : null;
  if ((word === 't' || word === 'tag') && TAG.test(value)) return { kind: 'tag', tag: value.toLowerCase() };
  if ((word === 'g' || word === 'join') && CODE.test(value)) return { kind: 'group', code: value };
  return null;
}
