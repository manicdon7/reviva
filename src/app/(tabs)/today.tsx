import type { UserQuest } from '@shared/api';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { Notice } from '@/components/Field';
import { QuestRow } from '@/components/QuestRow';
import { Header, Screen } from '@/components/Screen';
import { StreakBadge } from '@/components/StreakBadge';
import { T } from '@/components/Text';
import { getThisWeek } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { errorText, liveStreak } from '@/lib/format';
import { radius, space, useTheme } from '@/theme';

/** Today: your goal, this week's quests, and the one main action, Post proof. */
export default function Today() {
  const { c } = useTheme();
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

  // Right after sign-in or onboarding this tab can mount before the router reports it as focused,
  // so a focus listener alone misses the first load. Load on mount too.
  useEffect(() => {
    void load();
  }, [load]);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const streak = liveStreak(me?.streak ?? null);
  const goal = me?.goal ?? null;
  const all = quests ?? [];
  const done = all.filter((q) => q.status === 'completed').length;
  const open = all.filter((q) => q.status !== 'completed');
  const pct = all.length ? Math.round((done / all.length) * 100) : 0;

  return (
    <Screen
      padded={false}
      refreshing={refreshing}
      onRefresh={async () => {
        setRefreshing(true);
        await load();
        setRefreshing(false);
      }}
      header={
        <Header
          title="Today"
          right={
            streak.days > 0 ? (
              <View style={styles.pill}>
                <StreakBadge days={streak.days} />
              </View>
            ) : null
          }
        />
      }
      footer={
        quests ? (
          <>
            <Button block icon="camera" onPress={() => router.push('/post/new')} disabled={open.length === 0}>
              Post proof
            </Button>
            {open.length === 0 && all.length ? (
              <T v="caption" color="inkMuted" style={styles.center}>
                Every quest this week is done. Add your own to keep going.
              </T>
            ) : null}
          </>
        ) : null
      }
    >
      <View style={[styles.goal, { borderBottomColor: c.line }]}>
        <T v="micro" color="inkMuted">
          Your goal
        </T>
        {goal ? (
          <T v="display-md" accessibilityRole="header">
            {goal.title}
          </T>
        ) : (
          <Button variant="ghost" onPress={() => router.push('/settings')}>
            Pick a main goal
          </Button>
        )}
        <View
          style={[styles.track, { backgroundColor: c.line }]}
          accessibilityRole="progressbar"
          accessibilityLabel="Quests done this week"
          accessibilityValue={{ min: 0, max: 100, now: pct }}
        >
          <View style={[styles.fill, { width: `${pct}%`, backgroundColor: c.brand }]} />
        </View>
        <View style={styles.between}>
          <T v="body-sm" color="inkMuted">
            {all.length ? `${done} of ${all.length} quests done this week` : 'No quests yet this week'}
          </T>
          <T v="label">{`${pct}%`}</T>
        </View>
        {streak.ended ? (
          <T v="body-sm" color="inkMuted">{`Streak ended at ${streak.endedAt} days. Start again today.`}</T>
        ) : null}
      </View>

      {error ? (
        <View style={styles.pad}>
          <Notice tone="danger">{error}</Notice>
        </View>
      ) : null}

      <View style={styles.weekHead}>
        <T v="title" accessibilityRole="header" aria-level={2}>
          This week
        </T>
        {all.length ? <T v="body-sm" color="inkMuted">{`${done} of ${all.length} done`}</T> : null}
      </View>

      {quests && all.length === 0 ? (
        <EmptyState icon="target" title="No quests yet." body="Add one of your own to start this week." />
      ) : null}

      {all.map((uq) => (
        <QuestRow key={uq.id} uq={uq} onPress={() => router.push(`/quest/${uq.id}`)} />
      ))}

      <View style={styles.pad}>
        <Button variant="ghost" icon="plus" onPress={() => router.push('/quest/new')}>
          Add your own quest
        </Button>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pill: { marginRight: space[2] },
  goal: {
    paddingHorizontal: space[4],
    paddingTop: space[3],
    paddingBottom: space[4],
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth * 2,
  },
  track: { height: 6, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  weekHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: space[4],
    paddingTop: space[4],
    paddingBottom: space[1],
  },
  pad: { paddingHorizontal: space[4], paddingTop: space[3] },
  center: { textAlign: 'center' },
});
