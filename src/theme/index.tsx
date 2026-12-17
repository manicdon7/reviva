import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Appearance, useColorScheme } from 'react-native';
import { colors, shadows, type Colors } from './tokens';

export * from './tokens';

/** What the person picked in Settings. `system` follows the phone. */
export type ThemePreference = 'system' | 'light' | 'dark';

type Theme = {
  scheme: 'light' | 'dark';
  c: Colors;
  shadow: (typeof shadows)['light'];
  preference: ThemePreference;
  setPreference: (p: ThemePreference) => void;
};

const KEY = 'reviva.theme';

const ThemeContext = createContext<Theme>({
  scheme: 'light',
  c: colors.light,
  shadow: shadows.light,
  preference: 'system',
  setPreference: () => {},
});

/** Keeps native pieces (keyboard, alerts, date pickers) in the same mode as the app. */
function applyNative(p: ThemePreference) {
  try {
    Appearance.setColorScheme(p === 'system' ? 'unspecified' : p);
  } catch {
    // Not available on every platform (web): the app's own colours still switch.
  }
}

/**
 * Light and dark themes. By default they follow the system setting; a choice made in Settings is saved
 * on the device and wins. Renders nothing until the saved choice is read (the splash screen is still
 * up), so the app never flashes the wrong theme.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [preference, setPref] = useState<ThemePreference>('system');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => {
        if (v === 'light' || v === 'dark') {
          setPref(v);
          applyNative(v);
        }
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  const setPreference = useCallback((p: ThemePreference) => {
    setPref(p);
    applyNative(p);
    (p === 'system' ? AsyncStorage.removeItem(KEY) : AsyncStorage.setItem(KEY, p)).catch(() => {});
  }, []);

  const scheme: Theme['scheme'] = preference === 'system' ? (system === 'dark' ? 'dark' : 'light') : preference;
  const value = useMemo(
    () => ({ scheme, c: colors[scheme], shadow: shadows[scheme], preference, setPreference }),
    [scheme, preference, setPreference],
  );
  if (!loaded) return null;
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
