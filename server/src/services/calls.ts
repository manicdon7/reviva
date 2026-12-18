import { ObjectId } from 'mongodb';
import type { CallInfo, CallMode, IceServer, Person } from '../../../shared/api.js';
import type { Collections, MessageDoc } from '../db.js';
import { avatarUrl } from '../lib/mappers.js';
import type { PushService } from './push.js';
import type { RealtimeHub } from './realtime.js';

const RING_MS = 45_000;
const MAX_CALL_MS = 3 * 60 * 60 * 1000;

type Call = {
  id: string;
  conversationId: ObjectId;
  caller: ObjectId;
  callee: ObjectId;
  mode: CallMode;
  state: 'ringing' | 'active';
  startedAt: number;
  answeredAt: number | null;
  timer: NodeJS.Timeout;
};

export type Calls = ReturnType<typeof createCalls>;

/**
 * One-to-one voice and video calls. This only introduces the two phones: it rings the other person,
 * relays the connection details (offer, answer, ICE candidates), and writes "Missed call" or the length
 * of the call into the chat. The audio and video go straight between the phones (WebRTC).
 * State is in memory, so it needs the single API instance the beta already runs on.
 */
export function createCalls(deps: { db: Collections; hub: RealtimeHub; push: PushService; clock: () => Date }) {
  const { db, hub, push, clock } = deps;
  const calls = new Map<string, Call>();

  const busy = (userId: ObjectId) =>
    [...calls.values()].some((c) => c.caller.equals(userId) || c.callee.equals(userId));
  const other = (c: Call, me: ObjectId) => (c.caller.equals(me) ? c.callee : c.caller);
  const person = async (id: ObjectId): Promise<Person> => {
    const u = await db.users.findOne({ _id: id }, { projection: { name: 1, username: 1, avatarMediaId: 1 } });
    return {
      id: id.toHexString(),
      name: u?.name ?? '',
      username: u?.username ?? null,
      avatarUrl: u ? avatarUrl(u) : null,
    };
  };

  async function chatLine(c: Call, body: string) {
    const msg: MessageDoc = {
      _id: new ObjectId(),
      conversationId: c.conversationId,
      senderId: c.caller,
      kind: 'system',
      body,
      sentAt: clock(),
    };
    await db.messages.insertOne(msg);
    await db.conversations.updateOne(
      { _id: c.conversationId },
      { $set: { lastMessage: body, lastSenderId: null, lastMessageAt: msg.sentAt } },
    );
    const sender = await db.users.findOne({ _id: c.caller }, { projection: { name: 1 } });
    for (const p of [c.caller, c.callee])
      hub.publish(p, {
        type: 'message',
        message: {
          id: msg._id.toHexString(),
          conversationId: c.conversationId.toHexString(),
          senderId: c.caller.toHexString(),
          sender: sender ? { id: c.caller.toHexString(), name: sender.name } : null,
          kind: 'system',
          body,
          sentAt: msg.sentAt.toISOString(),
          editedAt: null,
        },
      });
  }

  const label = (mode: CallMode) => (mode === 'video' ? 'video call' : 'voice call');
  const duration = (ms: number) => {
    const s = Math.max(1, Math.round(ms / 1000));
    return s >= 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${s} s`;
  };

  async function finish(c: Call, reason: 'ended' | 'declined' | 'missed' | 'busy' | 'failed') {
    if (!calls.delete(c.id)) return;
    clearTimeout(c.timer);
    for (const p of [c.caller, c.callee]) hub.publish(p, { type: 'call_ended', callId: c.id, reason });
    if (reason === 'missed') {
      await chatLine(c, `Missed ${label(c.mode)}`);
      const caller = await person(c.caller);
      if (!hub.isOnline(c.callee))
        push.notify(c.callee, {
          title: caller.name || 'Reviva',
          body: `Missed ${label(c.mode)}`,
          data: { url: `/chats/${c.conversationId.toHexString()}`, type: 'call_missed' },
          channelId: 'calls',
          priority: 'high',
        });
    } else if (reason === 'declined') {
      await chatLine(c, `${label(c.mode)[0]!.toUpperCase()}${label(c.mode).slice(1)} declined`);
    } else if (reason === 'ended' && c.answeredAt) {
      await chatLine(
        c,
        `${label(c.mode)[0]!.toUpperCase()}${label(c.mode).slice(1)}, ${duration(clock().getTime() - c.answeredAt)}`,
      );
    }
  }

  return {
    isBusy: busy,

    /** Starts ringing. Returns the call, or null if someone is already on a call. */
    async invite(caller: ObjectId, callee: ObjectId, conversationId: ObjectId, mode: CallMode): Promise<Call | null> {
      if (busy(caller) || busy(callee)) return null;
      const id = new ObjectId().toHexString();
      const call: Call = {
        id,
        conversationId,
        caller,
        callee,
        mode,
        state: 'ringing',
        startedAt: clock().getTime(),
        answeredAt: null,
        timer: setTimeout(() => void finish(call, 'missed'), RING_MS),
      };
      call.timer.unref?.();
      calls.set(id, call);

      const info: CallInfo = { id, conversationId: conversationId.toHexString(), mode, from: await person(caller) };
      hub.publish(callee, { type: 'call_ringing', call: info });
      if (!hub.isOnline(callee)) {
        const prefs = (await db.users.findOne({ _id: callee }, { projection: { notifPrefs: 1 } }))?.notifPrefs;
        if (prefs?.calls !== false)
          push.notify(callee, {
            title: info.from.name || 'Reviva',
            body: `Incoming ${label(mode)}`,
            data: { url: `/call/${id}`, type: 'call', callId: id },
            channelId: 'calls',
            priority: 'high',
          });
      }
      return call;
    },

    get: (id: string) => calls.get(id) ?? null,

    /** The call currently ringing for this person (when they open the app from the push). */
    pendingFor(userId: ObjectId) {
      return [...calls.values()].find((c) => c.callee.equals(userId) && c.state === 'ringing') ?? null;
    },

    async info(c: Call): Promise<CallInfo> {
      return { id: c.id, conversationId: c.conversationId.toHexString(), mode: c.mode, from: await person(c.caller) };
    },

    accept(c: Call, ice: IceServer[]) {
      c.state = 'active';
      c.answeredAt = clock().getTime();
      clearTimeout(c.timer);
      c.timer = setTimeout(() => void finish(c, 'ended'), MAX_CALL_MS);
      c.timer.unref?.();
      hub.publish(c.caller, { type: 'call_started', callId: c.id, ice, you: 'caller' });
    },

    /** Passes an offer, answer or ICE candidate to the other person. */
    relay(c: Call, from: ObjectId, signal: { type: 'offer' | 'answer' | 'ice'; sdp?: string; candidate?: string }) {
      const to = other(c, from);
      if (signal.type === 'ice' && signal.candidate)
        hub.publish(to, { type: 'call_ice', callId: c.id, candidate: signal.candidate });
      else if (signal.type === 'offer' && signal.sdp)
        hub.publish(to, { type: 'call_offer', callId: c.id, sdp: signal.sdp });
      else if (signal.type === 'answer' && signal.sdp)
        hub.publish(to, { type: 'call_answer', callId: c.id, sdp: signal.sdp });
    },

    finish,
    other,
    /** For tests: stop all timers. */
    reset() {
      for (const c of calls.values()) clearTimeout(c.timer);
      calls.clear();
    },
  };
}
