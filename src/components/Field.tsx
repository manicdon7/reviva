import { useState } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { fonts, radius, space, useTheme } from '@/theme';
import { Icon } from './Icon';
import { T } from './Text';

export function Field({
  label,
  hint,
  error,
  style,
  ...rest
}: TextInputProps & { label?: string; hint?: string; error?: string | null }) {
  const { c } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.wrap}>
      {label ? <T v="label">{label}</T> : null}
      <TextInput
        placeholderTextColor={c.lineStrong}
        accessibilityLabel={label}
        accessibilityHint={hint}
        onFocus={(e) => {
          setFocused(true);
          rest.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          rest.onBlur?.(e);
        }}
        {...rest}
        style={[
          styles.input,
          {
            color: c.ink,
            backgroundColor: c.surfaceRaised,
            borderColor: error ? c.danger : focused ? c.focus : c.lineStrong,
          },
          focused && styles.focused,
          rest.multiline && styles.multi,
          style,
        ]}
      />
      {error ? (
        <Notice tone="danger">{error}</Notice>
      ) : hint ? (
        <T v="caption" color="inkMuted">
          {hint}
        </T>
      ) : null}
    </View>
  );
}

/** Inline message. Danger always shows an icon and words. */
export function Notice({ children, tone = 'info' }: { children: string; tone?: 'info' | 'danger' }) {
  return (
    <View
      style={styles.notice}
      accessibilityLiveRegion="polite"
      accessibilityRole={tone === 'danger' ? 'alert' : 'text'}
    >
      {tone === 'danger' ? <Icon name="circle-alert" size={16} color="danger" /> : null}
      <T v="body-sm" color={tone === 'danger' ? 'danger' : 'inkMuted'} style={styles.flex}>
        {children}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space[1] },
  input: {
    fontFamily: fonts.sans400,
    fontSize: 16,
    lineHeight: 22,
    minHeight: 48,
    borderWidth: 1.5,
    borderRadius: radius.sm,
    paddingHorizontal: space[3],
    paddingVertical: space[3],
  },
  focused: { borderWidth: 3 },
  multi: { minHeight: 96, textAlignVertical: 'top' },
  notice: { flexDirection: 'row', gap: space[1], alignItems: 'center' },
  flex: { flex: 1 },
});
