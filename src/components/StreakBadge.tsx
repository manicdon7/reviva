import { StyleSheet, View } from 'react-native';
import { radius, useTheme } from '@/theme';
import { Icon } from './Icon';
import { Pop } from './motion';
import { T } from './Text';

/** "7 day streak": a gold-wash pill with a flame that pops in when the number changes. */
export function StreakBadge({ days }: { days: number }) {
  const { c } = useTheme();
  return (
    <View
      style={[styles.badge, { backgroundColor: c.goldTint }]}
      accessibilityRole="text"
      accessibilityLabel={`${days} day streak`}
    >
      <Pop trigger={days} appear={false}>
        <Icon name="flame" size={17} color="respect" />
      </Pop>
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
    minHeight: 30,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
  },
});
