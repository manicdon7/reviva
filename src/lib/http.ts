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
  form?: FormData;
  auth?: boolean;
  query?: Record<string, string | number | boolean | undefined | null>;
};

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

  const send = () => {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    if (opts.auth !== false && tokens) headers.Authorization = `Bearer ${tokens.accessToken}`;
    return fetch(url, {
      method: opts.method ?? (opts.body !== undefined || opts.form ? 'POST' : 'GET'),
      headers,
      body: opts.form ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined),
    });
  };

  let res: Response;
  try {
    res = await send();
    if (res.status === 401 && opts.auth !== false && (await refreshOnce())) res = await send();
  } catch {
    throw new ApiError(0, 'network', 'No connection. Check your internet and try again.');
  }

  if (res.status === 204) return undefined as T;
  const text = await res.text();
  const data = text ? (JSON.parse(text) as unknown) : undefined;
  if (!res.ok) {
    const err = (data as ApiErrorBody | undefined)?.error;
    throw new ApiError(res.status, err?.code ?? 'unknown', err?.message ?? 'Something went wrong. Try again.');
  }
  return data as T;
}

/** Image source for API-hosted media (photos need the access token). */
export function mediaSource(url: string | null | undefined) {
  if (!url) return undefined;
  const uri = url.startsWith('http') ? url : `${API_URL}${url}`;
  return { uri, headers: tokens ? { Authorization: `Bearer ${tokens.accessToken}` } : undefined };
}
