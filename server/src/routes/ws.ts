import type { FastifyInstance } from 'fastify';
import type { Deps } from '../deps.js';

/**
 * Live events. Authenticated by the access token in the query string (the auth hook accepts it).
 * The server pushes events; phones may send a few small messages back (typing).
 */
export async function wsRoutes(app: FastifyInstance, { hub, calls }: Deps) {
  const lastTyping = new Map<string, number>();
  app.get('/ws', { websocket: true }, (socket, req) => {
    hub.add(req.userId, socket);
    // Someone opened the app from an incoming-call push: ring again if the call is still waiting.
    const waiting = calls.pendingFor(req.userId);
    if (waiting) void calls.info(waiting).then((call) => hub.publish(req.userId, { type: 'call_ringing', call }));
    socket.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw)) as { type?: string; conversationId?: string };
        if (msg.type === 'typing' && typeof msg.conversationId === 'string') {
          // At most one typing event every 2 seconds per person and chat.
          const key = `${req.userId.toHexString()}:${msg.conversationId}`;
          const now = Date.now();
          if (now - (lastTyping.get(key) ?? 0) < 2000) return;
          lastTyping.set(key, now);
          if (lastTyping.size > 5000) lastTyping.clear();
          void app.typing(req.userId, msg.conversationId);
        }
      } catch {
        // ignore malformed frames
      }
    });
  });
}
