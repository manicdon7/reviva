import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { tap } from '@/lib/haptics';
import { fonts, radius, useTheme } from '@/theme';
import { Icon, type IconName } from './Icon';
import { Squish, useReduceMotion } from './motion';
import { T } from './Text';

export type TabItem = { id: string; label: string; icon: IconName; activeIcon: IconName; primary?: boolean };

/**
 * Outline icons with small labels; the selected one turns filled and coral-deep, and a coral pill
 * slides under it. The `primary` tab (Post proof) is a raised coral button in the middle.
 */
export function TabBar({
  items,
  active,
  onChange,
}: {
  items: TabItem[];
  active: string;
  onChange: (id: string) => void;
}) {
  const { c, shadow } = useTheme();
  const insets = useSafeAreaInsets();
  const reduce = useReduceMotion();
  const [width, setWidth] = useState(0);
  const [x] = useState(() => new Animated.Value(0));
  const index = Math.max(
    0,
    items.findIndex((i) => i.id === active),
  );
  const slot = width / items.length;
  const onPrimary = items[index]?.primary;

  useEffect(() => {
    if (!slot) return;
    const to = index * slot;
    if (reduce) x.setValue(to);
    else Animated.spring(x, { toValue: to, damping: 18, stiffness: 220, mass: 0.8, useNativeDriver: true }).start();
  }, [index, slot, reduce, x]);

  return (
    <View
      accessibilityRole="tablist"
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      style={[
        styles.bar,
        shadow.sheet,
        { backgroundColor: c.surfaceRaised, borderTopColor: c.line, paddingBottom: Math.max(insets.bottom, 8) },
      ]}
    >
      {slot ? (
        <Animated.View
          pointerEvents="none"
          style={[styles.indicatorWrap, { width: slot, opacity: onPrimary ? 0 : 1, transform: [{ translateX: x }] }]}
        >
          <View style={[styles.indicator, { backgroundColor: c.brandTint }]} />
        </Animated.View>
      ) : null}
      {items.map((it) => {
        const on = it.id === active;
        const press = () => {
          tap();
          onChange(it.id);
        };
        if (it.primary) {
          return (
            <View key={it.id} style={styles.tab}>
              <Squish
                onPress={press}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                accessibilityLabel={it.label}
                scaleTo={0.9}
                style={[styles.primary, { backgroundColor: c.coral, borderColor: c.surfaceRaised }]}
              >
                <Icon name="plus" size={30} color="onCoral" />
              </Squish>
            </View>
          );
        }
        return (
          <Pressable
            key={it.id}
            onPress={press}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={it.label}
            style={styles.tab}
          >
            <Icon name={on ? it.activeIcon : it.icon} size={24} color={on ? 'accentText' : 'inkMuted'} />
            <T
              v="caption"
              color={on ? 'accentText' : 'inkMuted'}
              style={[styles.label, on && { fontFamily: fonts.sans700 }]}
              numberOfLines={1}
            >
              {it.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingTop: 6,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', height: 54, gap: 2 },
  label: { fontSize: 11, lineHeight: 14 },
  indicatorWrap: { position: 'absolute', top: 6, left: 0, height: 54, alignItems: 'center', justifyContent: 'center' },
  indicator: { width: 64, height: 50, borderRadius: radius.md },
  primary: {
    width: 58,
    height: 58,
    marginTop: -22,
    borderRadius: 20,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
