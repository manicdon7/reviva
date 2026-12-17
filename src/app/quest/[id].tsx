import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { Field, Notice } from '@/components/Field';
import { Chip } from '@/components/Chip';
import { CategoryChip, CategoryTile, RarityChip, XPBar, XPChip } from '@/components/Gamify';
import { Pop } from '@/components/motion';
import { useSafetyAck } from '@/components/SafetyAck';
import { Header, Screen, Section } from '@/components/Screen';
import { T } from '@/components/Text';
import { acceptQuest, deleteQuest, getUserQuest, skipQuest, updateQuest } from '@/lib/api';
import { activityLabel } from '@/lib/activities';
import { confirm } from '@/lib/confirm';
import { errorText } from '@/lib/format';
import type { UserQuest } from '@shared/api';
import { radius, space, useTheme } from '@/theme';

const DIFFICULTY = ['', 'Easy', 'Medium', 'Hard'];
const TYPE_LABEL = { daily: 'Daily', weekly: 'Weekly', stretch: 'Stretch' } as const;

export default function QuestDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { c, shadow } = useTheme();
  const [uq, setUq] = useState<UserQuest | null>(null);
  const { ask, sheet } = useSafetyAck();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState('');
  const [target, setTarget] = useState(1);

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
    if (!(await ask(uq.quest))) return;
    setBusy(true);
    try {
      await acceptQuest(uq.id, true);
      setUq({ ...uq, status: 'active' });
    } catch (e) {
      setError(errorText(e));
    }
    setBusy(false);
  };

  const startEdit = () => {
    setTitle(q.title);
    setTarget(q.targetCount);
    setEditing(true);
  };

  const saveEdit = async () => {
    if (title.trim().length < 3) return setError('Give the quest a name.');
    setBusy(true);
    try {
      setUq(await updateQuest(uq.id, { title: title.trim(), targetCount: target }));
      setEditing(false);
      setError(null);
    } catch (e) {
      setError(errorText(e));
    }
    setBusy(false);
  };

  const remove = async () => {
    if (
      !(await confirm({
        title: 'Remove this quest?',
        message: 'The quest goes. Proof you already posted for it stays on your profile.',
        confirmLabel: 'Remove',
        destructive: true,
      }))
    )
      return;
    try {
      await deleteQuest(uq.id);
      router.back();
    } catch (e) {
      setError(errorText(e));
    }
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
        uq.status === 'completed' && !q.custom ? null : (
          <View style={styles.footer}>
            {uq.status === 'completed' ? null : (
              <>
                {uq.status === 'offered' ? (
                  <Button block onPress={accept} loading={busy}>
                    Accept quest
                  </Button>
                ) : (
                  <Button
                    block
                    icon="camera"
                    onPress={() => router.push({ pathname: '/post/new', params: { uq: uq.id } })}
                  >
                    Post proof
                  </Button>
                )}
                {!q.custom ? (
                  <Button block variant="ghost" onPress={skip}>
                    Swap for another quest
                  </Button>
                ) : null}
              </>
            )}
            {q.custom ? (
              <>
                <Button block variant="secondary" icon="edit" onPress={startEdit}>
                  Edit quest
                </Button>
                <Button block variant="ghost" icon="trash" onPress={remove}>
                  Remove quest
                </Button>
              </>
            ) : null}
          </View>
        )
      }
    >
      <View style={[styles.hero, shadow.card, { backgroundColor: c.surfaceRaised, borderColor: c.line }]}>
        <View style={styles.heroTop}>
          <Pop>
            <CategoryTile activity={q.activity} size={64} muted={uq.status === 'completed'} />
          </Pop>
          <View style={styles.flex}>
            <T v="caption" color="inkMuted">
              {`${activityLabel(q.activity)} · ${TYPE_LABEL[q.type]}`}
            </T>
            <T v="display-md" accessibilityRole="header">
              {q.title}
            </T>
          </View>
        </View>
        <View style={styles.tags}>
          <XPChip xp={q.xp} />
          <RarityChip xp={q.xp} />
          <CategoryChip activity={q.activity} />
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
              accessible
              accessibilityRole="progressbar"
              accessibilityLabel={`${uq.progress} of ${q.targetCount} done`}
              accessibilityValue={{ min: 0, max: q.targetCount, now: uq.progress }}
            >
              <XPBar progress={uq.progress / q.targetCount} style={styles.track} />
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
      {editing ? (
        <Section title="Edit your quest">
          <Field label="Name" value={title} onChangeText={setTitle} maxLength={80} />
          <T v="label">Sessions to finish it</T>
          <View style={styles.tags}>
            {[1, 2, 3, 4, 5, 7, 10, 14].map((n) => (
              <Chip key={n} selected={target === n} onPress={() => setTarget(n)}>
                {String(n)}
              </Chip>
            ))}
          </View>
          <Button block onPress={saveEdit} loading={busy}>
            Save changes
          </Button>
          <Button block variant="ghost" onPress={() => setEditing(false)} disabled={busy}>
            Cancel
          </Button>
        </Section>
      ) : null}
      {error ? <Notice tone="danger">{error}</Notice> : null}
      {sheet}
    </Screen>
  );
}

const styles = StyleSheet.create({
  footer: { gap: space[2] },
  hero: { gap: space[3], padding: space[4], borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth * 2 },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  flex: { flex: 1, gap: 2 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  track: { marginTop: space[1] },
});
