import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Build-time settings layered on app.json.
 * EXPO_PUBLIC_API_URL is baked into the build, and the shared-link hosts (Android App Links, iPhone Universal Links) come from it. Plain http:// is allowed on Android only when the
 * API URL itself is http (a local test build against a laptop); production builds use https.
 */
// The paths a shared link can start with. Keep in step with WEB_LINK_PREFIXES in shared/links.ts (this file is
// loaded by Expo's config reader, which cannot import the shared TypeScript).
const WEB_LINK_PREFIXES = ['/m/', '/p/', '/u/', '/t/', '/b/', '/g/', '/@'] as const;

export default ({ config }: ConfigContext): ExpoConfig => {
  const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? null;
  const cleartext = apiUrl?.startsWith('http://') ?? false;
  // Shared links (https://<server>/m/<id>, /p/<id>, /u/<id>) open in the app. Android checks the
  // server's /.well-known/assetlinks.json (autoVerify) so they open straight in the app, no chooser.
  const linkHost = apiUrl?.startsWith('https://') ? new URL(apiUrl).host : null;
  const android = config.android ?? {};
  const ios = config.ios ?? {};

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
              data: WEB_LINK_PREFIXES.map((pathPrefix) => ({ scheme: 'https', host: linkHost, pathPrefix })),
              category: ['BROWSABLE', 'DEFAULT'],
            },
          ],
        }
      : android,
    // iPhone: Universal Links, so the same links open in the app (the server's apple-app-site-association file
    // lists the paths and needs IOS_TEAM_ID).
    ios: linkHost ? { ...ios, associatedDomains: [...(ios.associatedDomains ?? []), `applinks:${linkHost}`] } : ios,
    extra: { ...config.extra, apiUrl },
  };
};
