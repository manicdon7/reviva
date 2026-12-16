import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import type { ApiError as ApiErrorBody, Tokens } from '@shared/api';
import { API_URL } from './config';

/** An API error with a message written for people. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

// --- Token storage: Keychain / Keystore on devices, localStorage on web (development only) ----------

const KEY = 'reviva.tokens';

const store = {
  async get(): Promise<Tokens | null> {
    const raw = Platform.OS === 'web' ? globalThis.localStorage?.getItem(KEY) : await SecureStore.getItemAsync(KEY);
    try {
      return raw ? (JSON.parse(raw) as Tokens) : null;
    } catch {
      return null;
    }
  },
  async set(t: Tokens | null) {
    if (Platform.OS === 'web') {
      if (t) globalThis.localStorage?.setItem(KEY, JSON.stringify(t));
      else globalThis.localStorage?.removeItem(KEY);
      return;
    }
    if (t) await SecureStore.setItemAsync(KEY, JSON.stringify(t));
    else await SecureStore.deleteItemAsync(KEY);
  },
};

let tokens: Tokens | null = null;
let loaded = false;
const listeners = new Set<(signedIn: boolean) => void>();

export async function loadTokens() {
  if (!loaded) {
    tokens = await store.get();
    loaded = true;
  }
  return tokens;
}

export async function setTokens(t: Tokens | null) {
  tokens = t;
  loaded = true;
  await store.set(t);
  listeners.forEach((l) => l(!!t));
}

/** Called with false when the session ends (sign-out or a refresh token that no longer works). */
export function onSessionChange(listener: (signedIn: boolean) => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const accessToken = () => tokens?.accessToken ?? null;

/** Seconds until the access token expires (JWT `exp`), or 0 if unknown. */
function secondsLeft(token: string): number {
  try {
    const payload = token.split('.')[1] ?? '';
    const json = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))) as { exp?: number };
    return json.exp ? json.exp - Date.now() / 1000 : 0;
  } catch {
    return 0;
  }
}

// --- Requests ----------------------------------------------------------------------------------

let refreshing: Promise<boolean> | null = null;

/** One refresh at a time: concurrent 401s wait for the same rotation. */
function refreshOnce(): Promise<boolean> {
  refreshing ??= (async () => {
    const current = tokens?.refreshToken;
    if (!current) return false;
    try {
      const res = await fetch(`${API_URL}/v1/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: current }),
      });
      if (!res.ok) {
        if (res.status === 401) await setTokens(null);
        return false;
      }
      await setTokens((await res.json()) as Tokens);
      return true;
    } catch {
      return false; // offline: keep the session, the caller sees a network error
    }
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

type Options = {
  method?: string;
  body?: unknown;
  /** Raw bytes to send as the body (a photo), with the matching `contentType`. */
  blob?: Blob;
  contentType?: string;
  auth?: boolean;
  query?: Record<string, string | number | boolean | undefined | null>;
  timeoutMs?: number;
};

// The free hosting tier sleeps when idle and takes up to a minute to wake, so be patient and retry.
const DEFAULT_TIMEOUT_MS = 60_000;
const MAX_ATTEMPTS = 3;
const BACKOFF_MS = [0, 1500, 4000];
// 502, 503 and 504 come from the host's proxy while the server is starting: the request was not processed.
const PROXY_RETRY = new Set([502, 503, 504]);
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchWithTimeout(url: string, init: RequestInit, ms: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/** Wakes a sleeping server in the background so the first real request does not wait for it. */
export function warmUp() {
  if (API_URL) fetchWithTimeout(`${API_URL}/health`, {}, DEFAULT_TIMEOUT_MS).catch(() => {});
}

export async function request<T>(path: string, opts: Options = {}): Promise<T> {
  if (!API_URL) throw new ApiError(0, 'not_configured', 'The app is not connected to a server.');
  await loadTokens();
  // Renew a minute early so photos, which load with the same token, never see an expired one.
  if (opts.auth !== false && tokens && secondsLeft(tokens.accessToken) < 60) await refreshOnce();

  const qs = opts.query
    ? Object.entries(opts.query)
        .filter(([, v]) => v !== undefined && v !== null)
        .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
        .join('&')
    : '';
  const url = `${API_URL}/v1${path}${qs ? `?${qs}` : ''}`;
  const method = opts.method ?? (opts.body !== undefined || opts.blob ? 'POST' : 'GET');
  // Safe to repeat if the connection drops: reads, idempotent writes, and photo uploads (a repeat
  // at worst stores an unused copy). Other writes are only repeated when the proxy never passed them on.
  const repeatable = method === 'GET' || method === 'PUT' || method === 'PATCH' || method === 'DELETE' || !!opts.blob;
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  const send = () => {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    if (opts.blob) headers['Content-Type'] = opts.contentType ?? 'application/octet-stream';
    if (opts.auth !== false && tokens) headers.Authorization = `Bearer ${tokens.accessToken}`;
    return fetchWithTimeout(
      url,
      { method, headers, body: opts.blob ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined) },
      timeoutMs,
    );
  };

  let res: Response;
  for (let attempt = 1; ; attempt++) {
    try {
      res = await send();
      if (res.status === 401 && opts.auth !== false && (await refreshOnce())) res = await send();
    } catch (e) {
      const timedOut = e instanceof Error && e.name === 'AbortError';
      if (repeatable && attempt < MAX_ATTEMPTS) {
        await sleep(BACKOFF_MS[attempt] ?? 4000);
        continue;
      }
      throw new ApiError(
        0,
        timedOut ? 'timeout' : 'network',
        timedOut
          ? 'The server is taking too long to answer. Try again in a moment.'
          : 'No connection. Check your internet and try again.',
      );
    }
    if (PROXY_RETRY.has(res.status) && attempt < MAX_ATTEMPTS) {
      await sleep(BACKOFF_MS[attempt] ?? 4000);
      continue;
    }
    break;
  }

  if (res.status === 204) return undefined as T;
  const text = await res.text();
  // A proxy error page is HTML, not JSON: never let that crash the parse.
  let data: unknown;
  try {
    data = text ? JSON.parse(text) : undefined;
  } catch {
    data = undefined;
  }
  if (!res.ok) {
    const err = (data as ApiErrorBody | undefined)?.error;
    throw new ApiError(
      res.status,
      err?.code ?? 'unknown',
      err?.message ??
        (PROXY_RETRY.has(res.status)
          ? 'The server is starting up. Try again in a moment.'
          : 'Something went wrong. Try again.'),
    );
  }
  return data as T;
}

/** Image source for API-hosted media (photos need the access token). */
export function mediaSource(url: string | null | undefined) {
  if (!url) return undefined;
  const uri = url.startsWith('http') ? url : `${API_URL}${url}`;
  return { uri, headers: tokens ? { Authorization: `Bearer ${tokens.accessToken}` } : undefined };
}
