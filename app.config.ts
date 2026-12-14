import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Build-time settings layered on app.json.
 * EXPO_PUBLIC_API_URL is baked into the build. Plain http:// is allowed on Android only when the
 * API URL itself is http (a local test build against a laptop); production builds use https.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? null;
  const cleartext = apiUrl?.startsWith('http://') ?? false;

  return {
    ...(config as ExpoConfig),
    plugins: [...(config.plugins ?? []), ['expo-build-properties', { android: { usesCleartextTraffic: cleartext } }]],
    extra: { ...config.extra, apiUrl },
  };
};
