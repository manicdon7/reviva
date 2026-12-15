import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { radius, space, useTheme } from '@/theme';
import { Avatar } from './Avatar';
import { Icon } from './Icon';
import { T } from './Text';

export type Story = { id: string; name: string; avatarUrl: string | null; fresh: boolean; onPress: () => void };

/**
 * Quest stories along the top of Home. "Your quest" opens Today; each person opens their latest
 * post. A green ring means they finished a quest in the last day.
 */
export function StoriesRow({
  me,
  onMine,
  stories,
}: {
  me: { name: string; avatarUrl: string | null };
  onMine: () => void;
  stories: Story[];
}) {
  const { c } = useTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      style={[styles.wrap, { borderBottomColor: c.line }]}
    >
      <Pressable
        onPress={onMine}
        style={styles.item}
        accessibilityRole="button"
        accessibilityLabel="Your quests for today"
      >
        <View>
          <Avatar name={me.name} uri={me.avatarUrl} size={56} ring="hairline" />
          <View style={[styles.plus, { backgroundColor: c.brand, borderColor: c.surface }]}>
            <Icon name="plus" size={12} color="onBrand" />
          </View>
        </View>
        <T v="caption" numberOfLines={1} style={styles.name}>
          Your quest
        </T>
      </Pressable>
      {stories.map((s) => (
        <Pressable
          key={s.id}
          onPress={s.onPress}
          style={styles.item}
          accessibilityRole="button"
          accessibilityLabel={`${s.name}${s.fresh ? ', finished a quest today' : ''}`}
        >
          <Avatar name={s.name} uri={s.avatarUrl} size={54} ring={s.fresh ? 'active' : 'hairline'} />
          <T v="caption" numberOfLines={1} style={styles.name}>
            {s.name.split(' ')[0] || 'Member'}
          </T>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { borderBottomWidth: StyleSheet.hairlineWidth * 2, flexGrow: 0, width: '100%', alignSelf: 'stretch' },
  row: { gap: space[2], paddingHorizontal: space[3], paddingTop: space[2], paddingBottom: space[3] },
  item: { width: 72, alignItems: 'center', gap: 6 },
  plus: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 22,
    height: 22,
    borderRadius: radius.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { maxWidth: 72, textAlign: 'center' },
});
