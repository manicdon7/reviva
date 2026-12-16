import { closestActivity, resolveActivityAlias } from '@shared/api';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { activityIcon, activityLabel, SUGGESTED_ACTIVITIES } from '@/lib/activities';
import { useActivities } from '@/lib/useActivities';
import { space, useTheme } from '@/theme';
import { Button } from './Button';
import { Chip } from './Chip';
import { Field } from './Field';
import { T } from './Text';

const INVALID = 'Use 2 to 30 letters, numbers or spaces.';

/**
 * Pick activities from the popular ones, or type your own. Anything goes: "rock climbing", "kite flying".
 * Other names are understood ("soccer" is Football), and a likely misspelling gets a "Did you mean…?"
 * before it is added. `onToggle` receives the final name. In single mode the parent keeps just one.
 */
export function ActivityPicker({
  selected,
  onToggle,
  exclude = [],
  limit = 16,
  placeholder = 'Add your own, like rock climbing',
}: {
  selected: string[];
  onToggle: (activity: string) => void;
  /** Activities to hide, such as ones already chosen elsewhere. */
  exclude?: string[];
  /** How many popular activities to show before "Show all activities". */
  limit?: number;
  placeholder?: string;
}) {
  const { c } = useTheme();
  const popular = useActivities();
  // Activities typed in this session, plus any already selected that are not in the lists.
  const [own, setOwn] = useState<string[]>(() =>
    selected.filter((a) => !(SUGGESTED_ACTIVITIES as readonly string[]).includes(a)),
  );
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [didYouMean, setDidYouMean] = useState<{ typed: string; suggestion: string } | null>(null);

  const everything = useMemo(() => [...new Set([...own, ...popular, ...SUGGESTED_ACTIVITIES])], [own, popular]);
  const options = useMemo(() => {
    const hidden = new Set(exclude);
    const shown = expanded ? everything : [...new Set([...own, ...popular.slice(0, limit)])];
    return shown.filter((a) => !hidden.has(a));
  }, [own, popular, everything, expanded, limit, exclude]);
  const hiddenCount = everything.filter((a) => !exclude.includes(a)).length - options.length;

  const choose = (name: string) => {
    setDidYouMean(null);
    setError(null);
    setDraft('');
    if (exclude.includes(name)) return;
    if (!everything.includes(name)) setOwn((prev) => [...prev, name]);
    if (!selected.includes(name)) onToggle(name);
  };

  const add = () => {
    if (!draft.trim()) return;
    const name = resolveActivityAlias(draft);
    if (!name) return setError(INVALID);
    setError(null);
    if (everything.includes(name)) return choose(name);
    const suggestion = closestActivity(name, everything);
    if (suggestion) return setDidYouMean({ typed: name, suggestion });
    choose(name);
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.chips}>
        {options.map((a) => (
          <Chip key={a} icon={activityIcon(a)} selected={selected.includes(a)} onPress={() => onToggle(a)}>
            {activityLabel(a)}
          </Chip>
        ))}
        {hiddenCount > 0 || expanded ? (
          <Chip onPress={() => setExpanded(!expanded)} icon={expanded ? undefined : 'plus'}>
            {expanded ? 'Show fewer' : 'Show all activities'}
          </Chip>
        ) : null}
      </View>

      <View style={styles.add}>
        <View style={styles.input}>
          <Field
            placeholder={placeholder}
            value={draft}
            onChangeText={(t) => {
              setDraft(t);
              setError(null);
              setDidYouMean(null);
            }}
            onSubmitEditing={add}
            returnKeyType="done"
            maxLength={30}
            error={error}
            accessibilityLabel="Add an activity"
          />
        </View>
        <Button
          variant="secondary"
          icon="plus"
          onPress={add}
          disabled={!draft.trim()}
          accessibilityLabel="Add activity"
        >
          Add
        </Button>
      </View>

      {didYouMean ? (
        <View style={[styles.prompt, { backgroundColor: c.brandTint }]} accessibilityLiveRegion="polite">
          <T v="body-sm">{`Did you mean ${activityLabel(didYouMean.suggestion)}? You typed "${didYouMean.typed}".`}</T>
          <View style={styles.promptButtons}>
            <Button size="sm" onPress={() => choose(didYouMean.suggestion)}>
              {`Yes, ${activityLabel(didYouMean.suggestion)}`}
            </Button>
            <Button size="sm" variant="outline" onPress={() => choose(didYouMean.typed)}>
              {`No, keep "${didYouMean.typed}"`}
            </Button>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space[3] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  add: { flexDirection: 'row', alignItems: 'flex-start', gap: space[2] },
  input: { flex: 1 },
  prompt: { gap: space[2], padding: space[3], borderRadius: 10 },
  promptButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
});
