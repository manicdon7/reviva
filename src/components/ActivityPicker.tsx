import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { activityIcon, activityLabel, normaliseActivity, SUGGESTED_ACTIVITIES } from '@/lib/activities';
import { useActivities } from '@/lib/useActivities';
import { space } from '@/theme';
import { Button } from './Button';
import { Chip } from './Chip';
import { Field } from './Field';

const INVALID = 'Use 2 to 30 letters, numbers or spaces.';

/**
 * Pick activities from the popular ones, or type your own. Anything goes: "rock climbing", "kite flying".
 * `onToggle` receives a normalised name. In single mode the parent keeps just one selected.
 */
export function ActivityPicker({
  selected,
  onToggle,
  exclude = [],
  limit = 18,
  placeholder = 'Add your own, like rock climbing',
}: {
  selected: string[];
  onToggle: (activity: string) => void;
  /** Activities to hide, such as ones already chosen elsewhere. */
  exclude?: string[];
  /** How many popular activities to show before the person's own. */
  limit?: number;
  placeholder?: string;
}) {
  const popular = useActivities();
  // Activities typed in this session, plus any already selected that are not in the popular list.
  const [own, setOwn] = useState<string[]>(() =>
    selected.filter((a) => !(SUGGESTED_ACTIVITIES as readonly string[]).includes(a)),
  );
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);

  const options = useMemo(() => {
    const hidden = new Set(exclude);
    return [...new Set([...own, ...popular.slice(0, limit)])].filter((a) => !hidden.has(a));
  }, [own, popular, limit, exclude]);

  const add = () => {
    if (!draft.trim()) return;
    const name = normaliseActivity(draft);
    if (!name) return setError(INVALID);
    setError(null);
    setDraft('');
    if (exclude.includes(name)) return;
    if (!options.includes(name)) setOwn((prev) => [...prev, name]);
    if (!selected.includes(name)) onToggle(name);
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.chips}>
        {options.map((a) => (
          <Chip key={a} icon={activityIcon(a)} selected={selected.includes(a)} onPress={() => onToggle(a)}>
            {activityLabel(a)}
          </Chip>
        ))}
      </View>
      <View style={styles.add}>
        <View style={styles.input}>
          <Field
            placeholder={placeholder}
            value={draft}
            onChangeText={(t) => {
              setDraft(t);
              setError(null);
            }}
            onSubmitEditing={add}
            returnKeyType="done"
            maxLength={30}
            error={error}
            accessibilityLabel="Add an activity"
          />
        </View>
        <Button variant="outline" icon="plus" onPress={add} disabled={!draft.trim()} accessibilityLabel="Add activity">
          Add
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space[3] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  add: { flexDirection: 'row', alignItems: 'flex-start', gap: space[2] },
  input: { flex: 1 },
});
