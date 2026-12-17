import type { UserQuest } from '@shared/api';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useAuth } from '@/lib/auth';
import { liveStreak } from '@/lib/format';
import { radius, space, useTheme } from '@/theme';
import { ProgressRing } from './Gamify';
import { Icon } from './Icon';
import { FadeIn, Pop, Squish, useCountUp } from './motion';
import { QuestRow } from './QuestRow';
import { Stamp, tiltFor } from './Stamp';
import { T } from './Text';

/** Morning, afternoon, evening or night, for the greeting. */
export function partOfDay(date = new Date()) {
  const h = date.getHours();
  if (h >= 5 && h < 12) return 'morning' as const;
  if (h >= 12 && h < 17) return 'afternoon' as const;
  if (h >= 17 && h < 22) return 'evening' as const;
  return 'night' as const;
}

const DATE = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });

/**
 * The top of Today: a greeting with the streak, this week's card (a ring for quests done, XP earned and
 * the week's passport stamps, with dashed slots still to earn), and the next quests.
 */
export function PassportPage({ quests }: { quests: UserQuest[] | null }) {
  const { c, shadow } = useTheme();
  const { me } = useAuth();
  const router = useRouter();
  const streak = liveStreak(me?.streak ?? null).days;
  const all = quests ?? [];
  const done = all.filter((q) => q.status === 'completed');
  const open = all.filter((q) => q.status !== 'completed');
  const xp = done.reduce((n, q) => n + q.quest.xp, 0);
  const shownXp = useCountUp(xp);
  const slots = Math.min(Math.max(all.length, 5), 6);
  const first = me?.name?.split(' ')[0];
  const moment = partOfDay();
  const greeting = moment === 'night' ? 'Hey' : `Good ${moment}`;

  return (
    <View style={styles.wrap}>
      <View style={styles.top}>
        <View style={styles.flex}>
          <T v="body-sm" color="inkMuted">
            {DATE.format(new Date())}
          </T>
          <T v="display-serif" accessibilityRole="header" numberOfLines={1}>
            {first ? `${greeting}, ${first}` : greeting}
          </T>
        </View>
        {streak > 0 ? (
          <Pop>
            <View
              style={[styles.streak, { backgroundColor: c.goldTint }]}
              accessible
              accessibilityLabel={`${streak} day streak`}
            >
              <Icon name="flame" size={18} color="respect" />
              <T v="dots" style={styles.streakNum}>
                {String(streak)}
              </T>
            </View>
          </Pop>
        ) : null}
      </View>

      <FadeIn>
        <Squish
          onPress={() => router.push('/today')}
          accessibilityRole="button"
          accessibilityLabel={`This week: ${done.length} of ${all.length} quests done, ${xp} XP. Open this week's quests`}
          scaleTo={0.98}
          style={[styles.card, shadow.card, { backgroundColor: c.surfaceRaised, borderColor: c.line }]}
        >
          <View style={styles.cardHead}>
            <ProgressRing progress={all.length ? done.length / all.length : 0} size={54} stroke={6}>
              <T v="name">{`${done.length}/${all.length || 0}`}</T>
            </ProgressRing>
            <View style={styles.flex}>
              <T v="title">This week</T>
              <T v="body-sm" color="inkMuted">
                {!all.length
                  ? 'Your quests are on the way.'
                  : done.length === all.length
                    ? 'Every quest done. Legend.'
                    : `${all.length - done.length} to go${xp ? ` · ` : ''}`}
                {xp && done.length !== all.length ? (
                  <T v="body-sm" color="xpText" style={styles.bold}>{`+${shownXp} XP`}</T>
                ) : null}
              </T>
            </View>
            <Icon name="chevron-right" size={18} color="inkMuted" />
          </View>
          <View style={styles.stamps}>
            {Array.from({ length: slots }, (_, i) => {
              const uq = done[i];
              return uq ? (
                <Stamp key={uq.id} activity={uq.quest.activity} size={46} tilt={tiltFor(uq.id)} />
              ) : (
                <Stamp key={`empty-${i}`} empty size={46} />
              );
            })}
          </View>
        </Squish>
      </FadeIn>

      {open.length ? (
        <View style={styles.next}>
          <View style={styles.nextHead}>
            <T v="title" accessibilityRole="header" aria-level={2} style={styles.flex}>
              Up next
            </T>
            <Squish onPress={() => router.push('/today')} accessibilityRole="link" hitSlop={10}>
              <T v="body-strong" color="accentText">
                See all
              </T>
            </Squish>
          </View>
          {open.slice(0, 2).map((uq, i) => (
            <FadeIn key={uq.id} index={i + 1}>
              <QuestRow uq={uq} onPress={() => router.push(`/quest/${uq.id}`)} />
            </FadeIn>
          ))}
        </View>
      ) : null}

      <View style={styles.circleHead}>
        <T v="title" accessibilityRole="header" aria-level={2}>
          From your circle
        </T>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space[5], paddingTop: space[1] },
  flex: { flex: 1, gap: 2 },
  bold: { fontWeight: '700' },
  top: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[4] },
  streak: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingLeft: 10,
    paddingRight: 12,
    height: 36,
    borderRadius: radius.pill,
  },
  streakNum: { fontSize: 16, lineHeight: 20 },
  card: {
    marginHorizontal: space[4],
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth * 2,
    padding: space[4],
    gap: space[4],
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  stamps: { flexDirection: 'row', gap: 4, flexWrap: 'wrap' },
  next: { paddingHorizontal: space[4], gap: space[3] },
  nextHead: { flexDirection: 'row', alignItems: 'center' },
  circleHead: { paddingHorizontal: space[4] },
});
