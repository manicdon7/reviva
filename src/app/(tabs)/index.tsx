import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { Notice } from '@/components/Field';
import { QuestCard } from '@/components/QuestCard';
import { HeroCard } from '@/components/HeroCard';
import { MessagesButton } from '@/components/MessagesButton';
import { Header, Screen, Section } from '@/components/Screen';
import { acceptQuest, getThisWeek } from '@/lib/api';
import { activityIcon, activityLabel } from '@/lib/activities';
import { useAuth } from '@/lib/auth';
import { errorText, liveStreak } from '@/lib/format';
import type { UserQuest } from '@shared/api';

export default function Today() {
  const { me, refreshMe } = useAuth();
  const router = useRouter();
  const [quests, setQuests] = useState<UserQuest[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // One request at a time, so loading on mount and on focus never doubles up.
  const inflight = useRef<Promise<void> | null>(null);
  const load = useCallback(() => {
    inflight.current ??= (async () => {
      try {
        const [q] = await Promise.all([getThisWeek(), refreshMe()]); // refreshMe keeps the streak current
        setQuests(q);
        setError(null);
      } catch (e) {
        setError(errorText(e));
      } finally {
        inflight.current = null;
      }
    })();
    return inflight.current;
  }, [refreshMe]);

  // Right after sign-in or onboarding this tab mounts before the router reports it as focused,
  // so a focus listener alone misses the first load. Load on mount too.
  useEffect(() => {
    void load();
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      void load();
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
      <Header title="This week" right={<MessagesButton />} />

      <HeroCard
        name={me?.name ?? ''}
        goal={goal?.title ?? null}
        streakDays={s.days}
        streakEnded={s.ended ? s.endedAt : undefined}
        done={done}
        total={(quests ?? []).length}
      />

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
      activity={activityLabel(q.activity)}
      type={q.type}
      icon={activityIcon(q.activity)}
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
