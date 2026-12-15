import { Archivo_700Bold, Archivo_800ExtraBold } from '@expo-google-fonts/archivo';
import {
  PublicSans_400Regular,
  PublicSans_500Medium,
  PublicSans_600SemiBold,
  PublicSans_700Bold,
} from '@expo-google-fonts/public-sans';
import { useFonts } from 'expo-font';
import { Stack, useRouter, type Href } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { T } from '@/components/Text';
import { AuthProvider, useAuth } from '@/lib/auth';
import { onNotificationTap, setUpNotifications } from '@/lib/notifications';
import { isConfigured } from '@/lib/config';
import { UnreadProvider } from '@/lib/unread';
import { space, ThemeProvider, useTheme } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Archivo_700Bold,
    Archivo_800ExtraBold,
    PublicSans_400Regular,
    PublicSans_500Medium,
    PublicSans_600SemiBold,
    PublicSans_700Bold,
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
  const onboarded = !!me?.onboarded;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  const router = useRouter();
  useEffect(() => {
    if (!signedIn || !onboarded) return;
    setUpNotifications().catch(() => {});
    return onNotificationTap((url) => router.push(url as Href));
  }, [signedIn, onboarded, router]);

  if (!isConfigured) return <NotConfigured />;
  if (!ready) return null;

  return (
    <UnreadProvider enabled={signedIn && onboarded}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.surface } }}>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && !onboarded}>
          <Stack.Screen name="onboarding" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && onboarded}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="quest/[id]" />
          <Stack.Screen name="quest/new" options={{ presentation: 'modal' }} />
          <Stack.Screen name="post/new" options={{ presentation: 'modal' }} />
          <Stack.Screen name="post/[id]" />
          <Stack.Screen name="user/[id]" />
          <Stack.Screen name="chats/index" />
          <Stack.Screen name="chats/[id]" />
          <Stack.Screen name="meetup/new" options={{ presentation: 'modal' }} />
          <Stack.Screen name="meetup/[id]" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="activity" />
        </Stack.Protected>
      </Stack>
    </UnreadProvider>
  );
}

function NotConfigured() {
  const { c } = useTheme();
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);
  return (
    <View style={[styles.center, { backgroundColor: c.surface }]}>
      <T v="display-lg">Reviva</T>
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
