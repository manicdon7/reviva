import {
  InstrumentSans_400Regular,
  InstrumentSans_500Medium,
  InstrumentSans_600SemiBold,
  InstrumentSans_700Bold,
} from '@expo-google-fonts/instrument-sans';
import { InstrumentSerif_400Regular_Italic } from '@expo-google-fonts/instrument-serif';
import { useFonts } from 'expo-font';
import {
  DarkTheme,
  DefaultTheme,
  Stack,
  ThemeProvider as NavigationTheme,
  usePathname,
  useRouter,
  type ErrorBoundaryProps,
  type Href,
  type Theme,
} from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Button } from '@/components/Button';
import { Illustration } from '@/components/Illustration';
import { BootScreen } from '@/components/Loader';
import { Wordmark } from '@/components/Logo';
import { T } from '@/components/Text';
import { AuthProvider, useAuth } from '@/lib/auth';
import { CallScreen } from '@/components/CallScreen';
import { CallsProvider } from '@/lib/calls';
import { CelebrationProvider } from '@/lib/celebrate';
import { onNotificationTap, setUpNotifications } from '@/lib/notifications';
import { isConfigured } from '@/lib/config';
import { setSignedInForLinks, takePendingLink } from '@/lib/links';
import { warmUp } from '@/lib/http';
import { UnreadProvider } from '@/lib/unread';
import { space, ThemeProvider, useTheme } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    // Instrument Sans and Instrument Serif (SIL Open Font License).
    InstrumentSans_400Regular,
    InstrumentSans_500Medium,
    InstrumentSans_600SemiBold,
    InstrumentSans_700Bold,
    InstrumentSerif_400Regular_Italic,
  });
  if (!fontsLoaded && !fontError) return null;
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <Navigator />
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function Navigator() {
  const { ready, me } = useAuth();
  const { scheme, c } = useTheme();
  const signedIn = !!me;
  // Accounts made before usernames existed finish setup by choosing one (the onboarding screen handles it).
  const onboarded = !!me?.onboarded && !!me.username;

  // The native splash hands over to BootScreen (same ink, same stamp, now animated) straight away.
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  // Wake the server (free hosting sleeps when idle) while the person is still on the first screen.
  useEffect(() => {
    warmUp();
  }, []);

  // No white between screens: the native window and the navigation theme are the screen colour, so
  // nothing lighter shows through while one screen slides over another (or a modal rises).
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(c.surface).catch(() => {});
  }, [c.surface]);
  const navTheme = useMemo<Theme>(() => {
    const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        background: c.surface,
        card: c.surface,
        text: c.ink,
        border: c.line,
        primary: c.ink,
        notification: c.coral,
      },
    };
  }, [scheme, c]);

  const router = useRouter();
  useEffect(() => {
    if (!signedIn || !onboarded) return;
    setUpNotifications().catch(() => {});
    return onNotificationTap((url) => router.push(url as Href));
  }, [signedIn, onboarded, router]);

  // A shared link tapped while signed out (or while the app was starting) opens once the person is in.
  const pathname = usePathname();
  const inside = ready && signedIn && onboarded;
  setSignedInForLinks(inside);
  useEffect(() => {
    if (!inside) return;
    const link = takePendingLink();
    if (link && link !== pathname) router.push(link as Href);
  }, [inside, pathname, router]);

  if (!isConfigured) return <NotConfigured />;
  if (!ready) return <BootScreen />;

  return (
    <NavigationTheme value={navTheme}>
      <UnreadProvider enabled={signedIn && onboarded}>
        <CallsProvider enabled={signedIn && onboarded}>
          <CelebrationProvider>
            <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: c.surface },
                // The iOS push on both platforms; sheets rise from the bottom.
                animation: 'ios_from_right',
                gestureEnabled: true,
              }}
            >
              <Stack.Protected guard={!signedIn}>
                <Stack.Screen name="sign-in" options={{ animation: 'fade' }} />
              </Stack.Protected>
              <Stack.Protected guard={signedIn && !onboarded}>
                <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
              </Stack.Protected>
              <Stack.Protected guard={signedIn && onboarded}>
                <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
                <Stack.Screen name="quest/[id]" />
                <Stack.Screen name="quest/new" options={{ presentation: 'modal' }} />
                <Stack.Screen name="post/new" options={{ presentation: 'modal' }} />
                <Stack.Screen name="post/[id]" />
                <Stack.Screen name="user/[id]" />
                <Stack.Screen name="chats/index" />
                <Stack.Screen name="chats/[id]" />
                <Stack.Screen name="chats/new-group" options={{ presentation: 'modal' }} />
                <Stack.Screen name="chats/info/[id]" />
                <Stack.Screen name="people/[id]" />
                <Stack.Screen name="bucket/[id]" />
                <Stack.Screen name="tag/[tag]" />
                <Stack.Screen name="join/[code]" />
                <Stack.Screen name="call/[id]" options={{ animation: 'fade' }} />
                <Stack.Screen name="meetup/new" options={{ presentation: 'modal' }} />
                <Stack.Screen name="meetup/[id]" />
                <Stack.Screen name="settings" />
                <Stack.Screen name="privacy" />
                <Stack.Screen name="activity" />
              </Stack.Protected>
            </Stack>
          </CelebrationProvider>
          {signedIn && onboarded ? <CallScreen /> : null}
        </CallsProvider>
      </UnreadProvider>
    </NavigationTheme>
  );
}

function NotConfigured() {
  const { c } = useTheme();
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);
  return (
    <View style={[styles.center, { backgroundColor: c.surface }]}>
      <Wordmark />
      <T v="body" color="inkMuted" style={styles.text}>
        The app does not know where the Reviva server is. Set EXPO_PUBLIC_API_URL in .env, then restart with npx expo
        start --clear.
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', padding: space[5], gap: space[3] },
  text: { maxWidth: 420 },
});

/**
 * Shown instead of a blank screen if something throws while rendering a screen. Expo Router uses this
 * export automatically.
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <ThemeProvider>
      <CrashScreen message={error.message} retry={retry} />
    </ThemeProvider>
  );
}

function CrashScreen({ message, retry }: { message: string; retry: () => Promise<void> }) {
  const { c } = useTheme();
  return (
    <View style={[styles.center, { backgroundColor: c.surface }]}>
      <Illustration scene="trail" size={140} />
      <T v="display-lg">Something went wrong</T>
      <T v="body" color="inkMuted" style={styles.text}>
        Reviva hit a problem and could not show this screen. Your data is safe. Try again, and if it keeps happening,
        close and reopen the app.
      </T>
      {__DEV__ ? (
        <T v="caption" color="inkMuted" style={styles.text}>
          {message}
        </T>
      ) : null}
      <Button onPress={() => void retry()}>Try again</Button>
    </View>
  );
}
