import { ScrollView, StyleSheet, View } from 'react-native';
import { radius, space, useTheme } from '@/theme';
import { Avatar } from './Avatar';
import { Icon } from './Icon';
import { FadeIn, Squish } from './motion';
import { T } from './Text';

export type Story = { id: string; name: string; avatarUrl: string | null; fresh: boolean; onPress: () => void };

/**
 * Quest stories along the top of Home. "Your quest" opens Today; each person opens their latest
 * post. A coral ring means they finished a quest in the last day.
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
      style={styles.wrap}
    >
      <Squish
        onPress={onMine}
        style={styles.item}
        accessibilityRole="button"
        accessibilityLabel="Your quests for today"
        scaleTo={0.92}
      >
        <View>
          <Avatar name={me.name} uri={me.avatarUrl} size={56} ring="hairline" />
          <View style={[styles.plus, { backgroundColor: c.coral, borderColor: c.surface }]}>
            <Icon name="plus" size={13} color="onCoral" weight="bold" />
          </View>
        </View>
        <T v="caption" numberOfLines={1} style={styles.name}>
          Your quest
        </T>
      </Squish>
      {stories.map((s, i) => (
        <FadeIn key={s.id} index={i} distance={0}>
          <Squish
            onPress={s.onPress}
            style={styles.item}
            accessibilityRole="button"
            accessibilityLabel={`${s.name}${s.fresh ? ', finished a quest today' : ''}`}
            scaleTo={0.92}
          >
            <Avatar name={s.name} uri={s.avatarUrl} size={54} ring={s.fresh ? 'active' : 'hairline'} />
            <T v="caption" numberOfLines={1} style={styles.name}>
              {s.name.split(' ')[0] || 'Member'}
            </T>
          </Squish>
        </FadeIn>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { flexGrow: 0, width: '100%', alignSelf: 'stretch' },
  row: { gap: space[3], paddingHorizontal: space[4], paddingTop: space[3], paddingBottom: space[4] },
  item: { width: 72, alignItems: 'center', gap: 6 },
  plus: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 24,
    height: 24,
    borderRadius: radius.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { maxWidth: 72, textAlign: 'center' },
});
