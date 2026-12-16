import { MAX_INTERESTS, type SkillLevel } from '@shared/api';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { updateGoal, updateInterests } from '@/lib/api';
import { activityIcon, activityLabel, goalIdeas } from '@/lib/activities';
import { useAuth } from '@/lib/auth';
import { errorText } from '@/lib/format';
import { refreshActivities } from '@/lib/useActivities';
import { space } from '@/theme';
import { ActivityPicker } from './ActivityPicker';
import { Button } from './Button';
import { Chip } from './Chip';
import { Field, Notice } from './Field';
import { Section } from './Screen';
import { T } from './Text';

const LEVELS: { id: SkillLevel; label: string }[] = [
  { id: 'beginner', label: 'New to it' },
  { id: 'intermediate', label: 'Regular' },
  { id: 'advanced', label: 'Serious' },
];

type Message = { text: string; danger?: boolean } | null;

/** Add or remove any activities, and say how experienced you are in each. */
export function ActivitiesEditor() {
  const { me, setMe } = useAuth();
  const [levels, setLevels] = useState<Record<string, SkillLevel>>(() =>
    Object.fromEntries((me?.interests ?? []).map((i) => [i.activity, i.skillLevel])),
  );
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Message>(null);
  const picked = Object.keys(levels);

  const toggle = (a: string) => {
    setMsg(null);
    setLevels((prev) => {
      const next = { ...prev };
      if (next[a]) delete next[a];
      else if (Object.keys(next).length < MAX_INTERESTS) next[a] = 'beginner';
      return next;
    });
  };

  const save = async () => {
    if (picked.length === 0) return setMsg({ text: 'Keep at least 1 activity.', danger: true });
    setBusy(true);
    try {
      const saved = await updateInterests({
        interests: picked.map((activity) => ({ activity, skillLevel: levels[activity]! })),
      });
      setMe(saved);
      // The server tidies names (aliases, spelling), so show what was actually saved.
      setLevels(Object.fromEntries(saved.interests.map((i) => [i.activity, i.skillLevel])));
      refreshActivities();
      setMsg({ text: 'Saved. Your quests now include these activities.' });
    } catch (e) {
      setMsg({ text: errorText(e), danger: true });
    }
    setBusy(false);
  };

  return (
    <Section title="Your activities">
      <T
        v="body-sm"
        color="inkMuted"
      >{`Follow as many as you like, up to ${MAX_INTERESTS}. Tap to add or remove, or add your own.`}</T>
      <ActivityPicker selected={picked} onToggle={toggle} />
      {picked.map((a) => (
        <View key={a} style={styles.levelRow}>
          <T v="label">{activityLabel(a)}</T>
          <View style={styles.chips}>
            {LEVELS.map((l) => (
              <Chip key={l.id} selected={levels[a] === l.id} onPress={() => setLevels({ ...levels, [a]: l.id })}>
                {l.label}
              </Chip>
            ))}
          </View>
        </View>
      ))}
      {msg ? <Notice tone={msg.danger ? 'danger' : 'info'}>{msg.text}</Notice> : null}
      <Button variant="secondary" onPress={save} loading={busy}>
        Save activities
      </Button>
    </Section>
  );
}

/** Change the one main goal your weekly quests are built around. */
export function GoalEditor() {
  const { me, setMe } = useAuth();
  const [activity, setActivity] = useState<string | null>(me?.goal?.category ?? me?.interests[0]?.activity ?? null);
  const [title, setTitle] = useState(me?.goal?.title ?? '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Message>(null);

  const save = async () => {
    if (!activity || title.trim().length < 3)
      return setMsg({ text: 'Pick an activity and write your goal.', danger: true });
    setBusy(true);
    try {
      const saved = await updateGoal({ title: title.trim(), category: activity });
      setMe(saved);
      if (saved.goal) setActivity(saved.goal.category);
      setMsg({ text: 'Saved. Your weekly quests follow this goal.' });
    } catch (e) {
      setMsg({ text: errorText(e), danger: true });
    }
    setBusy(false);
  };

  const options = [...new Set([...(me?.interests.map((i) => i.activity) ?? []), ...(activity ? [activity] : [])])];
  return (
    <Section title="Main goal">
      <View style={styles.chips}>
        {options.map((a) => (
          <Chip key={a} icon={activityIcon(a)} selected={activity === a} onPress={() => setActivity(a)}>
            {activityLabel(a)}
          </Chip>
        ))}
      </View>
      {activity ? (
        <View style={styles.chips}>
          {goalIdeas(activity).map((g) => (
            <Chip key={g} selected={title === g} onPress={() => setTitle(g)}>
              {g}
            </Chip>
          ))}
        </View>
      ) : null}
      <Field
        label="Your goal"
        value={title}
        onChangeText={setTitle}
        maxLength={120}
        placeholder="Run 5 km without stopping"
      />
      {msg ? <Notice tone={msg.danger ? 'danger' : 'info'}>{msg.text}</Notice> : null}
      <Button variant="secondary" onPress={save} loading={busy}>
        Save goal
      </Button>
    </Section>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  levelRow: { gap: space[2] },
});
