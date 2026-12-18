import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Loading } from '@/components/Loader';
import { Screen } from '@/components/Screen';
import { useCalls } from '@/lib/calls';

/** Opened from an incoming-call push: asks the server which call is ringing, then the call screen takes over. */
export default function IncomingCall() {
  const { checkPending } = useCalls();
  const router = useRouter();
  useEffect(() => {
    checkPending();
    const timer = setTimeout(() => (router.canGoBack() ? router.back() : router.replace('/')), 1200);
    return () => clearTimeout(timer);
  }, [checkPending, router]);
  return (
    <Screen>
      <Loading label="Connecting…" />
    </Screen>
  );
}
