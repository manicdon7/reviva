import type { ObjectId } from 'mongodb';
import type { WebSocket } from 'ws';
import type { ServerEvent } from '../../../shared/api.js';

/**
 * In-process fan-out of events to connected sockets.
 * One API instance is enough for the beta; to run several, replace this with a
 * MongoDB change stream or Redis pub/sub behind the same interface.
 */
export function realtimeHub() {
  const sockets = new Map<string, Set<WebSocket>>();

  return {
    add(userId: ObjectId, socket: WebSocket) {
      const key = userId.toHexString();
      const set = sockets.get(key) ?? new Set();
      set.add(socket);
      sockets.set(key, set);
      socket.on('close', () => {
        set.delete(socket);
        if (set.size === 0) sockets.delete(key);
      });
    },
    isOnline(userId: ObjectId) {
      return sockets.has(userId.toHexString());
    },
    publish(userId: ObjectId, event: ServerEvent) {
      const payload = JSON.stringify(event);
      for (const s of sockets.get(userId.toHexString()) ?? []) {
        if (s.readyState === s.OPEN) s.send(payload);
      }
    },
  };
}

export type RealtimeHub = ReturnType<typeof realtimeHub>;
