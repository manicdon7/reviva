import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Field';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { Header, Screen, Section } from '@/components/Screen';
import { T } from '@/components/Text';
import { acceptQuest, getUserQuest, skipQuest } from '@/lib/api';
import { activityIcon, activityLabel } from '@/lib/activities';
import { confirm } from '@/lib/confirm';
import { errorText } from '@/lib/format';
import type { UserQuest } from '@shared/api';
import { radius, space, useTheme } from '@/theme';

const DIFFICULTY = ['', 'Easy', 'Medium', 'Hard'];
const TYPE_LABEL = { daily: 'Daily', weekly: 'Weekly', stretch: 'Stretch' } as const;

export default function QuestDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { c } = useTheme();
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
    return <Screen header={<Header title="" back />}>{error ? <Notice tone="danger">{error}</Notice> : null}</Screen>;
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
      header={<Header title="Quest" back />}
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
      <View style={styles.hero}>
        <View style={[styles.icon, { backgroundColor: uq.status === 'completed' ? c.surfaceSunk : c.brandTint }]}>
          <Icon
            name={activityIcon(q.activity)}
            size={30}
            color={uq.status === 'completed' ? 'inkMuted' : 'accentText'}
          />
        </View>
        <T v="caption" color="inkMuted">
          {activityLabel(q.activity)}
        </T>
        <T v="display-md" accessibilityRole="header">
          {q.title}
        </T>
        <View style={styles.tags}>
          <Chip tone="tag">{TYPE_LABEL[q.type]}</Chip>
          <Chip tone="tag" icon="zap">{`+${q.xp} XP`}</Chip>
          <Chip tone="tag">{DIFFICULTY[q.difficulty]!}</Chip>
          {uq.status === 'completed' ? (
            <Chip tone="tag" icon="check">
              Done
            </Chip>
          ) : null}
        </View>
        {uq.status !== 'offered' ? (
          <>
            <View
              style={[styles.track, { backgroundColor: c.line }]}
              accessibilityRole="progressbar"
              accessibilityLabel={`${uq.progress} of ${q.targetCount} done`}
              accessibilityValue={{ min: 0, max: q.targetCount, now: uq.progress }}
            >
              <View
                style={[styles.fill, { width: `${(uq.progress / q.targetCount) * 100}%`, backgroundColor: c.brand }]}
              />
            </View>
            <T
              v="body-sm"
              color="inkMuted"
            >{`${uq.progress} of ${q.targetCount} ${q.targetCount === 1 ? 'session' : 'sessions'} done`}</T>
          </>
        ) : null}
      </View>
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

const styles = StyleSheet.create({
  footer: { gap: space[2] },
  hero: { gap: space[2] },
  icon: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space[1],
  },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  track: { height: 6, borderRadius: radius.pill, overflow: 'hidden', marginTop: space[2] },
  fill: { height: '100%', borderRadius: radius.pill },
});
