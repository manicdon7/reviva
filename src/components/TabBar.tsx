import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radius, space, useTheme } from '@/theme';
import { Icon, type IconName } from './Icon';
import { T } from './Text';

export type TabItem = { id: string; label: string; icon: IconName };

/** Bottom navigation: Today, Feed, Meetups, You. Fixed to the bottom with space-4 margin. */
export function TabBar({
  items,
  active,
  onChange,
}: {
  items: TabItem[];
  active: string;
  onChange: (id: string) => void;
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, space[4]), backgroundColor: c.surface }]}>
      <View accessibilityRole="tablist" style={[styles.bar, { backgroundColor: c.surfaceRaised, borderColor: c.line }]}>
        {items.map((it) => {
          const on = it.id === active;
          return (
            <Pressable
              key={it.id}
              onPress={() => onChange(it.id)}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={it.label}
              style={[styles.tab, on && { backgroundColor: c.brandTint }]}
            >
              <Icon name={it.icon} size={22} color={on ? 'accentText' : 'inkMuted'} />
              <T v="label" color={on ? 'ink' : 'inkMuted'}>
                {it.label}
              </T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: space[4], paddingTop: space[2], alignItems: 'center' },
  bar: {
    flexDirection: 'row',
    width: '100%',
    maxWidth: 480,
    borderWidth: 1,
    borderRadius: radius.xl,
    padding: space[1],
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, minHeight: 56, borderRadius: radius.lg },
});
