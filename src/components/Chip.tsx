import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { radius, space, useTheme } from '@/theme';
import { Icon, type IconName } from './Icon';
import { T } from './Text';

export type ChipTone = 'plain' | 'soft' | 'cyan' | 'lime' | 'brand';

/** Quest types: cyan daily, lime weekly, brand stretch. With onPress it is a toggle. */
export function Chip({
  children,
  tone = 'plain',
  icon,
  selected,
  onPress,
}: {
  children: ReactNode;
  tone?: ChipTone;
  icon?: IconName;
  selected?: boolean;
  onPress?: () => void;
}) {
  const { c } = useTheme();
  const tones = {
    plain: { bg: c.surfaceRaised, fg: 'ink', border: c.lineStrong },
    soft: { bg: c.brandTint, fg: 'ink', border: 'transparent' },
    cyan: { bg: c.cyan, fg: 'inkOnBright', border: 'transparent' },
    lime: { bg: c.lime, fg: 'inkOnBright', border: 'transparent' },
    brand: { bg: c.brand, fg: 'onBrand', border: 'transparent' },
  } as const;
  const t = selected ? { bg: c.brandTint, fg: 'ink' as const, border: c.brand } : tones[tone];
  const inner = (
    <>
      {icon ? <Icon name={icon} size={14} color={t.fg} /> : null}
      <T v="label" color={t.fg}>
        {children}
      </T>
    </>
  );
  const style = [styles.chip, { backgroundColor: t.bg, borderColor: t.border }];
  if (!onPress) return <View style={style}>{inner}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={typeof children === 'string' ? children : undefined}
      accessibilityState={{ selected: !!selected }}
      hitSlop={6}
      style={[style, styles.toggle]}
    >
      {inner}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: space[1],
    minHeight: 28,
    paddingHorizontal: space[3],
    borderWidth: 1.5,
    borderRadius: radius.pill,
  },
  toggle: { minHeight: 36 },
});
