import { randomBytes } from 'node:crypto';
import { ObjectId } from 'mongodb';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  MAX_GROUP_MEMBERS,
  type Conversation,
  type ConversationDetail,
  type Message,
  type Person,
} from '../../../shared/api.js';
import type { ConversationDoc, MessageDoc, UserDoc } from '../db.js';
import type { Deps } from '../deps.js';
import { conflict, forbidden, notFound } from '../lib/errors.js';
import { avatarUrl } from '../lib/mappers.js';
import { objectIdString, oid, parse, trimmed } from '../lib/validate.js';
import { blockedIds, isBlocked } from '../services/safety.js';

type PersonDoc = Pick<UserDoc, '_id' | 'name' | 'username' | 'avatarMediaId'>;
const PERSON_FIELDS = { name: 1, username: 1, avatarMediaId: 1 } as const;
const pairKey = (a: ObjectId, b: ObjectId) => [a.toHexString(), b.toHexString()].sort().join(':');
const isGroup = (c: ConversationDoc) => c.kind === 'group';

const toPerson = (u: PersonDoc | undefined, fallbackId?: ObjectId): Person => ({
  id: (u?._id ?? fallbackId)?.toHexString() ?? '',
  name: u?.name ?? '',
  username: u?.username ?? null,
  avatarUrl: u ? avatarUrl(u) : null,
});

