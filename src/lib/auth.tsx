import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Me } from '@shared/api';
import { getMe, signOut as apiSignOut } from './api';
import { isConfigured } from './config';
import { ApiError, loadTokens, onSessionChange } from './http';

type AuthState = {
  ready: boolean;
  me: Me | null;
  setMe: (me: Me) => void;
  refreshMe: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState>({
  ready: false,
  me: null,
  setMe: () => {},
  refreshMe: async () => {},
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(!isConfigured);
  const [me, setMe] = useState<Me | null>(null);

  const refreshMe = useCallback(async () => {
    try {
      setMe(await getMe());
    } catch (e) {
      // Offline: keep whoever was signed in. Only a rejected session signs out (handled by http.ts).
      if (e instanceof ApiError && e.status === 401) setMe(null);
    }
  }, []);

  useEffect(() => {
    if (!isConfigured) return;
    const off = onSessionChange((signedIn) => {
      if (!signedIn) setMe(null);
    });
    loadTokens()
      .then((t) => (t ? refreshMe() : undefined))
      .finally(() => setReady(true));
    return () => {
      off();
    };
  }, [refreshMe]);

  const signOut = useCallback(async () => {
    const t = await loadTokens();
    await apiSignOut(t?.refreshToken ?? null);
    setMe(null);
  }, []);

  return <AuthContext.Provider value={{ ready, me, setMe, refreshMe, signOut }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}

export function useMe() {
  return useAuth().me?.id ?? null;
}
