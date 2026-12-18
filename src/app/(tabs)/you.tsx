import { useRouter } from 'expo-router';
import { Share } from 'react-native';
import { Button } from '@/components/Button';
import { ProfileView } from '@/components/ProfileView';
import { Header, IconButton, Screen } from '@/components/Screen';
import { useAuth } from '@/lib/auth';
import { profileLink } from '@/lib/links';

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
            <Button
              variant="secondary"
              size="sm"
              style={{ flex: 1 }}
              onPress={() =>
                Share.share({
                  message: `Follow my quests on Reviva: ${me.name}. ${profileLink(me.id)}`,
                }).catch(() => {})
              }
            >
              Share profile
            </Button>
          </>
        }
      />
    </Screen>
  );
}
