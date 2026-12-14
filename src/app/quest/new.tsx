import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Field } from '@/components/Field';
import { Header, Screen, Section } from '@/components/Screen';
import { addCustomQuest } from '@/lib/api';
import { ACTIVITIES, ACTIVITY_ICON, ACTIVITY_LABEL, type Activity } from '@/lib/activities';
import { errorText } from '@/lib/format';
import { space } from '@/theme';

export default function NewQuest() {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [activity, setActivity] = useState<Activity>('running');
  const [target, setTarget] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    if (title.trim().length < 3) return setError('Write a title that starts with a verb, like "Run 5 km".');
    setBusy(true);
    try {
      const uq = await addCustomQuest(title.trim(), activity, target);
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
    >
      <Header title="Your own quest" back />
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
        <View style={styles.row}>
          {ACTIVITIES.map((a) => (
            <Chip key={a} icon={ACTIVITY_ICON[a]} selected={activity === a} onPress={() => setActivity(a)}>
              {ACTIVITY_LABEL[a]}
            </Chip>
          ))}
        </View>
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
    </Screen>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] } });
