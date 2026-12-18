import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import websocket from '@fastify/websocket';
import Fastify, { type FastifyError, type FastifyInstance, type FastifyServerOptions } from 'fastify';
import type { ObjectId } from 'mongodb';
import type { BuildDeps, Deps } from './deps.js';
import { createCalls } from './services/calls.js';
import { iceProvider } from './services/ice.js';
import { createNotifier } from './services/notify.js';
import { HttpError, unauthorized } from './lib/errors.js';
import { activityRoutes } from './routes/activities.js';
import { authRoutes } from './routes/auth.js';
import { discoverRoutes } from './routes/discover.js';
import { callRoutes } from './routes/calls.js';
import { bucketRoutes } from './routes/bucket.js';
import { wsRoutes } from './routes/ws.js';
import { commentRoutes } from './routes/comments.js';
import { chatRoutes } from './routes/chats.js';
import { mediaRoutes, MAX_UPLOAD_BYTES } from './routes/media.js';
import { meRoutes } from './routes/me.js';
import { meetupRoutes } from './routes/meetups.js';
import { postRoutes } from './routes/posts.js';
import { questRoutes } from './routes/quests.js';
import { safetyRoutes } from './routes/safety.js';
import { socialRoutes } from './routes/social.js';
import { uploadRoutes } from './routes/uploads.js';
import { userRoutes } from './routes/users.js';
import { webRoutes } from './web.js';

declare module 'fastify' {
  interface FastifyRequest {
    /** Set by the auth hook on every protected route. */
    userId: ObjectId;
  }
}

export async function buildApp(
  input: BuildDeps,
  logger: FastifyServerOptions['logger'] = true,
): Promise<FastifyInstance> {
  const deps: Deps = {
    ...input,
    notify: createNotifier({ db: input.db, push: input.push, hub: input.hub, clock: input.clock }),
    calls: createCalls({ db: input.db, hub: input.hub, push: input.push, clock: input.clock }),
    ice: iceProvider(input.config),
  };
  const app = Fastify({
    logger:
      logger === true
        ? {
            level: deps.config.env === 'production' ? 'info' : 'debug',
            redact: ['req.headers.authorization'],
            // Access tokens travel in the websocket query string; never log query strings.
            serializers: { req: (req) => ({ method: req.method, url: req.url.split('?')[0], id: req.id }) },
            transport: deps.config.env === 'development' ? { target: 'pino-pretty' } : undefined,
          }
        : logger,
    trustProxy: true,
    bodyLimit: 256 * 1024,
  });

  app.decorateRequest('userId', null as unknown as ObjectId);

  await app.register(helmet, { global: true });
  await app.register(cors, {
    // Development: any origin. Production: only the web origins listed in CORS_ORIGINS (none by default).
    origin: deps.config.env === 'production' ? deps.config.corsOrigins : true,
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Authorization', 'Content-Type'],
    maxAge: 86400,
  });
  // Off in tests, where every request comes from one address.
  await app.register(rateLimit, { max: 300, timeWindow: '1 minute', allowList: () => deps.config.env === 'test' });
  await app.register(multipart, { limits: { fileSize: MAX_UPLOAD_BYTES, files: 1, fields: 0 } });
  await app.register(websocket, { options: { maxPayload: 64 * 1024 } });

  app.setErrorHandler((err: FastifyError | HttpError, req, reply) => {
    if (err instanceof HttpError) {
      return reply.status(err.status).send({ error: { code: err.code, message: err.message } });
    }
    const status = err.statusCode ?? 500;
    if (status === 413 || err.code === 'FST_REQ_FILE_TOO_LARGE') {
      return reply
        .status(413)
        .send({ error: { code: 'too_large', message: 'That photo is too large. Try a smaller one.' } });
    }
    if (status === 429) {
      return reply
        .status(429)
        .send({ error: { code: 'rate_limited', message: 'Too many requests. Wait a moment and try again.' } });
    }
    if (status < 500) {
      return reply.status(status).send({ error: { code: err.code ?? 'bad_request', message: err.message } });
    }
    req.log.error({ err }, 'unhandled error');
    return reply.status(500).send({ error: { code: 'internal', message: 'Something went wrong. Try again.' } });
  });

  app.setNotFoundHandler((_req, reply) =>
    reply.status(404).send({ error: { code: 'not_found', message: 'Not found.' } }),
  );

  app.get('/health', async () => {
    await deps.db.db.command({ ping: 1 });
    return { ok: true };
  });

  webRoutes(app, {
    apkUrl: deps.config.apkUrl,
    supportEmail: deps.config.supportEmail,
    androidCerts: deps.config.androidCerts,
    iosTeamId: deps.config.iosTeamId,
    iosAppUrl: deps.config.iosAppUrl,
    db: deps.db,
  });

  await app.register(
    async (v1) => {
      await v1.register((scope) => authRoutes(scope, deps));

      // Everything below needs a signed-in person.
      await v1.register(async (scope) => {
        scope.addHook('onRequest', async (req) => {
          const header = req.headers.authorization;
          const fromQuery = (req.query as { token?: unknown } | undefined)?.token;
          const token = header?.startsWith('Bearer ')
            ? header.slice(7)
            : typeof fromQuery === 'string'
              ? fromQuery
              : null;
          if (!token) throw unauthorized();
          req.userId = await deps.tokens.verifyAccess(token);
        });
        await meRoutes(scope, deps);
        await activityRoutes(scope, deps);
        await discoverRoutes(scope, deps);
        await questRoutes(scope, deps);
        await mediaRoutes(scope, deps);
        await uploadRoutes(scope, deps);
        await postRoutes(scope, deps);
        await commentRoutes(scope, deps);
        await userRoutes(scope, deps);
        await chatRoutes(scope, deps);
        await meetupRoutes(scope, deps);
        await safetyRoutes(scope, deps);
        await socialRoutes(scope, deps);
        await wsRoutes(scope, deps);
        await bucketRoutes(scope, deps);
        await callRoutes(scope, deps);
      });
    },
    { prefix: '/v1' },
  );

  return app;
}
