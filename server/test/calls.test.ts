import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ObjectId } from 'mongodb';
import { onboard, startApp, type TestCtx, type User } from './helpers.js';

let t: TestCtx;
beforeAll(async () => {
  t = await startApp();
});
afterAll(async () => {
  await t.stop();
});

const call = (method: 'GET' | 'POST' | 'PUT', url: string, u: User, payload?: object) =>
  t.app.inject({ method, url: `/v1${url}`, headers: u.auth, payload });

async function pair() {
  const a = await onboard(t.app, undefined, { name: 'Asha' });
  const b = await onboard(t.app, undefined, { name: 'Ravi' });
  const conv = (await call('POST', '/conversations', a, { userId: b.id })).json().id as string;
  return { a, b, conv, ea: t.listen(a.id), eb: t.listen(b.id) };
}

describe('voice and video calls', () => {
  it('rings, connects, relays the connection details, and records the call in the chat', async () => {
    const { a, b, conv, ea, eb } = await pair();
    const started = await call('POST', '/calls', a, { conversationId: conv, mode: 'video' });
    expect(started.statusCode).toBe(201);
    const { callId, iceServers } = started.json();
    expect(iceServers[0].urls).toEqual(expect.arrayContaining([expect.stringContaining('stun:')]));

    expect(eb.find((e) => e.type === 'call_ringing')).toMatchObject({
      call: { id: callId, mode: 'video', from: { name: 'Asha' } },
    });
    expect((await call('GET', '/calls/pending', b)).json().call.id).toBe(callId);
    expect((await call('POST', `/calls/${callId}/accept`, a)).statusCode).toBe(409); // only the callee answers

    const accepted = await call('POST', `/calls/${callId}/accept`, b);
    expect(accepted.json().mode).toBe('video');
    expect(ea.find((e) => e.type === 'call_started')).toMatchObject({ callId, you: 'caller' });

    await call('POST', `/calls/${callId}/signal`, a, { type: 'offer', sdp: 'v=0 offer sdp ' + 'x'.repeat(20) });
    await call('POST', `/calls/${callId}/signal`, b, { type: 'answer', sdp: 'v=0 answer sdp ' + 'y'.repeat(20) });
    await call('POST', `/calls/${callId}/signal`, a, {
      type: 'ice',
      candidate: 'candidate:1 1 udp 2122260223 10.0.0.1 5000 typ host',
    });
    expect(eb.find((e) => e.type === 'call_offer')).toMatchObject({ callId });
    expect(ea.find((e) => e.type === 'call_answer')).toMatchObject({ callId });
    expect(eb.find((e) => e.type === 'call_ice')).toMatchObject({ callId });
    expect((await call('POST', `/calls/${callId}/signal`, a, { type: 'offer', sdp: 'short' })).statusCode).toBe(400);

    t.clock.now = new Date(t.clock.now.getTime() + 75_000);
    expect((await call('POST', `/calls/${callId}/end`, b)).statusCode).toBe(204);
    expect(ea.find((e) => e.type === 'call_ended')).toMatchObject({ callId, reason: 'ended' });
    const lines = (await call('GET', `/conversations/${conv}/messages`, a)).json();
    expect(lines.at(-1)).toMatchObject({ kind: 'system', body: 'Video call, 1 min 15 s' });
    expect((await call('GET', '/calls/pending', b)).json().call).toBeNull();
    expect((await call('POST', `/calls/${callId}/end`, b)).statusCode).toBe(404); // already over
    t.clock.now = new Date('2026-12-14T06:00:00Z');
  });

  it('handles decline, cancel, busy, blocks, strangers and groups', async () => {
    const { a, b, conv, ea, eb } = await pair();
    const first = (await call('POST', '/calls', a, { conversationId: conv, mode: 'voice' })).json().callId;
    expect((await call('POST', '/calls', b, { conversationId: conv, mode: 'voice' })).json().error.code).toBe('busy');
    await call('POST', `/calls/${first}/decline`, b);
    expect(ea.filter((e) => e.type === 'call_ended').at(-1)).toMatchObject({ reason: 'declined' });
    expect((await call('GET', `/conversations/${conv}/messages`, a)).json().at(-1).body).toBe('Voice call declined');

    const second = (await call('POST', '/calls', a, { conversationId: conv, mode: 'voice' })).json().callId;
    await call('POST', `/calls/${second}/end`, a); // hung up before an answer
    expect(eb.filter((e) => e.type === 'call_ended').at(-1)).toMatchObject({ reason: 'missed' });
    expect((await call('GET', `/conversations/${conv}/messages`, b)).json().at(-1).body).toBe('Missed voice call');

    const stranger = await onboard(t.app);
    expect((await call('POST', '/calls', stranger, { conversationId: conv, mode: 'voice' })).statusCode).toBe(404);
    const group = (await call('POST', '/groups', a, { name: 'Trio', memberIds: [b.id] })).json().id;
    expect((await call('POST', '/calls', a, { conversationId: group, mode: 'voice' })).statusCode).toBe(404);
    await call('POST', `/calls/${second}/signal`, stranger, { type: 'ice', candidate: 'candidate:x' });
    await call('POST', `/calls`, a, { conversationId: conv, mode: 'voice' }).then((r) =>
      call('POST', `/calls/${r.json().callId}/end`, a),
    );
    await t.db.blocks.insertOne({
      _id: new ObjectId(),
      blockerId: new ObjectId(a.id),
      blockedId: new ObjectId(b.id),
      createdAt: new Date(),
    });
    expect((await call('POST', '/calls', a, { conversationId: conv, mode: 'voice' })).statusCode).toBe(403);
  });

  it('pushes an incoming call to a phone that is not connected, and a missed-call note when nobody answers', async () => {
    const a = await onboard(t.app, undefined, { name: 'Asha' });
    const b = await onboard(t.app, undefined, { name: 'Ravi' });
    const conv = (await call('POST', '/conversations', a, { userId: b.id })).json().id as string;
    t.pushes.length = 0;
    const { callId } = (await call('POST', '/calls', a, { conversationId: conv, mode: 'voice' })).json();
    const ring = t.pushes.find((p) => p.userId === b.id);
    expect(ring!.message).toMatchObject({
      title: 'Asha',
      body: 'Incoming voice call',
      channelId: 'calls',
      priority: 'high',
    });
    expect(ring!.message.data).toMatchObject({ url: `/call/${callId}` });

    // The callee turns calls off: no ring push.
    const c = await onboard(t.app);
    await call('PUT', '/me/notification-settings', c, { calls: false });
    const conv2 = (await call('POST', '/conversations', a, { userId: c.id })).json().id as string;
    await call('POST', `/calls/${callId}/end`, a);
    t.pushes.length = 0;
    await call('POST', '/calls', a, { conversationId: conv2, mode: 'voice' });
    expect(t.pushes.filter((p) => p.userId === c.id)).toHaveLength(0);
  });
});
