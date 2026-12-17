import type { UserQuest } from '@shared/api';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useAuth } from '@/lib/auth';
import { liveStreak } from '@/lib/format';
import { fonts, radius, space, useTheme } from '@/theme';
import { FadeIn, Squish, useCountUp } from './motion';
import { QuestRow } from './QuestRow';
import { Stamp, tiltFor } from './Stamp';
import { T } from './Text';

/** The golden-hour moment: the app's tint follows the real sky. */
export function skyMoment(date = new Date()) {
  const h = date.getHours();
  if (h >= 5 && h < 11) return 'dawn' as const;
  if (h >= 11 && h < 16) return 'day' as const;
  if (h >= 16 && h < 20) return 'dusk' as const;
  return 'night' as const;
}

const SKY = {
  light: { dawn: '#FFE9DF', day: '#E3F2FA', dusk: '#EEE8FF', night: '#E8E3EF' },
  dark: { dawn: '#3A2620', day: '#1C3340', dusk: '#2E2747', night: '#221E2A' },
} as const;

const DATE = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });

/**
 * The top of Today: the date and time of day on a sky-tinted ground, the streak, this week's passport
 * page (a stamp for every quest finished, dashed slots for the rest, XP earned), and the next quests.
 */
export function PassportPage({ quests }: { quests: UserQuest[] | null }) {
  const { c, scheme, shadow } = useTheme();
  const { me } = useAuth();
  const router = useRouter();
  const moment = skyMoment();
  const streak = liveStreak(me?.streak ?? null).days;
  const all = quests ?? [];
  const done = all.filter((q) => q.status === 'completed');
  const open = all.filter((q) => q.status !== 'completed');
  const xp = done.reduce((n, q) => n + q.quest.xp, 0);
  const shownXp = useCountUp(xp);
  const slots = Math.min(Math.max(all.length, 5), 6);
  const first = me?.name?.split(' ')[0];

  return (
    <View style={styles.wrap}>
      <View style={[styles.sky, { backgroundColor: SKY[scheme][moment] }]}>
        <View style={styles.top}>
          <View style={styles.flex}>
            <T v="body-sm" color="inkMuted">{`${DATE.format(new Date())} · ${moment}`}</T>
            <T v="display-xl" accessibilityRole="header">
              {first ? `Hey ${first}` : 'Today'}
            </T>
          </View>
          {streak > 0 ? (
            <View
              style={[styles.streak, { backgroundColor: c.sunny }]}
              accessible
              accessibilityLabel={`${streak} day streak`}
            >
              <T style={[styles.streakNum, { color: c.ink }]}>{String(streak)}</T>
              <T v="label">day streak</T>
            </View>
          ) : null}
        </View>

        <FadeIn style={[styles.card, shadow.card, { backgroundColor: c.surfaceRaised, borderColor: c.line }]}>
          <View style={styles.cardHead}>
            <T v="title" style={styles.flex}>
              {"This week's passport page"}
            </T>
            {xp > 0 ? <T style={[styles.xp, { color: c.xpText }]}>{`+${shownXp} XP`}</T> : null}
          </View>
          <View
            style={styles.stamps}
            accessible
            accessibilityLabel={`${done.length} of ${all.length || slots} quests stamped this week`}
          >
            {Array.from({ length: slots }, (_, i) => {
              const uq = done[i];
              return uq ? (
                <Stamp key={uq.id} activity={uq.quest.activity} size={50} tilt={tiltFor(uq.id)} />
              ) : (
                <Stamp key={`empty-${i}`} empty size={50} />
              );
            })}
          </View>
          <T v="body-sm" color="inkMuted">
            {!all.length
              ? 'Pick a quest below and earn your first stamp this week.'
              : done.length === all.length
                ? 'Every quest stamped this week. Go do one more thing.'
                : done.length
                  ? `${done.length} of ${all.length} stamped. ${all.length - done.length} to go.`
                  : 'Your passport page is empty. Your first stamp is one quest away.'}
          </T>
        </FadeIn>
      </View>

      {open.length ? (
        <View style={styles.next}>
          <View style={styles.nextHead}>
            <T v="display-md" accessibilityRole="header" aria-level={2} style={styles.flex}>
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
        <T v="display-md" accessibilityRole="header" aria-level={2}>
          From your circle
        </T>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space[5] },
  flex: { flex: 1 },
  sky: {
    paddingHorizontal: space[4],
    paddingTop: space[2],
    paddingBottom: space[4],
    gap: space[4],
    borderBottomLeftRadius: radius.xl + 4,
    borderBottomRightRadius: radius.xl + 4,
  },
  top: { flexDirection: 'row', alignItems: 'flex-end', gap: space[3] },
  streak: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    marginBottom: 4,
  },
  streakNum: { fontFamily: fonts.dots, fontSize: 20, lineHeight: 22 },
  card: { borderRadius: radius.lg + 2, borderWidth: StyleSheet.hairlineWidth, padding: space[4], gap: space[3] },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  xp: { fontFamily: fonts.dots, fontSize: 17, lineHeight: 20 },
  stamps: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  next: { paddingHorizontal: space[4], gap: space[3] },
  nextHead: { flexDirection: 'row', alignItems: 'center' },
  circleHead: { paddingHorizontal: space[4], marginBottom: -space[2] },
});
