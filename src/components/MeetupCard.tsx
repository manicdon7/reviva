import { StyleSheet, View } from 'react-native';
import { fonts, radius, space, useTheme } from '@/theme';
import { Button } from './Button';
import { Squish } from './motion';
import { T } from './Text';

/** A meetup card: a coral-wash date tile, what and where, a head-count bar, and Join / Joined / Full. */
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
  const { c, shadow } = useTheme();
  const full = !!max && going >= max;
  const left = max ? max - going : null;
  return (
    <View style={[styles.card, shadow.card, { backgroundColor: c.surfaceRaised, borderColor: c.line }]}>
      <Squish
        onPress={onPress}
        disabled={!onPress}
        accessibilityRole="button"
        scaleTo={0.98}
        outerStyle={styles.flex}
        style={styles.details}
      >
        <View style={[styles.tile, { backgroundColor: joined ? c.coral : c.brandTint }]}>
          <T color={joined ? 'onCoral' : 'accentText'} style={styles.day}>
            {day}
          </T>
          <T v="caption" color={joined ? 'onCoral' : 'accentText'} style={styles.time}>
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
            {[
              `${going}${max ? ` of ${max}` : ''} going`,
              left != null && left > 0 && left <= 3 ? `${left} ${left === 1 ? 'spot' : 'spots'} left` : null,
              note,
            ]
              .filter(Boolean)
              .join(' · ')}
          </T>
        </View>
      </Squish>
      {onJoin ? (
        <Button
          size="sm"
          variant={joined ? 'secondary' : full ? 'outline' : 'primary'}
          icon={joined ? 'check' : undefined}
          disabled={full && !joined}
          onPress={onJoin}
        >
          {joined ? 'Joined' : full ? 'Full' : "I'm in"}
        </Button>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    marginHorizontal: space[4],
    marginBottom: space[3],
    padding: space[3],
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  flex: { flex: 1 },
  details: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  tile: { width: 56, height: 60, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  day: { fontFamily: fonts.display800, fontSize: 18, lineHeight: 21 },
  time: { fontSize: 11, lineHeight: 13 },
  body: { flex: 1, gap: 2 },
});
