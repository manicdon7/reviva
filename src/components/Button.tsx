import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { fonts, radius, space, useTheme } from '@/theme';
import { Icon, type IconName } from './Icon';
import { usePressScale } from './usePress';

type Variant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';

/**
 * Soft corners, 44 px tall (40 small), one primary per screen.
 * primary: green; secondary: grey fill ("Edit profile"); outline: "Not now"; ghost: green text ("Skip").
 */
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
      secondary: { bg: c.surfaceSunk, fg: 'ink', border: 'transparent', pressed: c.line },
      outline: { bg: c.surface, fg: 'ink', border: c.lineStrong, pressed: c.surfaceSunk },
      ghost: { bg: 'transparent', fg: 'accentText', border: 'transparent', pressed: c.surfaceSunk },
      danger: { bg: c.surface, fg: 'danger', border: c.danger, pressed: c.surfaceSunk },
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
        variant === 'ghost' && styles.ghost,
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
    borderWidth: 1,
    borderRadius: radius.md,
    alignSelf: 'flex-start',
  },
  md: { minHeight: 44, paddingHorizontal: 20 },
  sm: { minHeight: 40, paddingHorizontal: space[4] },
  ghost: { paddingHorizontal: space[2] },
  block: { alignSelf: 'stretch' },
  disabled: { opacity: 0.45 },
  label: { fontFamily: fonts.sans600, fontSize: 15, lineHeight: 20 },
  labelSm: { fontFamily: fonts.sans600, fontSize: 14, lineHeight: 20 },
});
