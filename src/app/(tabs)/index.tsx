import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { Notice } from '@/components/Field';
import { QuestCard } from '@/components/QuestCard';
import { Header, IconButton, Screen, Section } from '@/components/Screen';
import { StreakBadge } from '@/components/StreakBadge';
import { T } from '@/components/Text';
import { acceptQuest, getThisWeek } from '@/lib/api';
import { ACTIVITY_ICON, ACTIVITY_LABEL } from '@/lib/activities';
import { useAuth } from '@/lib/auth';
import { errorText, liveStreak } from '@/lib/format';
import type { UserQuest } from '@shared/api';
import { space } from '@/theme';

export default function Today() {
  const { me, refreshMe } = useAuth();
  const router = useRouter();
  const [quests, setQuests] = useState<UserQuest[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [q] = await Promise.all([getThisWeek(), refreshMe()]); // refreshMe keeps the streak current
      setQuests(q);
      setError(null);
    } catch (e) {
      setError(errorText(e));
    }
  }, [refreshMe]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const accept = async (id: string) => {
    setQuests((qs) => qs?.map((q) => (q.id === id ? { ...q, status: 'active' } : q)) ?? null);
    try {
      await acceptQuest(id);
    } catch (e) {
      setError(errorText(e));
      load();
    }
  };

  const s = liveStreak(me?.streak ?? null);
  const goal = me?.goal ?? null;
  const library = (quests ?? []).filter((q) => !q.quest.custom).slice(0, 3);
  const custom = (quests ?? []).filter((q) => q.quest.custom);
  const done = (quests ?? []).filter((q) => q.status === 'completed').length;

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <Header
        title="This week"
        right={<IconButton icon="message-circle" label="Messages" onPress={() => router.push('/chats')} />}
      />

      <View style={styles.status}>
        {s.days > 0 ? <StreakBadge days={s.days} /> : null}
        {s.ended ? <T v="body-sm" color="inkMuted">{`Streak ended at ${s.endedAt} days. Start again today.`}</T> : null}
        {goal ? <T v="body-sm" color="inkMuted">{`Goal: ${goal.title}`}</T> : null}
        {quests && quests.length ? (
          <T v="caption" color="inkMuted">{`${done} of ${quests.length} quests done`}</T>
        ) : null}
      </View>

      {error ? <Notice tone="danger">{error}</Notice> : null}

      {quests && library.length === 0 && custom.length === 0 ? (
        <EmptyState
          icon="target"
          title="No quests yet."
          body="Add one of your own to start this week."
          action={<Button onPress={() => router.push('/quest/new')}>Add a quest</Button>}
        />
      ) : null}

      {library.map((uq) => (
        <QuestItem key={uq.id} uq={uq} onAccept={() => accept(uq.id)} onPress={() => router.push(`/quest/${uq.id}`)} />
      ))}

      {custom.length ? (
        <Section title="Your own quests">
          {custom.map((uq) => (
            <QuestItem key={uq.id} uq={uq} onPress={() => router.push(`/quest/${uq.id}`)} />
          ))}
        </Section>
      ) : null}

      {quests && (library.length || custom.length) ? (
        <Button variant="outline" icon="plus" onPress={() => router.push('/quest/new')}>
          Add your own quest
        </Button>
      ) : null}
    </Screen>
  );
}

function QuestItem({ uq, onAccept, onPress }: { uq: UserQuest; onAccept?: () => void; onPress: () => void }) {
  const q = uq.quest;
  const multi = q.targetCount > 1;
  return (
    <QuestCard
      title={q.title}
      activity={ACTIVITY_LABEL[q.activity]}
      type={q.type}
      icon={ACTIVITY_ICON[q.activity]}
      xp={q.xp}
      progress={uq.status === 'offered' ? undefined : uq.progress / q.targetCount}
      progressLabel={`${uq.progress} of ${q.targetCount} done`}
      meta={
        uq.status === 'offered'
          ? q.description
          : multi
            ? `${uq.progress} of ${q.targetCount} done`
            : uq.status === 'completed'
              ? 'Done'
              : 'Post proof when you finish'
      }
      accepted={uq.status !== 'offered'}
      completed={uq.status === 'completed'}
      onAccept={uq.status === 'offered' ? onAccept : undefined}
      onPress={onPress}
    />
  );
}

const styles = StyleSheet.create({
  status: { gap: space[2] },
});
