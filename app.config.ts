import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Build-time settings layered on app.json.
 * EXPO_PUBLIC_API_URL is baked into the build. Plain http:// is allowed on Android only when the
 * API URL itself is http (a local test build against a laptop); production builds use https.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? null;
  const cleartext = apiUrl?.startsWith('http://') ?? false;
  // Shared links (https://<server>/m/<id>, /p/<id>, /u/<id>) open in the app. Android checks the
  // server's /.well-known/assetlinks.json (autoVerify) so they open straight in the app, no chooser.
  const linkHost = apiUrl?.startsWith('https://') ? new URL(apiUrl).host : null;
  const android = config.android ?? {};

  return {
    ...(config as ExpoConfig),
    plugins: [...(config.plugins ?? []), ['expo-build-properties', { android: { usesCleartextTraffic: cleartext } }]],
    android: linkHost
      ? {
          ...android,
          intentFilters: [
            ...(android.intentFilters ?? []),
            {
              action: 'VIEW',
              autoVerify: true,
              data: ['/m/', '/p/', '/u/'].map((pathPrefix) => ({ scheme: 'https', host: linkHost, pathPrefix })),
              category: ['BROWSABLE', 'DEFAULT'],
            },
          ],
        }
      : android,
    extra: { ...config.extra, apiUrl },
  };
};
