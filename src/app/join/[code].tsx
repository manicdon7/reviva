import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { Loading } from '@/components/Loader';
import { Header, Screen } from '@/components/Screen';
import { T } from '@/components/Text';
import { joinWithInvite, previewInvite } from '@/lib/api';
import { errorText } from '@/lib/format';
import { space } from '@/theme';

/** Opened from a group invite link: shows the group and lets the person join it. */
export default function Join() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const router = useRouter();
  const [group, setGroup] = useState<{ id: string; name: string; memberCount: number; member: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    previewInvite(code)
      .then(setGroup)
      .catch(() => setError('This invite link is not valid any more. Ask for a new one.'));
  }, [code]);

  const join = async () => {
    setBusy(true);
    try {
      router.replace(`/chats/${await joinWithInvite(code)}`);
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };

  return (
    <Screen header={<Header title="Group invite" back />}>
      {error && !group ? <EmptyState icon="users" title="Invite not available" body={error} /> : null}
      {!group && !error ? <Loading /> : null}
      {group ? (
        <View style={{ gap: space[4], alignItems: 'center', paddingTop: space[6] }}>
          <T v="display-lg" style={{ textAlign: 'center' }}>
            {group.name}
          </T>
          <T
            v="body"
            color="inkMuted"
          >{`${group.memberCount} ${group.memberCount === 1 ? 'person' : 'people'} in this group`}</T>
          {group.member ? (
            <Button block onPress={() => router.replace(`/chats/${group.id}`)}>
              Open the chat
            </Button>
          ) : (
            <Button block onPress={join} loading={busy}>
              Join group
            </Button>
          )}
          {error ? (
            <T v="body-sm" color="danger">
              {error}
            </T>
          ) : null}
        </View>
      ) : null}
    </Screen>
  );
}
