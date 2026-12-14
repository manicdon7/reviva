import { StyleSheet, View } from 'react-native';
import { radius, space, useTheme } from '@/theme';
import { Icon } from './Icon';
import { T } from './Text';

/** Current run of days with a completed quest. Once per screen. */
export function StreakBadge({ days, label }: { days: number; label?: string }) {
  const { c } = useTheme();
  return (
    <View
      style={[styles.badge, { backgroundColor: c.brand }]}
      accessibilityRole="text"
      accessibilityLabel={`${days} day streak${label ? `, ${label}` : ''}`}
    >
      <Icon name="flame" size={16} color="onBrand" />
      <T v="label" color="onBrand">
        {days === 1 ? '1 day' : `${days} days`}
      </T>
      {label ? (
        <T v="label" color="onBrand" style={styles.extra}>
          {label}
        </T>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: space[1],
    minHeight: 28,
    paddingHorizontal: space[3],
    borderRadius: radius.pill,
  },
  extra: { fontWeight: '500', marginLeft: space[1] },
});
