import { Pressable, StyleSheet, View } from 'react-native';
import { radius, space, useTheme } from '@/theme';
import { Button } from './Button';
import { Chip } from './Chip';
import { Icon } from './Icon';
import { T } from './Text';

/** A planned meetup at a public place. Full meetups show "Full"; people who joined still see "Joined". */
export function MeetupCard({
  day,
  time,
  title,
  place,
  going,
  max,
  joined,
  tags,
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
  tags?: string[];
  onJoin?: () => void;
  onPress?: () => void;
}) {
  const { c } = useTheme();
  const full = !!max && going >= max;
  return (
    <View style={[styles.card, { backgroundColor: c.surfaceRaised, borderColor: c.line }]}>
      <Pressable onPress={onPress} disabled={!onPress} accessibilityRole="button" style={styles.details}>
        <View style={styles.when}>
          <T v="display-md">{day}</T>
          <T v="caption" color="inkMuted">
            {time}
          </T>
        </View>
        <View style={styles.body}>
          <T v="title" numberOfLines={2}>
            {title}
          </T>
          <View style={styles.line}>
            <Icon name="map-pin" size={14} color="inkMuted" />
            <T v="body-sm" color="inkMuted" numberOfLines={1} style={styles.flex}>
              {place}
            </T>
          </View>
          <View style={styles.line}>
            <Icon name="users" size={14} color="inkMuted" />
            <T v="caption" color="inkMuted">{`${going}${max ? ` of ${max}` : ''} going`}</T>
          </View>
          {tags && tags.length ? (
            <View style={styles.tags}>
              {tags.map((t) => (
                <Chip key={t} tone="soft">
                  {t}
                </Chip>
              ))}
            </View>
          ) : null}
        </View>
      </Pressable>
      {onJoin ? (
        <Button size="sm" variant={joined ? 'outline' : 'primary'} disabled={full && !joined} onPress={onJoin}>
          {joined ? 'Joined' : full ? 'Full' : 'Join'}
        </Button>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[4],
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: space[4],
  },
  details: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space[4] },
  when: { alignItems: 'center', minWidth: 56 },
  body: { flex: 1, gap: 2 },
  line: { flexDirection: 'row', alignItems: 'center', gap: space[1] },
  flex: { flex: 1 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: space[1], marginTop: space[1] },
});
