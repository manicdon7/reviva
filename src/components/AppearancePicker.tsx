import { StyleSheet, View } from 'react-native';
import { tap } from '@/lib/haptics';
import { colors, radius, space, useTheme, type ThemePreference } from '@/theme';
import { Icon } from './Icon';
import { Squish } from './motion';
import { T } from './Text';

const OPTIONS: { id: ThemePreference; label: string }[] = [
  { id: 'system', label: 'System' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
];

/** A tiny screen in one theme: header bar, a stamp and two lines of text. */
function Mini({ scheme }: { scheme: 'light' | 'dark' }) {
  const k = colors[scheme];
  return (
    <View style={[styles.mini, { backgroundColor: k.surface }]}>
      <View style={[styles.miniBar, { backgroundColor: k.surfaceRaised }]} />
      <View style={styles.miniRow}>
        <View style={[styles.miniStamp, { backgroundColor: k.lilac }]} />
        <View style={[styles.miniStamp, { backgroundColor: k.peach }]} />
      </View>
      <View style={[styles.miniLine, { backgroundColor: k.ink, width: '70%' }]} />
      <View style={[styles.miniLine, { backgroundColor: k.inkMuted, width: '45%' }]} />
    </View>
  );
}

/**
 * Settings → Appearance. Three cards, each showing what the app looks like: System (half light, half
 * dark), Light and Dark. The choice applies at once and is remembered on this device.
 */
export function AppearancePicker() {
  const { c, preference, setPreference } = useTheme();
  return (
    <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel="Appearance">
      {OPTIONS.map((o) => {
        const on = preference === o.id;
        return (
          <Squish
            key={o.id}
            outerStyle={styles.flex}
            onPress={() => {
              tap();
              setPreference(o.id);
            }}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={o.id === 'system' ? 'System: match your phone' : `${o.label} mode`}
            scaleTo={0.95}
            style={styles.option}
          >
            <View
              style={[
                styles.frame,
                { borderColor: on ? c.ink : c.line, borderWidth: on ? 2 : StyleSheet.hairlineWidth * 2 },
              ]}
            >
              {o.id === 'system' ? (
                <View style={styles.split}>
                  <Mini scheme="light" />
                  <Mini scheme="dark" />
                </View>
              ) : (
                <Mini scheme={o.id} />
              )}
            </View>
            <View style={styles.labelRow}>
              <View
                style={[
                  styles.radio,
                  { borderColor: on ? c.ink : c.lineStrong, backgroundColor: on ? c.ink : 'transparent' },
                ]}
              >
                {on ? <Icon name="check" size={12} color="surface" /> : null}
              </View>
              <T v={on ? 'body-strong' : 'body-sm'}>{o.label}</T>
            </View>
          </Squish>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space[3] },
  flex: { flex: 1 },
  option: { alignItems: 'center', gap: space[2] },
  frame: { width: '100%', aspectRatio: 0.78, borderRadius: radius.lg, overflow: 'hidden', padding: 3 },
  mini: { flex: 1, borderRadius: radius.md, padding: 8, gap: 6, overflow: 'hidden' },
  miniBar: { height: 10, borderRadius: 5 },
  miniRow: { flexDirection: 'row', gap: 5, marginVertical: 2 },
  miniStamp: { width: 20, height: 20, borderRadius: 4 },
  miniLine: { height: 5, borderRadius: 3 },
  split: { flex: 1, flexDirection: 'row', gap: 3 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
});
