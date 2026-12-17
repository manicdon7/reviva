import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { tap } from '@/lib/haptics';
import { fonts, useTheme } from '@/theme';
import { Avatar } from './Avatar';
import { Icon, type IconName } from './Icon';
import { Pop, Squish } from './motion';
import { T } from './Text';

export type TabItem = {
  id: string;
  label: string;
  icon: IconName;
  activeIcon: IconName;
  /** Shows this person's avatar instead of an icon (the Passport tab, like a profile tab). */
  avatar?: { name: string; uri: string | null };
};

/**
 * A full-width bar with a hairline on top, like X and Instagram: two tabs, the marigold "+" create
 * button, two tabs. Icons are outlined, and fill in ink when selected, with a short label under each.
 * `+` opens the create sheet instead of a screen.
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
  const { c } = useTheme();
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
        scaleTo={0.9}
        outerStyle={styles.tabOuter}
        style={styles.tab}
      >
        <Pop trigger={on} from={0.8} appear={false}>
          {it.avatar ? (
            <Avatar name={it.avatar.name} uri={it.avatar.uri} size={22} ring={on ? 'selected' : 'hairline'} />
          ) : (
            <Icon name={on ? it.activeIcon : it.icon} size={26} color={on ? 'ink' : 'inkMuted'} />
          )}
        </Pop>
        <T
          v="caption"
          color={on ? 'ink' : 'inkMuted'}
          style={[styles.label, { fontFamily: on ? fonts.sans600 : fonts.sans500 }]}
          numberOfLines={1}
        >
          {it.label}
        </T>
      </Squish>
    );
  };

  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.bar,
        { backgroundColor: c.surface, borderTopColor: c.line, paddingBottom: Math.max(insets.bottom, 8) },
      ]}
    >
      <View style={styles.row}>
        {items.slice(0, half).map(tab)}
        <Squish
          onPress={() => {
            tap();
            onCreate();
          }}
          accessibilityRole="button"
          accessibilityLabel="Create: post proof, start a quest or host a meetup"
          scaleTo={0.86}
          outerStyle={styles.tabOuter}
          style={styles.tab}
        >
          <View style={[styles.create, { backgroundColor: c.coral }]}>
            <Icon name="plus" size={24} color="onCoral" weight="bold" />
          </View>
        </Squish>
        {items.slice(half).map(tab)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 6 },
  row: { flexDirection: 'row', alignItems: 'center', width: '100%', maxWidth: 520, alignSelf: 'center' },
  tabOuter: { flex: 1 },
  tab: { height: 50, alignItems: 'center', justifyContent: 'center', gap: 3 },
  label: { fontSize: 10.5, lineHeight: 13 },
  create: { width: 46, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
