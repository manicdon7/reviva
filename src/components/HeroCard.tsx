import { StyleSheet, View } from 'react-native';
import { radius, space, useTheme } from '@/theme';
import { StreakBadge } from './StreakBadge';
import { T } from './Text';

/** The loudest thing on Today: your goal, your streak and how far through the week you are. */
export function HeroCard({
  name,
  goal,
  streakDays,
  streakEnded,
  done,
  total,
}: {
  name: string;
  goal: string | null;
  streakDays: number;
  /** Length of a streak that just ended, to say so plainly. */
  streakEnded?: number;
  done: number;
  total: number;
}) {
  const { c } = useTheme();
  const pct = total ? Math.min(1, done / total) : 0;
  return (
    <View style={[styles.card, { backgroundColor: c.deep }]}>
      <T v="body-sm" color="onDeep" style={styles.soft}>
        {name ? `Hey ${name.split(' ')[0]}` : 'Hey'}
      </T>
      <T v="display-md" color="onDeep" accessibilityRole="header">
        {goal ?? 'Pick a main goal in Settings'}
      </T>
      <View style={styles.row}>
        {streakDays > 0 ? (
          <StreakBadge days={streakDays} />
        ) : (
          <T v="body-sm" color="onDeep" style={styles.soft}>
            {streakEnded
              ? `Streak ended at ${streakEnded} days. Start again today.`
              : 'Finish a quest today to start a streak.'}
          </T>
        )}
      </View>
      <View
        style={[styles.track, { backgroundColor: 'rgba(255,255,255,0.22)' }]}
        accessibilityRole="progressbar"
        accessibilityLabel="Quests done this week"
        accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }}
      >
        <View style={[styles.fill, { width: `${pct * 100}%`, backgroundColor: c.lime }]} />
      </View>
      <T v="caption" color="onDeep" style={styles.soft}>
        {total ? `${done} of ${total} quests done this week` : 'No quests yet this week'}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, padding: space[5], gap: space[3] },
  row: { flexDirection: 'row', alignItems: 'center' },
  soft: { opacity: 0.82 },
  track: { height: 10, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
});
