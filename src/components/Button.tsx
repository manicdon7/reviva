import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { fonts, radius, space, useTheme } from '@/theme';
import { Icon, type IconName } from './Icon';
import { usePressScale } from './usePress';

type Variant = 'primary' | 'dark' | 'outline' | 'ghost' | 'danger';

/** One primary per screen, for the next step in the quest loop. */
export function Button({
  children,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  block,
  disabled,
  loading,
  style,
  accessibilityLabel,
}: {
  children: ReactNode;
  onPress?: () => void;
  variant?: Variant;
  size?: 'md' | 'sm';
  icon?: IconName;
  block?: boolean;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const { c } = useTheme();
  const press = usePressScale();
  const palette = (
    {
      primary: { bg: c.brand, fg: 'onBrand', border: 'transparent', pressed: c.brandHover },
      dark: { bg: c.deep, fg: 'onDeep', border: 'transparent', pressed: c.deep },
      outline: { bg: 'transparent', fg: 'ink', border: c.lineStrong, pressed: c.brandTint },
      ghost: { bg: 'transparent', fg: 'ink', border: 'transparent', pressed: c.brandTint },
      danger: { bg: 'transparent', fg: 'danger', border: c.danger, pressed: c.brandTint },
    } as const
  )[variant];
  const off = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? (typeof children === 'string' ? children : undefined)}
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      style={({ pressed }) => [
        styles.base,
        size === 'sm' ? styles.sm : styles.md,
        { backgroundColor: pressed ? palette.pressed : palette.bg, borderColor: palette.border },
        block && styles.block,
        off && styles.disabled,
        press(pressed),
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={c[palette.fg]} />
      ) : (
        <>
          {icon ? <Icon name={icon} size={18} color={palette.fg} /> : null}
          <Text style={[size === 'sm' ? styles.labelSm : styles.label, { color: c[palette.fg] }]}>{children}</Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[2],
    borderWidth: 2,
    borderRadius: radius.md,
    alignSelf: 'flex-start',
  },
  md: { minHeight: 48, paddingHorizontal: space[5] },
  sm: { minHeight: 40, paddingHorizontal: space[4] },
  block: { alignSelf: 'stretch' },
  disabled: { opacity: 0.45 },
  label: { fontFamily: fonts.sans700, fontSize: 16, lineHeight: 24 },
  labelSm: { fontFamily: fonts.sans700, fontSize: 14, lineHeight: 20 },
});
