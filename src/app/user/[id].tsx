import type { PublicProfile } from '@shared/api';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Field';
import { ProfileView } from '@/components/ProfileView';
import { SafetySheet, type SafetyTarget } from '@/components/SafetySheet';
import { Header, IconButton, Screen } from '@/components/Screen';
import { startConversation } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { errorText } from '@/lib/format';

export default function UserProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMe();
  const router = useRouter();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [safety, setSafety] = useState<SafetyTarget | null>(null);
  const onLoaded = useCallback((p: PublicProfile) => setName(p.name), []);

  if (id === me) return <Redirect href="/you" />;

  const chat = async () => {
    setBusy(true);
    try {
      router.push(`/chats/${await startConversation(id)}`);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      padded={false}
      header={
        <Header
          title={name}
          back
          right={
            <IconButton
              icon="more"
              label="Report or block"
              onPress={() => setSafety({ type: 'user', id, userId: id, userName: name || 'this person' })}
            />
          }
        />
      }
    >
      <ProfileView
        userId={id}
        onLoaded={onLoaded}
        actions={
          <>
            <Button size="sm" style={{ flex: 1 }} onPress={chat} loading={busy}>
              {"I'm into this too"}
            </Button>
            <Button variant="secondary" size="sm" style={{ flex: 1 }} onPress={chat} disabled={busy}>
              Message
            </Button>
          </>
        }
      />
      {error ? <Notice tone="danger">{error}</Notice> : null}
      <SafetySheet target={safety} onClose={() => setSafety(null)} onBlocked={() => router.back()} />
    </Screen>
  );
}
