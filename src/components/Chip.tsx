import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { radius, space, useTheme } from '@/theme';
import { Icon, type IconName } from './Icon';
import { T } from './Text';

/**
 * Two kinds, from the kit:
 * - filter chips (default): grey pills; the selected one turns ink. With onPress they are toggles.
 * - tags (`tone="tag"`): small green labels such as "Daily", "+40 XP", "Personal best".
 */
export function Chip({
  children,
  tone = 'plain',
  icon,
  selected,
  onPress,
}: {
  children: ReactNode;
  tone?: 'plain' | 'tag';
  icon?: IconName;
  selected?: boolean;
  onPress?: () => void;
}) {
  const { c } = useTheme();
  if (tone === 'tag') {
    return (
      <View style={[styles.tag, { backgroundColor: c.brandTint }]}>
        {icon ? <Icon name={icon} size={13} color="accentText" /> : null}
        <T v="label" color="accentText" style={styles.tagText}>
          {children}
        </T>
      </View>
    );
  }
  const bg = selected ? c.deep : c.surfaceSunk;
  const fg = selected ? 'onDeep' : 'ink';
  const inner = (
    <>
      {icon ? <Icon name={icon} size={15} color={fg} /> : null}
      <T v="label" color={fg}>
        {children}
      </T>
    </>
  );
  if (!onPress) return <View style={[styles.pill, { backgroundColor: bg }]}>{inner}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={typeof children === 'string' ? children : undefined}
      accessibilityState={{ selected: !!selected }}
      hitSlop={6}
      style={({ pressed }) => [styles.pill, { backgroundColor: pressed && !selected ? c.line : bg }]}
    >
      {inner}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    minHeight: 32,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
  },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: space[1],
    minHeight: 24,
    paddingHorizontal: 10,
    borderRadius: radius.sm,
  },
  tagText: { fontSize: 12 },
});
