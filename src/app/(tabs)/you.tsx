import { useRouter } from 'expo-router';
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
            <IconButton icon="message-circle" label="Messages" onPress={() => router.push('/chats')} />
            <IconButton icon="settings" label="Settings" onPress={() => router.push('/settings')} />
          </>
        }
      />
      {me ? <ProfileView userId={me} /> : null}
    </Screen>
  );
}
