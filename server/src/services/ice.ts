import type { IceServer } from '../../../shared/api.js';
import type { Config } from '../config.js';

const STUN: IceServer = { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] };
const CACHE_MS = 30 * 60 * 1000;

/**
 * The servers a phone needs to connect a call. STUN alone works when both people have friendly
 * networks; TURN (a relay) is what makes calls work on mobile data and strict Wi-Fi. TURN comes from
 * Twilio's Network Traversal (the account already used for sign-in codes) or from your own relay
 * (TURN_URLS, TURN_USERNAME, TURN_CREDENTIAL). With neither, calls use STUN only.
 */
export function iceProvider(config: Pick<Config, 'twilio' | 'turn'>, log?: { warn: (o: object, m: string) => void }) {
  let cache: { at: number; servers: IceServer[] } | null = null;

  return async function iceServers(): Promise<IceServer[]> {
    if (config.turn)
      return [STUN, { urls: config.turn.urls, username: config.turn.username, credential: config.turn.credential }];
    if (!config.twilio) return [STUN];
    if (cache && Date.now() - cache.at < CACHE_MS) return cache.servers;
    try {
      const auth = Buffer.from(`${config.twilio.accountSid}:${config.twilio.authToken}`).toString('base64');
      const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${config.twilio.accountSid}/Tokens.json`, {
        method: 'POST',
        headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ Ttl: '3600' }),
      });
      if (!res.ok) throw new Error(`Twilio tokens ${res.status}`);
      const body = (await res.json()) as {
        ice_servers?: { url?: string; urls?: string; username?: string; credential?: string }[];
      };
      const servers = (body.ice_servers ?? []).map((s) => ({
        urls: s.urls ?? s.url ?? '',
        ...(s.username ? { username: s.username } : {}),
        ...(s.credential ? { credential: s.credential } : {}),
      }));
      if (servers.length === 0) throw new Error('no ICE servers');
      cache = { at: Date.now(), servers };
      return servers;
    } catch (err) {
      log?.warn({ err }, 'could not get TURN servers; calls fall back to STUN only');
      return [STUN];
    }
  };
}
