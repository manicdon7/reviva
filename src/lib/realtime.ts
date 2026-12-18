import { useEffect, useRef } from 'react';
import type { ServerEvent } from '@shared/api';
import { API_URL } from './config';
import { accessToken, request } from './http';

type Handler = (event: ServerEvent) => void;

// One shared socket for the whole app. It opens when the first listener subscribes and closes when
// the last one leaves, and reconnects with backoff. Any authenticated request renews the access
// token when it is close to expiry, so we make one before each connection attempt.
const handlers = new Set<Handler>();
let socket: WebSocket | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let attempt = 0;
let running = false;

async function connect() {
  if (!running || !API_URL) return;
  await request('/me').catch(() => {});
  const token = accessToken();
  if (!running || !token) return;
  const ws = new WebSocket(`${API_URL.replace(/^http/, 'ws')}/v1/ws?token=${encodeURIComponent(token)}`);
  socket = ws;
  ws.onopen = () => {
    attempt = 0;
  };
  ws.onmessage = (m) => {
    try {
      const event = JSON.parse(String(m.data)) as ServerEvent;
      handlers.forEach((h) => h(event));
    } catch {
      // ignore malformed frames
    }
  };
  ws.onclose = () => {
    if (socket === ws) socket = null;
    if (!running) return;
    attempt += 1;
    timer = setTimeout(connect, Math.min(30_000, 1000 * 2 ** attempt));
  };
}

function start() {
  running = true;
  attempt = 0;
  void connect();
}

function stop() {
  running = false;
  clearTimeout(timer);
  socket?.close();
  socket = null;
}

/** Sends a small message to the server over the open socket (typing). Dropped if the socket is not open. */
export function sendEvent(event: { type: 'typing'; conversationId: string }) {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(event));
}

export function subscribe(handler: Handler) {
  handlers.add(handler);
  if (handlers.size === 1) start();
  return () => {
    handlers.delete(handler);
    if (handlers.size === 0) stop();
  };
}

/** Run `onEvent` for every live event while the component is mounted. */
export function useServerEvents(onEvent: Handler) {
  const latest = useRef(onEvent);
  useEffect(() => {
    latest.current = onEvent;
  }, [onEvent]);
  useEffect(() => subscribe((e) => latest.current(e)), []);
}
