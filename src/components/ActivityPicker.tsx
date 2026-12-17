import { CATALOG, activityMatches, catalogEntry } from '@shared/api';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { activityIcon, activityLabel } from '@/lib/activities';
import { useActivities } from '@/lib/useActivities';
import { categoryLabel, space, type Category } from '@/theme';
import { Chip } from './Chip';
import { SearchField } from './Field';
import { T } from './Text';

const CATEGORIES = ['fitness', 'outdoor', 'culture', 'chill', 'food'] as const satisfies readonly Category[];

/**
 * Pick from Reviva's fixed list of activities. Search finds names, other names ("soccer" is Football)
 * and small spelling slips ("swiming"); the category chips narrow the list. There is no way to add
 * an activity that is not on the list: every one has real quests and safety notes behind it.
 */
export function ActivityPicker({
  selected,
  onToggle,
  exclude = [],
  limit = 24,
}: {
  selected: string[];
  onToggle: (activity: string) => void;
  /** Activities to hide, such as ones already chosen elsewhere. */
  exclude?: string[];
  /** How many to show before "Show all". */
  limit?: number;
}) {
  const popular = useActivities();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<Category | null>(null);
  const [expanded, setExpanded] = useState(false);

  const matches = useMemo(() => {
    const hidden = new Set(exclude);
    const q = query.trim();
    const list = popular.filter(
      (a) => !hidden.has(a) && (!category || catalogEntry(a)?.category === category) && (!q || activityMatches(q, a)),
    );
    // Picks stay at the front so they are never lost in a long list.
    return [...list.filter((a) => selected.includes(a)), ...list.filter((a) => !selected.includes(a))];
  }, [popular, exclude, query, category, selected]);

  const searching = query.trim().length > 0 || !!category;
  const shown = expanded || searching ? matches : matches.slice(0, limit);
  const hiddenCount = matches.length - shown.length;

  return (
    <View style={styles.wrap}>
      <SearchField value={query} onChangeText={setQuery} placeholder={`Search ${CATALOG.length} activities`} />
      <View style={styles.chips}>
        <Chip selected={!category} onPress={() => setCategory(null)}>
          All
        </Chip>
        {CATEGORIES.map((cat) => (
          <Chip key={cat} selected={category === cat} onPress={() => setCategory(category === cat ? null : cat)}>
            {categoryLabel[cat]}
          </Chip>
        ))}
      </View>
      <View style={styles.chips}>
        {shown.map((a) => (
          <Chip key={a} icon={activityIcon(a)} selected={selected.includes(a)} onPress={() => onToggle(a)}>
            {activityLabel(a)}
          </Chip>
        ))}
        {hiddenCount > 0 ? (
          <Chip onPress={() => setExpanded(true)} icon="plus">{`Show all (${hiddenCount} more)`}</Chip>
        ) : null}
      </View>
      {shown.length === 0 ? (
        <T v="body-sm" color="inkMuted">
          No activity matches that. Reviva has a fixed list: try a shorter word, or clear the filters.
        </T>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space[3] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
});
