import type { FastifyBaseLogger } from 'fastify';
import type { ObjectId } from 'mongodb';
import type { Collections } from '../db.js';

export type PushMessage = {
  title: string;
  body: string;
  data?: Record<string, string>;
  /** Android notification channel (messages, calls, social, quests, friends). */
  channelId?: string;
  /** "high" wakes the phone right away; used for messages and calls. */
  priority?: 'default' | 'high';
};

export interface PushService {
  /** Fire and forget: never throws, never blocks the request. */
  notify(userId: ObjectId, message: PushMessage): void;
}

/** Sends through the Expo push service, and drops tokens for uninstalled apps. */
export function expoPush(db: Collections, log: FastifyBaseLogger, accessToken: string | null): PushService {
  async function send(userId: ObjectId, message: PushMessage) {
    const tokens = await db.pushTokens.find({ userId }).toArray();
    if (tokens.length === 0) return;
    const res = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify(tokens.map((t) => ({ to: t.token, sound: 'default', priority: 'high', ...message }))),
    });
    if (!res.ok) throw new Error(`Expo push ${res.status}`);
    const body = (await res.json()) as { data?: { status: string; details?: { error?: string } }[] };
    const dead = (body.data ?? [])
      .map((r, i) => (r.details?.error === 'DeviceNotRegistered' ? tokens[i]?.token : null))
      .filter((t): t is string => !!t);
    if (dead.length) await db.pushTokens.deleteMany({ token: { $in: dead } });
  }

  return {
    notify(userId, message) {
      send(userId, message).catch((err) => log.warn({ err }, 'push failed'));
    },
  };
}

export const noopPush: PushService = { notify() {} };
