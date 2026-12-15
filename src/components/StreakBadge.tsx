import { StyleSheet, View } from 'react-native';
import { radius, useTheme } from '@/theme';
import { Icon } from './Icon';
import { T } from './Text';

/** "7 day streak": a grey pill with a green flame. */
export function StreakBadge({ days }: { days: number }) {
  const { c } = useTheme();
  return (
    <View
      style={[styles.badge, { backgroundColor: c.surfaceSunk }]}
      accessibilityRole="text"
      accessibilityLabel={`${days} day streak`}
    >
      <Icon name="flame" size={16} color="accentText" />
      <T v="label">{`${days} day streak`}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    minHeight: 28,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
  },
});
