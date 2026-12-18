import type { PublicProfile } from '@shared/api';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { ChallengeSheet } from '@/components/ChallengeSheet';
import { Notice } from '@/components/Field';
import { Loading } from '@/components/Loader';
import { FollowButton } from '@/components/PersonRow';
import { ProfileView } from '@/components/ProfileView';
import { SafetySheet, type SafetyTarget } from '@/components/SafetySheet';
import { Header, IconButton, Screen } from '@/components/Screen';
import { startConversation, userIdForName } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { errorText } from '@/lib/format';
import { shareProfile } from '@/lib/share';
import { space } from '@/theme';

const IS_ID = /^[a-f\d]{24}$/i;

/** Someone's passport. The address can be their id or their @username (that is what shared links use). */
export default function UserProfile() {
  const { id: raw } = useLocalSearchParams<{ id: string }>();
  const me = useMe();
  const router = useRouter();
  const [resolved, setResolved] = useState<string | null>(null);
  const id = IS_ID.test(raw) ? raw : resolved;
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [safety, setSafety] = useState<SafetyTarget | null>(null);
  const [challenge, setChallenge] = useState(false);
  const onLoaded = useCallback((p: PublicProfile) => setProfile(p), []);

  // "@priya.runs" from a shared link: find the person first.
  useEffect(() => {
    if (IS_ID.test(raw)) return;
    userIdForName(raw)
      .then(setResolved)
      .catch((e) => setError(errorText(e)));
  }, [raw]);

  if (id && id === me) return <Redirect href="/you" />;

  const chat = async () => {
    if (!id) return;
    setBusy(true);
    try {
      router.push(`/chats/${await startConversation(id)}`);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  if (!id) {
    return (
      <Screen header={<Header title="" back />}>{error ? <Notice tone="danger">{error}</Notice> : <Loading />}</Screen>
    );
  }

  const name = profile?.name ?? '';
  return (
    <Screen
      padded={false}
      header={
        <Header
          title={name}
          back
          right={
            <>
              {profile ? <IconButton icon="share" label="Share profile" onPress={() => shareProfile(profile)} /> : null}
              <IconButton
                icon="more"
                label="Report or block"
                onPress={() => setSafety({ type: 'user', id, userId: id, userName: name || 'this person' })}
              />
            </>
          }
        />
      }
    >
      <ProfileView
        key={id}
        userId={id}
        onLoaded={onLoaded}
        actions={
          profile ? (
            <View style={styles.actions}>
              <View style={styles.flex}>
                <FollowButton
                  key={`${profile.id}:${profile.following}`}
                  userId={profile.id}
                  following={profile.following}
                  followsYou={profile.followsYou}
                  size="md"
                  onChange={(on) =>
                    setProfile((p) =>
                      p
                        ? {
                            ...p,
                            following: on,
                            followerCount: p.followerCount + (on ? 1 : -1),
                            isFriend: on && p.followsYou,
                          }
                        : p,
                    )
                  }
                />
              </View>
              <Button variant="secondary" style={styles.flex} onPress={chat} loading={busy}>
                Message
              </Button>
              {profile.isFriend ? (
                <Button
                  variant="secondary"
                  icon="rocket"
                  onPress={() => setChallenge(true)}
                  accessibilityLabel="Challenge"
                >
                  Challenge
                </Button>
              ) : null}
            </View>
          ) : null
        }
      />
      {error ? <Notice tone="danger">{error}</Notice> : null}
      <SafetySheet target={safety} onClose={() => setSafety(null)} onBlocked={() => router.back()} />
      <ChallengeSheet
        friend={challenge && profile ? { id: profile.id, name: profile.name } : null}
        onClose={() => setChallenge(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: space[2], flex: 1, flexWrap: 'wrap' },
  flex: { flex: 1, minWidth: 110 },
});
