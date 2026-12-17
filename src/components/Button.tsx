import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Animated, Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { tap } from '@/lib/haptics';
import { fonts, motion, radius, space, useTheme, type Colors } from '@/theme';
import { Icon, type IconName } from './Icon';
import { useReduceMotion } from './motion';

type Variant = 'primary' | 'coral' | 'secondary' | 'outline' | 'ghost' | 'danger';

/**
 * Pills, 50 pt tall (40 small), from the brand book. They squash under the finger and spring back.
 * primary: solid ink (black in light, off-white in dark), one per screen; coral: sun with an ink label;
 * secondary: a quiet grey fill ("Edit profile"); outline: "Not now"; ghost: deep-sun text ("Skip").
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
  const reduce = useReduceMotion();
  const [scale] = useState(() => new Animated.Value(1));
  const palette = (
    {
      primary: { bg: c.brand, fg: 'onBrand', border: 'transparent', pressed: c.brandHover },
      coral: { bg: c.coral, fg: 'onCoral', border: 'transparent', pressed: c.coral },
      secondary: { bg: c.surfaceSunk, fg: 'ink', border: 'transparent', pressed: c.line },
      outline: { bg: 'transparent', fg: 'ink', border: c.lineStrong, pressed: c.surfaceSunk },
      ghost: { bg: 'transparent', fg: 'accentText', border: 'transparent', pressed: c.brandTint },
      danger: { bg: 'transparent', fg: 'danger', border: c.danger, pressed: c.surfaceSunk },
    } satisfies Record<Variant, { bg: string; fg: keyof Colors; border: string; pressed: string }>
  )[variant];
  const off = disabled || loading;
  const spring = (to: number) => {
    if (reduce) return;
    Animated.spring(scale, { toValue: to, damping: 14, stiffness: 340, mass: 0.6, useNativeDriver: true }).start();
  };
  return (
    <Pressable
      onPress={() => {
        if (variant === 'primary' || variant === 'coral') tap();
        onPress?.();
      }}
      onPressIn={() => spring(motion.pressScale)}
      onPressOut={() => spring(1)}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? (typeof children === 'string' ? children : undefined)}
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      style={[block ? styles.block : styles.inline, style]}
    >
      {({ pressed }) => (
        <Animated.View
          style={[
            styles.base,
            size === 'sm' ? styles.sm : styles.md,
            variant === 'ghost' && styles.ghost,
            { backgroundColor: pressed ? palette.pressed : palette.bg, borderColor: palette.border },
            off && styles.disabled,
            { transform: [{ scale }] },
          ]}
        >
          {loading ? (
            <ActivityIndicator color={c[palette.fg]} />
          ) : (
            <>
              {icon ? <Icon name={icon} size={size === 'sm' ? 16 : 19} color={palette.fg} /> : null}
              <Text style={[size === 'sm' ? styles.labelSm : styles.label, { color: c[palette.fg] }]}>{children}</Text>
            </>
          )}
        </Animated.View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  inline: { alignSelf: 'flex-start' },
  block: { alignSelf: 'stretch' },
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[2],
    borderWidth: 1.5,
    borderRadius: radius.pill,
  },
  md: { minHeight: 50, paddingHorizontal: 22 },
  sm: { minHeight: 40, paddingHorizontal: space[4] },
  ghost: { paddingHorizontal: space[3] },
  disabled: { opacity: 0.45 },
  label: { fontFamily: fonts.sans600, fontSize: 16, lineHeight: 20 },
  labelSm: { fontFamily: fonts.sans600, fontSize: 14, lineHeight: 18 },
});
