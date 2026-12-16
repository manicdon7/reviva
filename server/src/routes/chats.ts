import { ObjectId } from 'mongodb';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Conversation, Message } from '../../../shared/api.js';
import type { ConversationDoc, MessageDoc } from '../db.js';
import type { Deps } from '../deps.js';
import { forbidden, notFound } from '../lib/errors.js';
import { avatarUrl } from '../lib/mappers.js';
import { objectIdString, oid, parse, trimmed } from '../lib/validate.js';
import { isBlocked } from '../services/safety.js';

const toMessage = (m: MessageDoc): Message => ({
  id: m._id.toHexString(),
  conversationId: m.conversationId.toHexString(),
  senderId: m.senderId.toHexString(),
  body: m.body,
  sentAt: m.sentAt.toISOString(),
  editedAt: m.editedAt ? m.editedAt.toISOString() : null,
});

const pairKey = (a: ObjectId, b: ObjectId) => [a.toHexString(), b.toHexString()].sort().join(':');

export async function chatRoutes(app: FastifyInstance, { db, hub, push, clock }: Deps) {
  async function mine(me: ObjectId, id: ObjectId): Promise<ConversationDoc> {
    const conv = await db.conversations.findOne({ _id: id, participants: me });
    if (!conv) throw notFound('This chat');
    return conv;
  }
  const peerOf = (conv: ConversationDoc, me: ObjectId) => conv.participants.find((p) => !p.equals(me)) ?? me;

  /** "I'm into this too": find or create the 1:1 chat with someone. */
  app.post('/conversations', async (req) => {
    const other = new ObjectId(parse(z.object({ userId: objectIdString }), req.body).userId);
    if (other.equals(req.userId)) throw forbidden('You cannot message yourself.');
    const exists = await db.users.countDocuments({ _id: other, onboarded: true }, { limit: 1 });
    if (!exists || (await isBlocked(db, req.userId, other))) throw forbidden('You cannot message this person.');

    const now = clock();
    const conv = await db.conversations.findOneAndUpdate(
      { pairKey: pairKey(req.userId, other) },
      {
        $setOnInsert: {
          _id: new ObjectId(),
          participants: [req.userId, other],
          lastMessage: null,
          lastSenderId: null,
          lastMessageAt: now,
          lastReadAt: {}, // set when someone opens the chat
          createdAt: now,
        },
      },
      { upsert: true, returnDocument: 'after' },
    );
    return { id: conv!._id.toHexString() };
  });

  app.get('/conversations', async (req): Promise<Conversation[]> => {
    const me = req.userId;
    const convs = await db.conversations.find({ participants: me }).sort({ lastMessageAt: -1 }).limit(100).toArray();
    const peers = await db.users
      .find(
        { _id: { $in: convs.map((c) => peerOf(c, me)) } },
        { projection: { name: 1, username: 1, avatarMediaId: 1 } },
      )
      .toArray();
    const blocked = new Set(
      (await db.blocks.find({ $or: [{ blockerId: me }, { blockedId: me }] }).toArray()).map((b) =>
        (b.blockerId.equals(me) ? b.blockedId : b.blockerId).toHexString(),
      ),
    );
    return convs
      .filter((c) => !blocked.has(peerOf(c, me).toHexString()))
      .map((c) => {
        const peer = peers.find((p) => p._id.equals(peerOf(c, me)));
        const readAt = c.lastReadAt[me.toHexString()] ?? new Date(0);
        return {
          id: c._id.toHexString(),
          peer: {
            id: peerOf(c, me).toHexString(),
            name: peer?.name ?? '',
            username: peer?.username ?? null,
            avatarUrl: peer ? avatarUrl(peer) : null,
          },
          lastMessage: c.lastMessage,
          lastMessageAt: c.lastMessageAt.toISOString(),
          unread: !!c.lastSenderId && !c.lastSenderId.equals(me) && c.lastMessageAt > readAt,
        };
      });
  });

  app.get<{ Params: { id: string } }>('/conversations/:id', async (req) => {
    const conv = await mine(req.userId, oid(req.params.id, 'This chat'));
    const peerId = peerOf(conv, req.userId);
    const peer = await db.users.findOne({ _id: peerId }, { projection: { name: 1, username: 1, avatarMediaId: 1 } });
    return {
      id: conv._id.toHexString(),
      peer: {
        id: peerId.toHexString(),
        name: peer?.name ?? '',
        username: peer?.username ?? null,
        avatarUrl: peer ? avatarUrl(peer) : null,
      },
    };
  });

  app.get<{ Params: { id: string }; Querystring: { before?: string } }>('/conversations/:id/messages', async (req) => {
    const conv = await mine(req.userId, oid(req.params.id, 'This chat'));
    const before = req.query.before ? parse(z.iso.datetime(), req.query.before) : null;
    const rows = await db.messages
      .find({ conversationId: conv._id, ...(before ? { sentAt: { $lt: new Date(before) } } : {}) })
      .sort({ sentAt: -1 })
      .limit(50)
      .toArray();
    return rows.reverse().map(toMessage);
  });

  app.post<{ Params: { id: string } }>(
    '/conversations/:id/messages',
    { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const conv = await mine(req.userId, oid(req.params.id, 'This chat'));
      const peer = peerOf(conv, req.userId);
      if (await isBlocked(db, req.userId, peer)) throw forbidden('You cannot message this person.');
      const { body } = parse(z.object({ body: trimmed(1, 2000) }), req.body);

      const msg: MessageDoc = {
        _id: new ObjectId(),
        conversationId: conv._id,
        senderId: req.userId,
        body,
        sentAt: clock(),
      };
      await db.messages.insertOne(msg);
      await db.conversations.updateOne(
        { _id: conv._id },
        {
          $set: {
            lastMessage: body.slice(0, 140),
            lastSenderId: req.userId,
            lastMessageAt: msg.sentAt,
            [`lastReadAt.${req.userId.toHexString()}`]: msg.sentAt,
          },
        },
      );

      const event = { type: 'message' as const, message: toMessage(msg) };
      hub.publish(req.userId, event);
      hub.publish(peer, event);
      if (!hub.isOnline(peer)) {
        const sender = await db.users.findOne({ _id: req.userId }, { projection: { name: 1 } });
        push.notify(peer, {
          title: sender?.name || 'New message',
          body: body.slice(0, 120),
          data: { url: `/chats/${conv._id.toHexString()}` },
        });
      }
      return reply.status(201).send(event.message);
    },
  );

  /** Fix a typo in a message you sent. Both people see it update, marked as edited. */
  app.patch<{ Params: { id: string } }>('/messages/:id', async (req) => {
    const { body } = parse(z.object({ body: trimmed(1, 2000) }), req.body);
    const msg = await db.messages.findOneAndUpdate(
      { _id: oid(req.params.id, 'This message'), senderId: req.userId },
      { $set: { body, editedAt: clock() } },
      { returnDocument: 'after' },
    );
    if (!msg) throw notFound('This message');
    const conv = await mine(req.userId, msg.conversationId);
    if (await isBlocked(db, req.userId, peerOf(conv, req.userId))) throw forbidden('You cannot message this person.');
    const last = await db.messages.find({ conversationId: conv._id }).sort({ sentAt: -1, _id: -1 }).limit(1).next();
    if (last?._id.equals(msg._id))
      await db.conversations.updateOne({ _id: conv._id }, { $set: { lastMessage: body.slice(0, 140) } });
    const event = { type: 'message_updated' as const, message: toMessage(msg) };
    hub.publish(req.userId, event);
    hub.publish(peerOf(conv, req.userId), event);
    return event.message;
  });

  /** Unsend a message you sent. It disappears for both people. */
  app.delete<{ Params: { id: string } }>('/messages/:id', async (req, reply) => {
    const msg = await db.messages.findOneAndDelete({
      _id: oid(req.params.id, 'This message'),
      senderId: req.userId,
    });
    if (!msg) throw notFound('This message');
    const conv = await mine(req.userId, msg.conversationId);
    const last = await db.messages.find({ conversationId: conv._id }).sort({ sentAt: -1, _id: -1 }).limit(1).next();
    await db.conversations.updateOne(
      { _id: conv._id },
      last
        ? { $set: { lastMessage: last.body.slice(0, 140), lastSenderId: last.senderId, lastMessageAt: last.sentAt } }
        : { $set: { lastMessage: null, lastSenderId: null } },
    );
    const event = {
      type: 'message_deleted' as const,
      conversationId: conv._id.toHexString(),
      messageId: msg._id.toHexString(),
    };
    hub.publish(req.userId, event);
    hub.publish(peerOf(conv, req.userId), event);
    return reply.status(204).send();
  });

  app.post<{ Params: { id: string } }>('/conversations/:id/read', async (req, reply) => {
    const conv = await mine(req.userId, oid(req.params.id, 'This chat'));
    await db.conversations.updateOne(
      { _id: conv._id },
      { $set: { [`lastReadAt.${req.userId.toHexString()}`]: clock() } },
    );
    return reply.status(204).send();
  });

  /** Live events. Authenticated by the access token in the query string (the auth hook accepts it). */
  app.get('/ws', { websocket: true }, (socket, req) => {
    hub.add(req.userId, socket);
    socket.on('message', () => {}); // the client only listens; ignore anything it sends
  });
}
