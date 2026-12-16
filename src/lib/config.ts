import Constants from 'expo-constants';

/**
 * API base URL, fixed at build time from EXPO_PUBLIC_API_URL (see app.config.ts).
 * In development without it, Expo's dev-server host is used, so a phone on the same Wi-Fi reaches
 * the API running on your computer.
 */
function resolveApiUrl(): string | null {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL ?? (Constants.expoConfig?.extra?.apiUrl as string | undefined);
  if (fromEnv) return fromEnv.replace(/\/+$/, '');
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  return __DEV__ && host ? `http://${host}:4000` : null;
}

/** Where people can reach you about privacy or their data. Set EXPO_PUBLIC_SUPPORT_EMAIL for your build. */
export const SUPPORT_EMAIL = process.env.EXPO_PUBLIC_SUPPORT_EMAIL ?? null;

export const API_URL = resolveApiUrl();
export const isConfigured = API_URL !== null;
