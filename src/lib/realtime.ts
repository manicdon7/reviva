import { useEffect, useRef } from 'react';
import type { ServerEvent } from '@shared/api';
import { API_URL } from './config';
import { accessToken, request } from './http';

/**
 * Live events from /v1/ws. Reconnects with backoff, and fetches a fresh token before each
 * connection attempt (any authenticated request refreshes it when close to expiry).
 */
export function useServerEvents(onEvent: (e: ServerEvent) => void) {
  const handler = useRef(onEvent);
  useEffect(() => {
    handler.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    if (!API_URL) return;
    let socket: WebSocket | null = null;
    let closed = false;
    let attempt = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const connect = async () => {
      await request('/me').catch(() => {}); // refreshes the access token if needed
      const token = accessToken();
      if (closed || !token) return;
      socket = new WebSocket(`${API_URL!.replace(/^http/, 'ws')}/v1/ws?token=${encodeURIComponent(token)}`);
      socket.onopen = () => {
        attempt = 0;
      };
      socket.onmessage = (m) => {
        try {
          handler.current(JSON.parse(String(m.data)) as ServerEvent);
        } catch {
          /* ignore malformed */
        }
      };
      socket.onclose = () => {
        if (closed) return;
        attempt += 1;
        timer = setTimeout(connect, Math.min(30_000, 1000 * 2 ** attempt));
      };
    };
    connect();

    return () => {
      closed = true;
      clearTimeout(timer);
      socket?.close();
    };
  }, []);
}
