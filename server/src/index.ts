import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { connectDatabase } from './db.js';
import { systemClock } from './lib/time.js';
import { seed } from './seed/seed.js';
import { migrateLegacyActivities } from './services/activities.js';
import { createNotifier } from './services/notify.js';
import { sendScheduledPushes } from './services/scheduler.js';
import { devOtp, twilioOtp, withTestNumbers } from './services/otp.js';
import { expoPush } from './services/push.js';
import { realtimeHub } from './services/realtime.js';
import { purgeStaleUploads } from './services/mediaStore.js';
import { memoryStorage, s3Storage } from './services/storage.js';
import { tokenService } from './services/tokens.js';

async function main() {
  const config = loadConfig();
  const db = await connectDatabase(config.mongoUri, config.mongoDb);
  // Keep the quest library and activity data current on every start (both are safe to repeat).
  const seeded = await seed(db);
  const migrated = await migrateLegacyActivities(db);

  // The app logger exists only after buildApp, so services that log get it through a late-bound proxy.
  let log: import('fastify').FastifyBaseLogger | null = null;
  const lazyLog = new Proxy({} as import('fastify').FastifyBaseLogger, {
    get: (_t, prop) => (log as unknown as Record<string | symbol, unknown>)[prop],
  });

  const storage = config.storage
    ? s3Storage(config.storage)
    : process.env.MEDIA_STORAGE === 'memory'
      ? memoryStorage()
      : null;
  const hub = realtimeHub();
  const push = expoPush(db, lazyLog, config.expoAccessToken);
  const app = await buildApp({
    config,
    db,
    otp: withTestNumbers(
      config.twilio ? twilioOtp(config.twilio, lazyLog) : devOtp(db, lazyLog, config.devOtpCode),
      config.testLogin,
    ),
    tokens: tokenService(db, config.jwtSecret),
    hub,
    push,
    clock: systemClock,
    storage,
  });
  log = app.log;
  // New-quest and streak pushes: checked every 5 minutes, each person at most once per week or day.
  let pushing = false;
  setInterval(
    () => {
      if (pushing) return;
      pushing = true;
      sendScheduledPushes(
        { db, notify: createNotifier({ db, push, hub, clock: systemClock }), log: app.log },
        new Date(),
      )
        .catch((err) => app.log.warn({ err }, 'scheduled pushes failed'))
        .finally(() => (pushing = false));
    },
    5 * 60 * 1000,
  ).unref();
  // Unfinished uploads older than a day are removed hourly.
  setInterval(() => void purgeStaleUploads(db, storage, new Date()).catch(() => {}), 60 * 60 * 1000).unref();
  app.log.info({ seeded, migrated }, 'library ready');

  if (!config.twilio)
    app.log.warn('Twilio is not configured: sign-in codes are printed in this log (development only).');

  const shutdown = async (signal: string) => {
    app.log.info({ signal }, 'shutting down');
    await app.close();
    await db.close();
    process.exit(0);
  };
  process.on('unhandledRejection', (reason) => app.log.error({ reason }, 'unhandled rejection'));
  process.on('uncaughtException', (err) => {
    app.log.fatal({ err }, 'uncaught exception');
    process.exit(1);
  });
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  await app.listen({ host: config.host, port: config.port });
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
