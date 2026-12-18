import type { FastifyInstance } from 'fastify';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { GridFSBucket, MongoClient, ObjectId } from 'mongodb';
import type { Interest, Me, OnboardingRequest, ServerEvent } from '../../shared/api.js';
import { buildApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { collections, ensureIndexes, type Database } from '../src/db.js';
import { seed } from '../src/seed/seed.js';
import { devOtp } from '../src/services/otp.js';
import { memoryStorage } from '../src/services/storage.js';
import { noopPush, type PushMessage } from '../src/services/push.js';
import { realtimeHub } from '../src/services/realtime.js';
import { tokenService } from '../src/services/tokens.js';

export const CODE = '123456';

export type TestCtx = {
  app: FastifyInstance;
  db: Database;
  /** Tests move time by setting this. */
  clock: { now: Date };
  pushes: { userId: string; message: PushMessage }[];
  /** Collect the live events a person would receive over the socket. */
  listen: (userId: string) => ServerEvent[];
  /** Set when started with `{ storage: true }`: photos and videos go to this in-memory store. */
  storage: ReturnType<typeof memoryStorage> | null;
  stop: () => Promise<void>;
};

export async function startApp(opts: { storage?: boolean; env?: Record<string, string> } = {}): Promise<TestCtx> {
  const storage = opts.storage ? memoryStorage() : null;
  const mongo = await MongoMemoryServer.create();
  const client = await MongoClient.connect(mongo.getUri());
  const raw = client.db('reviva-test');

  const db: Database = {
    ...collections(raw),
    db: raw,
    media: new GridFSBucket(raw, { bucketName: 'media' }),
    close: () => client.close(),
  };
  await ensureIndexes(db);
  await seed(db);

  const config = loadConfig({ NODE_ENV: 'test', MONGODB_URI: mongo.getUri(), DEV_OTP_CODE: CODE, ...opts.env });
  const clock = { now: new Date('2026-12-14T06:00:00Z') }; // a Monday, 11:30 AM in India
  const pushes: TestCtx['pushes'] = [];
  const hub = realtimeHub();
  const app = await buildApp(
    {
      config,
      db,
      otp: devOtp(db, { warn() {} } as never, CODE),
      tokens: tokenService(db, config.jwtSecret),
      hub,
      push: { ...noopPush, notify: (userId, message) => pushes.push({ userId: userId.toHexString(), message }) },
      clock: () => clock.now,
      storage,
    },
    false,
  );
  await app.ready();
  return {
    app,
    db,
    clock,
    pushes,
    listen: (userId) => {
      const events: ServerEvent[] = [];
      const socket = {
        readyState: 1,
        OPEN: 1,
        send: (data: string) => events.push(JSON.parse(data) as ServerEvent),
        on() {},
      };
      hub.add(new ObjectId(userId), socket as never);
      return events;
    },
    storage,
    stop: async () => {
      await app.close();
      await client.close();
      await mongo.stop();
    },
  };
}

export type User = { id: string; token: string; refreshToken: string; auth: { authorization: string } };

let phoneSeq = 0;
export function nextPhone() {
  phoneSeq += 1;
  return `+9198${String(phoneSeq).padStart(8, '0')}`;
}

export async function signIn(app: FastifyInstance, phone = nextPhone()): Promise<User & { me: Me }> {
  await app.inject({ method: 'POST', url: '/v1/auth/otp', payload: { phone } });
  const res = await app.inject({ method: 'POST', url: '/v1/auth/verify', payload: { phone, code: CODE } });
  if (res.statusCode !== 200) throw new Error(`verify failed: ${res.body}`);
  const body = res.json();
  return {
    id: body.me.id,
    me: body.me,
    token: body.accessToken,
    refreshToken: body.refreshToken,
    auth: { authorization: `Bearer ${body.accessToken}` },
  };
}

let userSeq = 0;
export async function onboard(
  app: FastifyInstance,
  interests: Interest[] = [{ activity: 'drawing', skillLevel: 'beginner' }],
  overrides: Partial<OnboardingRequest> = {},
): Promise<User> {
  const user = await signIn(app);
  const payload: OnboardingRequest = {
    name: 'Test Person',
    username: `tester${++userSeq}`,
    interests,
    goal: { title: 'Draw every day for a month', category: interests[0]!.activity },
    neverTried: null,
    ...overrides,
  };
  const res = await app.inject({ method: 'POST', url: '/v1/me/onboarding', headers: user.auth, payload });
  if (res.statusCode !== 200) throw new Error(`onboarding failed: ${res.body}`);
  return user;
}

/** A tiny valid JPEG body for upload tests. */
export const JPEG = Buffer.from(
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=',
  'base64',
);

export function multipart(file: Buffer, contentType = 'image/jpeg') {
  const boundary = '----reviva';
  const body = Buffer.concat([
    Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="p.jpg"\r\nContent-Type: ${contentType}\r\n\r\n`,
    ),
    file,
    Buffer.from(`\r\n--${boundary}--\r\n`),
  ]);
  return { payload: body, headers: { 'content-type': `multipart/form-data; boundary=${boundary}` } };
}

export async function upload(app: FastifyInstance, user: User): Promise<string> {
  const m = multipart(JPEG);
  const res = await app.inject({
    method: 'POST',
    url: '/v1/media',
    headers: { ...user.auth, ...m.headers },
    payload: m.payload,
  });
  if (res.statusCode !== 201) throw new Error(`upload failed: ${res.body}`);
  return res.json().id;
}

export async function weekQuests(app: FastifyInstance, user: User) {
  const res = await app.inject({ method: 'GET', url: '/v1/quests/week', headers: user.auth });
  return res.json() as import('../../shared/api.js').UserQuest[];
}
