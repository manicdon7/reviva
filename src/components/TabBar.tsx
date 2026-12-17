import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { tap } from '@/lib/haptics';
import { fonts, radius, useTheme } from '@/theme';
import { Icon, type IconName } from './Icon';
import { Squish } from './motion';
import { T } from './Text';

export type TabItem = { id: string; label: string; icon: IconName; activeIcon: IconName };

/**
 * A floating, rounded bar: two tabs, the plum "+" create button, two tabs. The selected tab sits on a
 * soft lilac pill with a filled icon and a bold label. `+` opens the create sheet instead of a screen.
 */
export function TabBar({
  items,
  active,
  onChange,
  onCreate,
}: {
  items: TabItem[];
  active: string;
  onChange: (id: string) => void;
  onCreate: () => void;
}) {
  const { c, shadow, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const half = Math.ceil(items.length / 2);

  const tab = (it: TabItem) => {
    const on = it.id === active;
    return (
      <Squish
        key={it.id}
        onPress={() => {
          tap();
          onChange(it.id);
        }}
        accessibilityRole="tab"
        accessibilityState={{ selected: on }}
        accessibilityLabel={it.label}
        scaleTo={0.92}
        outerStyle={styles.tabOuter}
        style={[styles.tab, on && { backgroundColor: c.brandTint }]}
      >
        <Icon name={on ? it.activeIcon : it.icon} size={24} color={on ? 'ink' : 'inkMuted'} />
        <T
          v="caption"
          color={on ? 'ink' : 'inkMuted'}
          style={[styles.label, { fontFamily: on ? fonts.sans700 : fonts.sans500 }]}
          numberOfLines={1}
        >
          {it.label}
        </T>
      </Squish>
    );
  };

  return (
    <View style={[styles.wrap, { backgroundColor: c.surface, paddingBottom: Math.max(insets.bottom, 12) }]}>
      <View
        accessibilityRole="tablist"
        style={[
          styles.bar,
          shadow.sheet,
          {
            backgroundColor: scheme === 'dark' ? 'rgba(34,30,42,0.96)' : 'rgba(255,255,255,0.96)',
            borderColor: c.line,
          },
        ]}
      >
        {items.slice(0, half).map(tab)}
        <Squish
          onPress={() => {
            tap();
            onCreate();
          }}
          accessibilityRole="button"
          accessibilityLabel="Create: post proof, start a quest or host a meetup"
          scaleTo={0.88}
          style={[styles.create, { backgroundColor: c.brand }]}
        >
          <Icon name="plus" size={28} color="onBrand" />
        </Squish>
        {items.slice(half).map(tab)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 14, paddingTop: 6 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 70,
    borderRadius: 35,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 8,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
  },
  tabOuter: { flex: 1, marginHorizontal: 2 },
  tab: {
    height: 54,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  label: { fontSize: 11, lineHeight: 14 },
  create: {
    width: 54,
    height: 54,
    borderRadius: 27,
    marginHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
