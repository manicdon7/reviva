import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { tap } from '@/lib/haptics';
import { radius, space, useTheme } from '@/theme';
import { Icon, type IconName } from './Icon';
import { Squish } from './motion';
import { T } from './Text';

/**
 * Two kinds:
 * - filter chips (default): soft pills; the selected one turns ink. With onPress they are toggles
 *   that squish and tick.
 * - tags (`tone="tag"`): small coral-wash labels such as "Daily", "Personal best".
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
  const bg = selected ? c.deep : c.surfaceRaised;
  const fg = selected ? 'onDeep' : 'ink';
  const inner = (
    <>
      {icon ? <Icon name={icon} size={15} color={fg} /> : null}
      <T v="label" color={fg}>
        {children}
      </T>
    </>
  );
  const look = [styles.pill, { backgroundColor: bg, borderColor: selected ? c.deep : c.line }];
  if (!onPress) return <View style={look}>{inner}</View>;
  return (
    <Squish
      onPress={() => {
        tap();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={typeof children === 'string' ? children : undefined}
      accessibilityState={{ selected: !!selected }}
      hitSlop={6}
      scaleTo={0.94}
      style={look}
    >
      {inner}
    </Squish>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    minHeight: 34,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: space[1],
    minHeight: 24,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
  },
  tagText: { fontSize: 12 },
});
