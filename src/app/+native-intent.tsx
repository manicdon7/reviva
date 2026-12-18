import { rememberLink, screenForLink } from '@/lib/links';

/**
 * Every link that opens the app passes through here first: shared links (https://<server>/m/<id>,
 * /p/<id>, /u/<id>) and reviva:// links are turned into the screen they point to. Anything else, such
 * as notification paths, is left as it is.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try {
    const screen = screenForLink(path);
    if (!screen) return path;
    rememberLink(screen);
    return screen;
  } catch {
    return path;
  }
}
