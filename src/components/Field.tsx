import { useState } from 'react';
import { Pressable, StyleSheet, Switch, TextInput, View, type TextInputProps } from 'react-native';
import { fonts, radius, space, useTheme } from '@/theme';
import { Icon } from './Icon';
import { T } from './Text';

/** Text field: a label above, white box with a grey border, red border and message on error. */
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
            borderWidth: focused || error ? 2 : 1,
            paddingHorizontal: focused || error ? space[3] - 1 : space[3],
          },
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

/** Grey search box with a magnifier, like "Search meetups". */
export function SearchField({
  value,
  onChangeText,
  placeholder,
}: {
  value: string;
  onChangeText: (t: string) => void;
  placeholder: string;
}) {
  const { c } = useTheme();
  return (
    <View style={[styles.search, { backgroundColor: c.surfaceSunk }]}>
      <Icon name="search" size={18} color="inkMuted" />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={c.inkMuted}
        accessibilityLabel={placeholder}
        returnKeyType="search"
        autoCorrect={false}
        style={[styles.searchInput, { color: c.ink }]}
      />
      {value ? (
        <Pressable
          onPress={() => onChangeText('')}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Clear search"
        >
          <Icon name="x" size={18} color="inkMuted" />
        </Pressable>
      ) : null}
    </View>
  );
}

/** A setting with a switch on the right, like "Show my activity to nearby people". */
export function SwitchRow({
  label,
  hint,
  value,
  onValueChange,
}: {
  label: string;
  hint?: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
}) {
  const { c } = useTheme();
  return (
    <View style={styles.switchRow}>
      <View style={styles.flex}>
        <T v="body">{label}</T>
        {hint ? (
          <T v="caption" color="inkMuted">
            {hint}
          </T>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        accessibilityLabel={label}
        trackColor={{ true: c.coral, false: c.lineStrong }}
        thumbColor="#FFFFFF"
        ios_backgroundColor={c.lineStrong}
      />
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
      <T
        v={tone === 'danger' ? 'caption' : 'body-sm'}
        color={tone === 'danger' ? 'danger' : 'inkMuted'}
        style={styles.flex}
      >
        {children}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  input: {
    fontFamily: fonts.sans400,
    fontSize: 15,
    lineHeight: 21,
    minHeight: 44,
    borderRadius: radius.md,
    paddingVertical: 11,
  },
  multi: { minHeight: 96, textAlignVertical: 'top' },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    minHeight: 40,
    paddingHorizontal: space[3],
    borderRadius: radius.md,
  },
  searchInput: { flex: 1, fontFamily: fonts.sans400, fontSize: 15, paddingVertical: 8 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: space[3], minHeight: 44 },
  notice: { flexDirection: 'row', gap: space[1], alignItems: 'center' },
  flex: { flex: 1 },
});
