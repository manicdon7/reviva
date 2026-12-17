import type { UserQuest } from '@shared/api';
import { StyleSheet, View } from 'react-native';
import { radius, space, useTheme } from '@/theme';
import { CategoryTile, RarityChip, XPChip } from './Gamify';
import { Icon } from './Icon';
import { Pop, Squish } from './motion';
import { T } from './Text';

const TYPE_LABEL = { daily: 'Daily', weekly: 'Weekly', stretch: 'Stretch' } as const;

/**
 * One quest in the "This week" list, as a card: the activity on its category colour, the title,
 * rarity and XP, and session dots for multi-session quests. Done quests get a green check that pops.
 */
export function QuestRow({ uq, onPress }: { uq: UserQuest; onPress: () => void }) {
  const { c, shadow } = useTheme();
  const q = uq.quest;
  const done = uq.status === 'completed';
  const isNew = uq.status === 'offered';
  const sub = [
    TYPE_LABEL[q.type],
    isNew ? 'New' : q.targetCount > 1 && !done ? `${uq.progress} of ${q.targetCount} done` : null,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <Squish
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${q.title}. ${sub}. ${q.xp} XP${done ? '. Done' : ''}`}
      scaleTo={0.97}
      style={[
        styles.card,
        !done && shadow.card,
        { backgroundColor: done ? c.surfaceSunk : c.surfaceRaised, borderColor: c.line },
      ]}
    >
      <CategoryTile activity={q.activity} size={48} muted={done} />
      <View style={styles.flex}>
        <T v="body-strong" color={done ? 'inkMuted' : 'ink'} style={done && styles.struck} numberOfLines={2}>
          {q.title}
        </T>
        <View style={styles.meta}>
          <T v="caption" color="inkMuted">
            {sub}
          </T>
          {!done ? <RarityChip xp={q.xp} /> : null}
        </View>
        {q.targetCount > 1 && !done ? (
          <View style={styles.dots}>
            {Array.from({ length: Math.min(q.targetCount, 10) }, (_, i) => (
              <View key={i} style={[styles.dot, { backgroundColor: i < uq.progress ? c.coral : c.surfaceSunk }]} />
            ))}
          </View>
        ) : null}
      </View>
      {done ? (
        <Pop>
          <View style={[styles.check, { backgroundColor: c.success }]}>
            <Icon name="check" size={18} color="onGradient" weight="bold" label="Done" />
          </View>
        </Pop>
      ) : (
        <XPChip xp={q.xp} size="sm" />
      )}
    </Squish>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    padding: space[3],
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  flex: { flex: 1, gap: 4 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap' },
  struck: { textDecorationLine: 'line-through' },
  dots: { flexDirection: 'row', gap: 4, marginTop: 2 },
  dot: { width: 14, height: 5, borderRadius: radius.pill },
  check: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
});
