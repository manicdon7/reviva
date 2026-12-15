import type { UserQuest } from '@shared/api';
import { Pressable, StyleSheet, View } from 'react-native';
import { activityIcon } from '@/lib/activities';
import { radius, space, useTheme } from '@/theme';
import { Icon } from './Icon';
import { T } from './Text';

const TYPE_LABEL = { daily: 'Daily', weekly: 'Weekly', stretch: 'Stretch' } as const;

/** One quest in the "This week" list. Done quests are struck through with a green check. */
export function QuestRow({ uq, onPress }: { uq: UserQuest; onPress: () => void }) {
  const { c } = useTheme();
  const q = uq.quest;
  const done = uq.status === 'completed';
  const sub = [
    TYPE_LABEL[q.type],
    uq.status === 'offered' ? 'New' : q.targetCount > 1 && !done ? `${uq.progress} of ${q.targetCount} done` : null,
  ]
    .filter(Boolean)
    .join(', ');
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${q.title}. ${sub}${done ? '. Done' : ''}`}
      style={({ pressed }) => [
        styles.row,
        { borderBottomColor: c.line, backgroundColor: pressed ? c.surfaceSunk : c.surface },
      ]}
    >
      <View style={[styles.icon, { backgroundColor: done ? c.surfaceSunk : c.brandTint }]}>
        <Icon name={activityIcon(q.activity)} size={22} color={done ? 'inkMuted' : 'accentText'} />
      </View>
      <View style={styles.flex}>
        <T v="body-strong" color={done ? 'inkMuted' : 'ink'} style={done && styles.struck} numberOfLines={2}>
          {q.title}
        </T>
        <T v="body-sm" color="inkMuted">
          {sub}
        </T>
      </View>
      {done ? <Icon name="check" size={22} color="accentText" /> : <T v="label" color="inkMuted">{`+${q.xp} XP`}</T>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: space[4],
    paddingVertical: space[3],
    borderBottomWidth: StyleSheet.hairlineWidth * 2,
  },
  icon: { width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  struck: { textDecorationLine: 'line-through' },
});
