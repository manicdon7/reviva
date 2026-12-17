import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ActivityPicker } from '@/components/ActivityPicker';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Field } from '@/components/Field';
import { useSafetyAck } from '@/components/SafetyAck';
import { Header, Screen, Section } from '@/components/Screen';
import { addCustomQuest } from '@/lib/api';
import { catalogEntry } from '@shared/api';
import type { Activity } from '@/lib/activities';
import { useAuth } from '@/lib/auth';
import { errorText } from '@/lib/format';
import { space } from '@/theme';

export default function NewQuest() {
  const router = useRouter();
  const { me } = useAuth();
  const [title, setTitle] = useState('');
  const [activity, setActivity] = useState<Activity>(me?.goal?.category ?? me?.interests[0]?.activity ?? 'running');
  const [target, setTarget] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { ask, sheet } = useSafetyAck();

  const save = async () => {
    if (title.trim().length < 3) return setError('Write a title that starts with a verb, like "Run 5 km".');
    const entry = catalogEntry(activity);
    const risk = entry?.risk ?? 'low';
    const agreed =
      risk === 'low' ||
      (await ask({
        id: '',
        title: title.trim(),
        activity,
        type: 'weekly',
        difficulty: 1,
        description: '',
        targetCount: target,
        xp: 0,
        custom: true,
        risk,
        safetyTips: entry?.tips ?? [],
      }));
    if (!agreed) return;
    setBusy(true);
    try {
      const uq = await addCustomQuest(title.trim(), activity, target, agreed);
      router.replace(`/quest/${uq.id}`);
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };

  return (
    <Screen
      edges={['top', 'bottom']}
      footer={
        <Button block onPress={save} loading={busy}>
          Add quest
        </Button>
      }
      header={<Header title="Your own quest" back />}
    >
      <Field
        label="Quest"
        placeholder="Swim 3 times this week"
        value={title}
        onChangeText={(t) => {
          setTitle(t);
          setError(null);
        }}
        maxLength={80}
        hint="Start with a verb and include a number."
        error={error}
      />
      <Section title="Activity">
        <ActivityPicker selected={[activity]} onToggle={setActivity} />
      </Section>
      <Section title="Sessions this week">
        <View style={styles.row}>
          {[1, 2, 3, 4, 5, 7].map((n) => (
            <Chip key={n} selected={target === n} onPress={() => setTarget(n)}>
              {String(n)}
            </Chip>
          ))}
        </View>
      </Section>
      {sheet}
    </Screen>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] } });
