import { useRouter } from 'expo-router';
import { Share } from 'react-native';
import { Button } from '@/components/Button';
import { ProfileView } from '@/components/ProfileView';
import { Header, IconButton, Screen } from '@/components/Screen';
import { useAuth } from '@/lib/auth';

export default function You() {
  const { me } = useAuth();
  const router = useRouter();
  if (!me) return null;
  return (
    <Screen
      padded={false}
      header={
        <Header
          title={me.name || 'Profile'}
          right={
            <>
              <IconButton icon="plus-box" label="Post proof" onPress={() => router.push('/post/new')} />
              <IconButton icon="menu" label="Settings" onPress={() => router.push('/settings')} />
            </>
          }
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
                  message: `Follow my quests on Reviva: ${me.name}. Set a goal. Finish it. Meet the people doing the same.`,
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
