import { Pressable, StyleSheet, View } from 'react-native';
import { radius, space, useTheme } from '@/theme';
import { Button } from './Button';
import { T } from './Text';

/** A meetup row: date tile, what and where, head count, and Join / Joined / Full. */
export function MeetupCard({
  day,
  time,
  title,
  place,
  going,
  max,
  joined,
  note,
  onJoin,
  onPress,
}: {
  day: string;
  time: string;
  title: string;
  place: string;
  going: number;
  max?: number;
  joined?: boolean;
  /** Extra line such as "Beginner-friendly". */
  note?: string;
  onJoin?: () => void;
  onPress?: () => void;
}) {
  const { c } = useTheme();
  const full = !!max && going >= max;
  return (
    <View style={[styles.row, { borderBottomColor: c.line }]}>
      <Pressable onPress={onPress} disabled={!onPress} accessibilityRole="button" style={styles.details}>
        <View style={[styles.tile, { backgroundColor: c.surfaceSunk }]}>
          <T v="body-strong" style={styles.day}>
            {day}
          </T>
          <T v="micro" color="inkMuted" style={styles.time}>
            {time}
          </T>
        </View>
        <View style={styles.body}>
          <T v="body-strong" numberOfLines={2}>
            {title}
          </T>
          <T v="body-sm" color="inkMuted" numberOfLines={1}>
            {place}
          </T>
          <T v="caption" color="inkMuted">
            {[`${going}${max ? ` of ${max}` : ''} going`, note].filter(Boolean).join(' · ')}
          </T>
        </View>
      </Pressable>
      {onJoin ? (
        <Button
          size="sm"
          variant={joined || full ? 'secondary' : 'primary'}
          disabled={full && !joined}
          onPress={onJoin}
        >
          {joined ? 'Joined' : full ? 'Full' : 'Join'}
        </Button>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: space[4],
    paddingVertical: space[3],
    borderBottomWidth: StyleSheet.hairlineWidth * 2,
  },
  details: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14 },
  tile: { width: 52, height: 52, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  day: { fontFamily: 'PublicSans_700Bold', lineHeight: 18 },
  time: { fontSize: 10, lineHeight: 12, textTransform: 'none', letterSpacing: 0 },
  body: { flex: 1, gap: 1 },
});
