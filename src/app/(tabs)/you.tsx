import { useRouter } from 'expo-router';
import { MessagesButton } from '@/components/MessagesButton';
import { Header, IconButton, Screen } from '@/components/Screen';
import { ProfileView } from '@/components/ProfileView';
import { useMe } from '@/lib/auth';

export default function You() {
  const me = useMe();
  const router = useRouter();
  return (
    <Screen>
      <Header
        title="You"
        right={
          <>
            <MessagesButton />
            <IconButton icon="settings" label="Settings" onPress={() => router.push('/settings')} />
          </>
        }
      />
      {me ? <ProfileView userId={me} /> : null}
    </Screen>
  );
}
