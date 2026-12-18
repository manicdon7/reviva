import type { Config } from './config.js';
import type { Database } from './db.js';
import type { Clock } from './lib/time.js';
import type { Notifier } from './services/notify.js';
import type { MediaStorage } from './services/storage.js';
import type { OtpService } from './services/otp.js';
import type { PushService } from './services/push.js';
import type { RealtimeHub } from './services/realtime.js';
import type { TokenService } from './services/tokens.js';

/** Everything a route needs, passed in explicitly so tests can swap any piece. */
export type Deps = {
  config: Config;
  db: Database;
  otp: OtpService;
  tokens: TokenService;
  hub: RealtimeHub;
  push: PushService;
  clock: Clock;
  /** Photo and video storage (Blomp). Null when not configured: photos use MongoDB and video is off. */
  storage: MediaStorage | null;
  /** Tells people about things that happen: in the app and by push. Built from the other pieces. */
  notify: Notifier;
};

/** What the caller supplies; `notify` is built from it. */
export type BuildDeps = Omit<Deps, 'notify'>;