export async function chatRoutes(app: FastifyInstance, { db, hub, push, notify, clock }: Deps) {
  async function mine(me: ObjectId, id: ObjectId): Promise<ConversationDoc> {
    const conv = await db.conversations.findOne({ _id: id, participants: me });
    if (!conv) throw notFound('This chat');
    return conv;
  }
  const others = (conv: ConversationDoc, me: ObjectId) => conv.participants.filter((p) => !p.equals(me));
  const peerOf = (conv: ConversationDoc, me: ObjectId) => others(conv, me)[0] ?? me;
  const isAdmin = (conv: ConversationDoc, id: ObjectId) => (conv.adminIds ?? []).some((a) => a.equals(id));

  /** Sends an event to everyone in the chat except `except`. */
  function publishToMembers(conv: ConversationDoc, event: Parameters<typeof hub.publish>[1], except?: ObjectId) {
    for (const p of conv.participants) if (!except || !p.equals(except)) hub.publish(p, event);
  }

  async function toMessages(rows: MessageDoc[]): Promise<Message[]> {
    const ids = [...new Set(rows.map((r) => r.senderId.toHexString()))].map((i) => new ObjectId(i));
    const senders = await db.users.find({ _id: { $in: ids } }, { projection: { name: 1 } }).toArray();
    return rows.map((m) => {
      const s = senders.find((u) => u._id.equals(m.senderId));
      return {
        id: m._id.toHexString(),
        conversationId: m.conversationId.toHexString(),
        senderId: m.senderId.toHexString(),
        sender: s ? { id: s._id.toHexString(), name: s.name } : null,
        kind: m.kind ?? 'text',
        body: m.body,
        sentAt: m.sentAt.toISOString(),
        editedAt: m.editedAt ? m.editedAt.toISOString() : null,
      };
    });
  }

  /** A line in the chat that is not from a person: "Asha added Ravi". */
  async function systemMessage(conv: ConversationDoc, actor: ObjectId, body: string) {
    const msg: MessageDoc = {
      _id: new ObjectId(),
      conversationId: conv._id,
      senderId: actor,
      kind: 'system',
      body,
      sentAt: clock(),
    };
    await db.messages.insertOne(msg);
    await db.conversations.updateOne(
      { _id: conv._id },
      { $set: { lastMessage: body.slice(0, 140), lastSenderId: null, lastMessageAt: msg.sentAt } },
    );
    const [shaped] = await toMessages([msg]);
    publishToMembers(conv, { type: 'message', message: shaped! });
  }

  const nameOf = async (id: ObjectId) =>
    (await db.users.findOne({ _id: id }, { projection: { name: 1 } }))?.name || 'Someone';

  /** Whether this person wants a push of this kind (the default is yes). */
  async function wants(id: ObjectId, kind: 'messages') {
    const u = await db.users.findOne({ _id: id }, { projection: { notifPrefs: 1 } });
    return { ...DEFAULT_NOTIFICATION_SETTINGS, ...(u?.notifPrefs ?? {}) }[kind];
  }

  // --- Starting chats ----------------------------------------------------------------------------------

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
          kind: 'direct' as const,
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

  /** A group chat: a name and 2 to 29 other people. The person who makes it is its admin. */
  app.post('/groups', { config: { rateLimit: { max: 20, timeWindow: '1 hour' } } }, async (req, reply) => {
    const body = parse(
      z.object({
        name: trimmed(2, 40),
        memberIds: z
          .array(objectIdString)
          .min(1)
          .max(MAX_GROUP_MEMBERS - 1),
      }),
      req.body,
    );
    const ids = [...new Set(body.memberIds)].map((i) => new ObjectId(i)).filter((i) => !i.equals(req.userId));
    if (ids.length === 0) throw conflict('Pick at least one other person.');
    const found = await db.users.find({ _id: { $in: ids }, onboarded: true }, { projection: { _id: 1 } }).toArray();
    if (found.length !== ids.length) throw notFound('One of those people');
    const blocked = await blockedIds(db, req.userId);
    if (ids.some((i) => blocked.some((b) => b.equals(i)))) throw forbidden('You cannot add one of those people.');

    const now = clock();
    const conv: ConversationDoc = {
      _id: new ObjectId(),
      kind: 'group',
      name: body.name,
      participants: [req.userId, ...ids],
      adminIds: [req.userId],
      lastMessage: null,
      lastSenderId: null,
      lastMessageAt: now,
      lastReadAt: {},
      createdAt: now,
    };
    await db.conversations.insertOne(conv);
    await systemMessage(conv, req.userId, `${await nameOf(req.userId)} created the group`);
    for (const id of ids)
      notify.emit(id, {
        type: 'group_added',
        actorId: req.userId,
        subject: body.name,
        url: `/chats/${conv._id.toHexString()}`,
      });
    return reply.status(201).send({ id: conv._id.toHexString() });
  });

  // --- Lists and details -------------------------------------------------------------------------------

  app.get('/conversations', async (req): Promise<Conversation[]> => {
    const me = req.userId;
    const convs = await db.conversations.find({ participants: me }).sort({ lastMessageAt: -1 }).limit(100).toArray();
    const people = await db.users
      .find({ _id: { $in: convs.flatMap((c) => (isGroup(c) ? [] : [peerOf(c, me)])) } }, { projection: PERSON_FIELDS })
      .toArray();
    const blocked = new Set((await blockedIds(db, me)).map((b) => b.toHexString()));
    return convs
      .filter((c) => isGroup(c) || !blocked.has(peerOf(c, me).toHexString()))
      .map((c) => {
        const readAt = c.lastReadAt[me.toHexString()] ?? new Date(0);
        const peerId = peerOf(c, me);
        return {
          id: c._id.toHexString(),
          kind: isGroup(c) ? ('group' as const) : ('direct' as const),
          peer: toPerson(
            people.find((p) => p._id.equals(peerId)),
            peerId,
          ),
          name: isGroup(c) ? (c.name ?? 'Group') : null,
          memberCount: c.participants.length,
          lastMessage: c.lastMessage,
          lastMessageAt: c.lastMessageAt.toISOString(),
          unread: !!c.lastSenderId && !c.lastSenderId.equals(me) && c.lastMessageAt > readAt,
          muted: (c.mutedBy ?? []).some((m) => m.equals(me)),
        };
      });
  });

  app.get<{ Params: { id: string } }>('/conversations/:id', async (req): Promise<ConversationDetail> => {
    const conv = await mine(req.userId, oid(req.params.id, 'This chat'));
    const members = await db.users.find({ _id: { $in: conv.participants } }, { projection: PERSON_FIELDS }).toArray();
    const peerId = peerOf(conv, req.userId);
    const read = conv.lastReadAt[peerId.toHexString()];
    return {
      id: conv._id.toHexString(),
      kind: isGroup(conv) ? 'group' : 'direct',
      name: isGroup(conv) ? (conv.name ?? 'Group') : null,
      peer: toPerson(
        members.find((m) => m._id.equals(peerId)),
        peerId,
      ),
      members: conv.participants.map((id) => ({
        ...toPerson(
          members.find((m) => m._id.equals(id)),
          id,
        ),
        admin: isAdmin(conv, id),
      })),
      muted: (conv.mutedBy ?? []).some((m) => m.equals(req.userId)),
      peerReadAt: !isGroup(conv) && read ? read.toISOString() : null,
    };
  });

  // --- Group management --------------------------------------------------------------------------------

  async function adminGroup(me: ObjectId, id: ObjectId) {
    const conv = await mine(me, id);
    if (!isGroup(conv)) throw conflict('This is not a group.');
    return conv;
  }

  app.patch<{ Params: { id: string } }>('/conversations/:id', async (req, reply) => {
    const conv = await adminGroup(req.userId, oid(req.params.id, 'This group'));
    if (!isAdmin(conv, req.userId)) throw forbidden('Only a group admin can rename it.');
    const { name } = parse(z.object({ name: trimmed(2, 40) }), req.body);
    await db.conversations.updateOne({ _id: conv._id }, { $set: { name } });
    await systemMessage({ ...conv, name }, req.userId, `${await nameOf(req.userId)} renamed the group to ${name}`);
    return reply.status(204).send();
  });

  app.post<{ Params: { id: string } }>('/conversations/:id/members', async (req, reply) => {
    const conv = await adminGroup(req.userId, oid(req.params.id, 'This group'));
    if (!isAdmin(conv, req.userId)) throw forbidden('Only a group admin can add people.');
    const { userIds } = parse(z.object({ userIds: z.array(objectIdString).min(1).max(20) }), req.body);
    const wanted = [...new Set(userIds)]
      .map((i) => new ObjectId(i))
      .filter((i) => !conv.participants.some((p) => p.equals(i)));
    if (conv.participants.length + wanted.length > MAX_GROUP_MEMBERS)
      throw conflict(`A group can have up to ${MAX_GROUP_MEMBERS} people.`, 'group_full');
    const users = await db.users.find({ _id: { $in: wanted }, onboarded: true }, { projection: { name: 1 } }).toArray();
    const blocked = await blockedIds(db, req.userId);
    const adding = users.filter((u) => !blocked.some((b) => b.equals(u._id)));
    if (adding.length === 0) throw conflict('There is no one to add.');
    await db.conversations.updateOne(
      { _id: conv._id },
      { $addToSet: { participants: { $each: adding.map((u) => u._id) } } },
    );
    const fresh = { ...conv, participants: [...conv.participants, ...adding.map((u) => u._id)] };
    await systemMessage(fresh, req.userId, `${await nameOf(req.userId)} added ${adding.map((u) => u.name).join(', ')}`);
    for (const u of adding)
      notify.emit(u._id, {
        type: 'group_added',
        actorId: req.userId,
        subject: conv.name ?? 'a group',
        url: `/chats/${conv._id.toHexString()}`,
      });
    return reply.status(204).send();
  });

  /** An admin removes someone, or anyone leaves (the oldest member becomes admin if the last admin goes). */
  app.delete<{ Params: { id: string; userId: string } }>('/conversations/:id/members/:userId', async (req, reply) => {
    const conv = await adminGroup(req.userId, oid(req.params.id, 'This group'));
    const target = oid(req.params.userId, 'This person');
    const self = target.equals(req.userId);
    if (!self && !isAdmin(conv, req.userId)) throw forbidden('Only a group admin can remove people.');
    if (!conv.participants.some((p) => p.equals(target))) throw notFound('This person');

    const remaining = conv.participants.filter((p) => !p.equals(target));
    if (remaining.length === 0) {
      await db.messages.deleteMany({ conversationId: conv._id });
      await db.conversations.deleteOne({ _id: conv._id });
      return reply.status(204).send();
    }
    let admins = (conv.adminIds ?? []).filter((a) => !a.equals(target));
    if (admins.length === 0) admins = [remaining[0]!];
    await db.conversations.updateOne(
      { _id: conv._id },
      { $set: { participants: remaining, adminIds: admins }, $pull: { mutedBy: target } },
    );
    const who = await nameOf(target);
    await systemMessage(
      { ...conv, participants: remaining },
      req.userId,
      self ? `${who} left` : `${await nameOf(req.userId)} removed ${who}`,
    );
    hub.publish(target, { type: 'message_deleted', conversationId: conv._id.toHexString(), messageId: '' });
    return reply.status(204).send();
  });

  // --- Invite links ------------------------------------------------------------------------------------

  /** The group's invite code, made on first use. Admins only. Sharing the link lets anyone join. */
  app.post<{ Params: { id: string } }>('/conversations/:id/invite', async (req) => {
    const conv = await adminGroup(req.userId, oid(req.params.id, 'This group'));
    if (!isAdmin(conv, req.userId)) throw forbidden('Only a group admin can make an invite link.');
    if (conv.inviteCode) return { code: conv.inviteCode };
    const code = randomBytes(8)
      .toString('base64url')
      .replace(/[^A-Za-z0-9]/g, 'x')
      .slice(0, 10);
    await db.conversations.updateOne({ _id: conv._id }, { $set: { inviteCode: code } });
    return { code };
  });

  /** Throws the old link away: it stops working and a new one can be made. */
  app.delete<{ Params: { id: string } }>('/conversations/:id/invite', async (req, reply) => {
    const conv = await adminGroup(req.userId, oid(req.params.id, 'This group'));
    if (!isAdmin(conv, req.userId)) throw forbidden('Only a group admin can reset the invite link.');
    await db.conversations.updateOne({ _id: conv._id }, { $unset: { inviteCode: '' } });
    return reply.status(204).send();
  });

  app.get<{ Params: { code: string } }>('/invites/:code', async (req) => {
    const conv = await db.conversations.findOne({ inviteCode: req.params.code, kind: 'group' });
    if (!conv) throw notFound('This invite');
    return {
      id: conv._id.toHexString(),
      name: conv.name ?? 'Group',
      memberCount: conv.participants.length,
      member: conv.participants.some((p) => p.equals(req.userId)),
    };
  });

  app.post<{ Params: { code: string } }>('/invites/:code/join', async (req) => {
    const conv = await db.conversations.findOne({ inviteCode: req.params.code, kind: 'group' });
    if (!conv) throw notFound('This invite');
    if (conv.participants.some((p) => p.equals(req.userId))) return { id: conv._id.toHexString() };
    if (conv.participants.length >= MAX_GROUP_MEMBERS)
      throw conflict(`This group is full (${MAX_GROUP_MEMBERS} people).`, 'group_full');
    const blocked = await blockedIds(db, req.userId);
    if (conv.participants.some((p) => blocked.some((b) => b.equals(p)))) throw forbidden('You cannot join this group.');
    await db.conversations.updateOne({ _id: conv._id }, { $addToSet: { participants: req.userId } });
    await systemMessage(
      { ...conv, participants: [...conv.participants, req.userId] },
      req.userId,
      `${await nameOf(req.userId)} joined with an invite link`,
    );
    return { id: conv._id.toHexString() };
  });

  app.put<{ Params: { id: string } }>('/conversations/:id/mute', async (req, reply) => {
    const conv = await mine(req.userId, oid(req.params.id, 'This chat'));
    await db.conversations.updateOne({ _id: conv._id }, { $addToSet: { mutedBy: req.userId } });
    return reply.status(204).send();
  });
  app.delete<{ Params: { id: string } }>('/conversations/:id/mute', async (req, reply) => {
    const conv = await mine(req.userId, oid(req.params.id, 'This chat'));
    await db.conversations.updateOne({ _id: conv._id }, { $pull: { mutedBy: req.userId } });
    return reply.status(204).send();
  });

  // --- Messages ----------------------------------------------------------------------------------------

  app.get<{ Params: { id: string }; Querystring: { before?: string } }>('/conversations/:id/messages', async (req) => {
    const conv = await mine(req.userId, oid(req.params.id, 'This chat'));
    const before = req.query.before ? parse(z.iso.datetime(), req.query.before) : null;
    const blocked = isGroup(conv) ? await blockedIds(db, req.userId) : [];
    const rows = await db.messages
      .find({
        conversationId: conv._id,
        ...(blocked.length ? { senderId: { $nin: blocked } } : {}),
        ...(before ? { sentAt: { $lt: new Date(before) } } : {}),
      })
      .sort({ sentAt: -1, _id: -1 })
      .limit(50)
      .toArray();
    return toMessages(rows.reverse());
  });

  app.post<{ Params: { id: string } }>(
    '/conversations/:id/messages',
    { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const conv = await mine(req.userId, oid(req.params.id, 'This chat'));
      if (!isGroup(conv) && (await isBlocked(db, req.userId, peerOf(conv, req.userId))))
        throw forbidden('You cannot message this person.');
      const { body } = parse(z.object({ body: trimmed(1, 2000) }), req.body);

      const msg: MessageDoc = {
        _id: new ObjectId(),
        conversationId: conv._id,
        senderId: req.userId,
        kind: 'text',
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

      const [shaped] = await toMessages([msg]);
      publishToMembers(conv, { type: 'message', message: shaped! });
      const sender = shaped!.sender?.name || 'New message';
      for (const member of others(conv, req.userId)) {
        if (hub.isOnline(member)) continue;
        if ((conv.mutedBy ?? []).some((m) => m.equals(member))) continue;
        if (!(await wants(member, 'messages'))) continue;
        push.notify(member, {
          title: isGroup(conv) ? (conv.name ?? 'Group') : sender,
          body: (isGroup(conv) ? `${sender}: ` : '') + body.slice(0, 120),
          data: { url: `/chats/${conv._id.toHexString()}`, type: 'message' },
          channelId: 'messages',
          priority: 'high',
        });
      }
      return reply.status(201).send(shaped);
    },
  );

  /** Fix a typo in a message you sent. Everyone in the chat sees it update, marked as edited. */
  app.patch<{ Params: { id: string } }>('/messages/:id', async (req) => {
    const { body } = parse(z.object({ body: trimmed(1, 2000) }), req.body);
    const msg = await db.messages.findOneAndUpdate(
      { _id: oid(req.params.id, 'This message'), senderId: req.userId, kind: { $ne: 'system' } },
      { $set: { body, editedAt: clock() } },
      { returnDocument: 'after' },
    );
    if (!msg) throw notFound('This message');
    const conv = await mine(req.userId, msg.conversationId);
    if (!isGroup(conv) && (await isBlocked(db, req.userId, peerOf(conv, req.userId))))
      throw forbidden('You cannot message this person.');
    const last = await db.messages.find({ conversationId: conv._id }).sort({ sentAt: -1, _id: -1 }).limit(1).next();
    if (last?._id.equals(msg._id))
      await db.conversations.updateOne({ _id: conv._id }, { $set: { lastMessage: body.slice(0, 140) } });
    const [shaped] = await toMessages([msg]);
    publishToMembers(conv, { type: 'message_updated', message: shaped! });
    return shaped;
  });

  /** Unsend a message you sent. It disappears for everyone in the chat. */
  app.delete<{ Params: { id: string } }>('/messages/:id', async (req, reply) => {
    const msg = await db.messages.findOneAndDelete({
      _id: oid(req.params.id, 'This message'),
      senderId: req.userId,
      kind: { $ne: 'system' },
    });
    if (!msg) throw notFound('This message');
    const conv = await mine(req.userId, msg.conversationId);
    const last = await db.messages.find({ conversationId: conv._id }).sort({ sentAt: -1, _id: -1 }).limit(1).next();
    await db.conversations.updateOne(
      { _id: conv._id },
      last
        ? {
            $set: {
              lastMessage: last.body.slice(0, 140),
              lastSenderId: last.kind === 'system' ? null : last.senderId,
              lastMessageAt: last.sentAt,
            },
          }
        : { $set: { lastMessage: null, lastSenderId: null } },
    );
    publishToMembers(conv, {
      type: 'message_deleted',
      conversationId: conv._id.toHexString(),
      messageId: msg._id.toHexString(),
    });
    return reply.status(204).send();
  });

  app.post<{ Params: { id: string } }>('/conversations/:id/read', async (req, reply) => {
    const conv = await mine(req.userId, oid(req.params.id, 'This chat'));
    const at = clock();
    await db.conversations.updateOne({ _id: conv._id }, { $set: { [`lastReadAt.${req.userId.toHexString()}`]: at } });
    publishToMembers(
      conv,
      { type: 'read', conversationId: conv._id.toHexString(), userId: req.userId.toHexString(), at: at.toISOString() },
      req.userId,
    );
    return reply.status(204).send();
  });

  /** Typing indicator: "Asha is typing", sent over the socket (see routes/ws.ts). */
  app.decorate('typing', async (userId: ObjectId, conversationId: string) => {
    if (!ObjectId.isValid(conversationId)) return;
    const conv = await db.conversations.findOne({ _id: new ObjectId(conversationId), participants: userId });
    if (conv) publishToMembers(conv, { type: 'typing', conversationId, userId: userId.toHexString() }, userId);
  });
}

declare module 'fastify' {
  interface FastifyInstance {
    typing: (userId: ObjectId, conversationId: string) => Promise<void>;
  }
}
