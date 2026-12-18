import { ObjectId } from 'mongodb';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { CallInfo, IceServer } from '../../../shared/api.js';
import type { Deps } from '../deps.js';
import { conflict, forbidden, notFound } from '../lib/errors.js';
import { objectIdString, oid, parse } from '../lib/validate.js';
import { isBlocked } from '../services/safety.js';

const startBody = z.object({ conversationId: objectIdString, mode: z.enum(['voice', 'video']) });
const signalBody = z.discriminatedUnion('type', [
  z.object({ type: z.literal('offer'), sdp: z.string().min(10).max(20_000) }),
  z.object({ type: z.literal('answer'), sdp: z.string().min(10).max(20_000) }),
  z.object({ type: z.literal('ice'), candidate: z.string().min(2).max(4_000) }),
]);

/** Voice and video calls between two people in a direct chat. See services/calls.ts. */
export async function callRoutes(app: FastifyInstance, { db, calls, ice }: Deps) {
  const mineCall = (id: string, me: ObjectId) => {
    const call = calls.get(id);
    if (!call || (!call.caller.equals(me) && !call.callee.equals(me))) throw notFound('This call');
    return call;
  };

  /** The servers to connect through (STUN, and a TURN relay when one is set up). */
  app.get('/calls/ice', async (): Promise<{ iceServers: IceServer[] }> => ({ iceServers: await ice() }));

  app.post('/calls', { config: { rateLimit: { max: 20, timeWindow: '10 minutes' } } }, async (req, reply) => {
    const body = parse(startBody, req.body);
    const conv = await db.conversations.findOne({ _id: new ObjectId(body.conversationId), participants: req.userId });
    if (!conv || conv.kind === 'group') throw notFound('This chat');
    const callee = conv.participants.find((p) => !p.equals(req.userId));
    if (!callee) throw notFound('This chat');
    if (await isBlocked(db, req.userId, callee)) throw forbidden('You cannot call this person.');
    const call = await calls.invite(req.userId, callee, conv._id, body.mode);
    if (!call) throw conflict('One of you is already on a call.', 'busy');
    return reply.status(201).send({ callId: call.id, iceServers: await ice() });
  });

  /** Who is calling me right now (used when the app is opened from the incoming-call push). */
  app.get('/calls/pending', async (req): Promise<{ call: CallInfo | null }> => {
    const call = calls.pendingFor(req.userId);
    return { call: call ? await calls.info(call) : null };
  });

  app.post<{ Params: { id: string } }>('/calls/:id/accept', async (req) => {
    const call = mineCall(req.params.id, req.userId);
    if (!call.callee.equals(req.userId) || call.state !== 'ringing') throw conflict('This call cannot be answered.');
    const servers = await ice();
    calls.accept(call, servers);
    return { iceServers: servers, mode: call.mode };
  });

  app.post<{ Params: { id: string } }>('/calls/:id/decline', async (req, reply) => {
    const call = mineCall(req.params.id, req.userId);
    // The caller "declining" is hanging up before an answer: not a decline, a cancel.
    await calls.finish(call, call.callee.equals(req.userId) ? 'declined' : 'ended');
    return reply.status(204).send();
  });

  app.post<{ Params: { id: string } }>('/calls/:id/end', async (req, reply) => {
    const call = mineCall(req.params.id, req.userId);
    await calls.finish(call, call.state === 'ringing' && call.caller.equals(req.userId) ? 'missed' : 'ended');
    return reply.status(204).send();
  });

  /** The offer, answer and ICE candidates the two phones exchange to find each other. */
  app.post<{ Params: { id: string } }>(
    '/calls/:id/signal',
    { config: { rateLimit: { max: 600, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const call = mineCall(req.params.id, req.userId);
      calls.relay(call, req.userId, parse(signalBody, req.body));
      return reply.status(204).send();
    },
  );
}
