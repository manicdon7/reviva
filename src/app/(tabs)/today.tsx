import type { UserQuest } from '@shared/api';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { Notice } from '@/components/Field';
import { ProgressRing } from '@/components/Gamify';
import { Icon } from '@/components/Icon';
import { FadeIn, useCountUp } from '@/components/motion';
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
  const { c, shadow } = useTheme();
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
  const xpEarned = all.filter((q) => q.status === 'completed').reduce((n, q) => n + q.quest.xp, 0);
  const xpOnTable = all.reduce((n, q) => n + q.quest.xp, 0);
  const shownXp = useCountUp(xpEarned);
  const first = me?.name?.split(' ')[0];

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
          title="This week"
          back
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
      <View style={styles.pad}>
        <T v="body" color="inkMuted">
          {first ? `Hey ${first}, go do the thing.` : 'Go do the thing.'}
        </T>
      </View>

      <FadeIn style={styles.heroWrap}>
        <View style={[styles.hero, shadow.card, { backgroundColor: c.surfaceRaised, borderColor: c.line }]}>
          <View style={styles.heroTop}>
            <ProgressRing progress={pct / 100} size={92} stroke={10} label="Quests done this week">
              <T v="display-md" style={styles.ringNum}>
                {`${done}/${all.length}`}
              </T>
              <T v="caption" color="inkMuted" style={styles.ringSub}>
                done
              </T>
            </ProgressRing>
            <View style={styles.flex}>
              <T v="micro" color="inkMuted">
                Your goal
              </T>
              {goal ? (
                <T v="title" accessibilityRole="header" numberOfLines={3}>
                  {goal.title}
                </T>
              ) : (
                <Button variant="ghost" size="sm" onPress={() => router.push('/settings')}>
                  Pick a main goal
                </Button>
              )}
              <View style={styles.xpRow}>
                <Icon name="zap" size={16} color="xpText" />
                <T v="body-strong" color="xpText">{`${shownXp} XP`}</T>
                <T v="caption" color="inkMuted">{`of ${xpOnTable} this week`}</T>
              </View>
            </View>
          </View>
          <T v="body-sm" color="inkMuted">
            {!all.length
              ? 'No quests yet this week.'
              : done === all.length
                ? 'Every quest done. You are on a roll.'
                : done > 0
                  ? `${done} down, ${all.length - done} to go. You're on a roll.`
                  : 'Your week starts with one quest. Pick one below.'}
          </T>
          {streak.ended ? (
            <T v="body-sm" color="inkMuted">{`Your streak reached ${streak.endedAt} days. Start a new one today.`}</T>
          ) : null}
        </View>
      </FadeIn>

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
        <EmptyState icon="target" title="No quests yet." body="Your first quest is one tap away." />
      ) : null}

      <View style={styles.list}>
        {all.map((uq, i) => (
          <FadeIn key={uq.id} index={i + 1}>
            <QuestRow uq={uq} onPress={() => router.push(`/quest/${uq.id}`)} />
          </FadeIn>
        ))}
      </View>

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
  flex: { flex: 1, gap: 4 },
  heroWrap: { paddingHorizontal: space[4], paddingTop: space[3] },
  hero: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth * 2, padding: space[4], gap: space[3] },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: space[4] },
  ringNum: { fontSize: 22, lineHeight: 24 },
  ringSub: { marginTop: -2 },
  xpRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  weekHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: space[4],
    paddingTop: space[5],
    paddingBottom: space[3],
  },
  list: { paddingHorizontal: space[4], gap: space[3] },
  pad: { paddingHorizontal: space[4], paddingTop: space[3] },
  center: { textAlign: 'center' },
});
