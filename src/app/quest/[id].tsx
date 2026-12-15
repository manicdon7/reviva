import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Field';
import { QuestCard } from '@/components/QuestCard';
import { Header, Screen, Section } from '@/components/Screen';
import { T } from '@/components/Text';
import { acceptQuest, getUserQuest, skipQuest } from '@/lib/api';
import { activityIcon, activityLabel } from '@/lib/activities';
import { confirm } from '@/lib/confirm';
import { errorText } from '@/lib/format';
import type { UserQuest } from '@shared/api';
import { space } from '@/theme';

const DIFFICULTY = ['', 'Easy', 'Medium', 'Hard'];

export default function QuestDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [uq, setUq] = useState<UserQuest | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useFocusEffect(
    useCallback(() => {
      getUserQuest(id)
        .then(setUq)
        .catch((e) => setError(errorText(e)));
    }, [id]),
  );

  if (!uq)
    return (
      <Screen>
        <Header title="" back />
        {error ? <Notice tone="danger">{error}</Notice> : null}
      </Screen>
    );
  const q = uq.quest;
  const remaining = q.targetCount - uq.progress;

  const accept = async () => {
    setBusy(true);
    try {
      await acceptQuest(uq.id);
      setUq({ ...uq, status: 'active' });
    } catch (e) {
      setError(errorText(e));
    }
    setBusy(false);
  };

  const skip = async () => {
    if (
      !(await confirm({
        title: 'Swap this quest?',
        message: 'You get a different quest of the same type.',
        confirmLabel: 'Swap',
      }))
    )
      return;
    try {
      await skipQuest(uq.id);
      router.back();
    } catch (e) {
      setError(errorText(e));
    }
  };

  return (
    <Screen
      edges={['top', 'bottom']}
      footer={
        uq.status === 'completed' ? null : (
          <View style={styles.footer}>
            {uq.status === 'offered' ? (
              <Button block onPress={accept} loading={busy}>
                Accept quest
              </Button>
            ) : (
              <Button block icon="camera" onPress={() => router.push({ pathname: '/post/new', params: { uq: uq.id } })}>
                Post proof
              </Button>
            )}
            {!q.custom ? (
              <Button block variant="ghost" onPress={skip}>
                Swap for another quest
              </Button>
            ) : null}
          </View>
        )
      }
    >
      <Header title="Quest" back />
      <QuestCard
        title={q.title}
        activity={activityLabel(q.activity)}
        type={q.type}
        icon={activityIcon(q.activity)}
        xp={q.xp}
        progress={uq.status === 'offered' ? undefined : uq.progress / q.targetCount}
        progressLabel={`${uq.progress} of ${q.targetCount} done`}
        meta={`${DIFFICULTY[q.difficulty]} · ${q.targetCount > 1 ? `${q.targetCount} sessions` : '1 session'}`}
        completed={uq.status === 'completed'}
      />
      {q.description ? (
        <Section title="How to do it">
          <T v="body">{q.description}</T>
        </Section>
      ) : null}
      <Section title="Proof">
        <T v="body" color="inkMuted">
          {uq.status === 'completed'
            ? 'Done. Your posts for this quest are on your profile.'
            : remaining > 1
              ? `Post a photo after each session. ${remaining} to go.`
              : 'Post a photo when you finish. It counts toward your streak.'}
        </T>
      </Section>
      {error ? <Notice tone="danger">{error}</Notice> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({ footer: { gap: space[2] } });
