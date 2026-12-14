import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { colors, shadows, type Colors } from './tokens';

export * from './tokens';

type Theme = { scheme: 'light' | 'dark'; c: Colors; shadow: (typeof shadows)['light'] };

const ThemeContext = createContext<Theme>({ scheme: 'light', c: colors.light, shadow: shadows.light });

// Day and Night themes follow the system setting.
export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const scheme: Theme['scheme'] = system === 'dark' ? 'dark' : 'light';
  const value = useMemo(() => ({ scheme, c: colors[scheme], shadow: shadows[scheme] }), [scheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
