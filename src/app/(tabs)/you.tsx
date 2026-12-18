import { useRouter } from 'expo-router';
import { Button } from '@/components/Button';
import { ProfileView } from '@/components/ProfileView';
import { Header, IconButton, Screen } from '@/components/Screen';
import { useAuth } from '@/lib/auth';
import { shareProfile } from '@/lib/share';

export default function You() {
  const { me } = useAuth();
  const router = useRouter();
  if (!me) return null;
  return (
    <Screen
      padded={false}
      header={
        <Header
          title="Passport"
          right={<IconButton icon="settings" label="Settings" onPress={() => router.push('/settings')} />}
        />
      }
    >
      <ProfileView
        userId={me.id}
        isMe
        actions={
          <>
            <Button variant="secondary" size="sm" style={{ flex: 1 }} onPress={() => router.push('/settings')}>
              Edit profile
            </Button>
            <Button variant="secondary" size="sm" style={{ flex: 1 }} onPress={() => shareProfile(me)}>
              Share profile
            </Button>
          </>
        }
      />
    </Screen>
  );
}
