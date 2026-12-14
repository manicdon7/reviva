import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Field, Notice } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { T } from '@/components/Text';
import { completeOnboarding } from '@/lib/api';
import { ACTIVITIES, ACTIVITY_ICON, ACTIVITY_LABEL, type Activity } from '@/lib/activities';
import { useAuth } from '@/lib/auth';
import { errorText } from '@/lib/format';
import { getCoords } from '@/lib/location';
import { radius, space, useTheme } from '@/theme';

type Level = 'beginner' | 'intermediate' | 'advanced';
const LEVELS: { id: Level; label: string }[] = [
  { id: 'beginner', label: 'New to it' },
  { id: 'intermediate', label: 'Regular' },
  { id: 'advanced', label: 'Serious' },
];

const GOAL_IDEAS: Record<Activity, string[]> = {
  swimming: ['Swim 1 km without stopping', 'Learn to swim properly', 'Swim 3 times a week'],
  badminton: ['Play badminton 3 times a week', 'Win a local doubles game', 'Improve my smash'],
  cycling: ['Ride 50 km in one go', 'Cycle to work twice a week', 'Ride ECR to Mahabalipuram'],
  running: ['Run 5 km without stopping', 'Run a 10 km race', 'Run 3 times a week'],
  drawing: ['Fill a sketchbook', 'Draw every day for 30 days', 'Draw people from life'],
  gym: ['Train 4 times a week', 'Do 10 push-ups in a row', 'Deadlift my body weight'],
};

const STEPS = 5;

export default function Onboarding() {
  const { setMe } = useAuth();
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [levels, setLevels] = useState<Partial<Record<Activity, Level>>>({});
  const [goalActivity, setGoalActivity] = useState<Activity | null>(null);
  const [goalTitle, setGoalTitle] = useState('');
  const [neverTried, setNeverTried] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const picked = Object.keys(levels) as Activity[];

  const toggle = (a: Activity) =>
    setLevels((prev) => {
      const next = { ...prev };
      if (next[a]) delete next[a];
      else next[a] = 'beginner';
      return next;
    });

  const canNext = [
    name.trim().length >= 2,
    picked.length > 0,
    !!goalActivity && goalTitle.trim().length >= 3,
    true,
    true,
  ][step];

  const finish = async (withLocation: boolean) => {
    setBusy(true);
    setError(null);
    try {
      if (withLocation) await getCoords().catch(() => null);
      const me = await completeOnboarding({
        name: name.trim(),
        interests: picked.map((activity) => ({ activity, skillLevel: levels[activity]! })),
        goal: { title: goalTitle.trim(), category: goalActivity! },
        neverTried: neverTried.trim() || null,
      });
      setMe(me);
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };

  return (
    <Screen
      edges={['top', 'bottom']}
      footer={
        <View style={styles.footer}>
          {error ? <Notice tone="danger">{error}</Notice> : null}
          {step < STEPS - 1 ? (
            <Button block onPress={() => setStep(step + 1)} disabled={!canNext}>
              Continue
            </Button>
          ) : (
            <>
              <Button block onPress={() => finish(true)} loading={busy}>
                Allow location and finish
              </Button>
              <Button block variant="ghost" onPress={() => finish(false)} disabled={busy}>
                Not now
              </Button>
            </>
          )}
          {step > 0 ? (
            <Button block variant="ghost" onPress={() => setStep(step - 1)} disabled={busy}>
              Back
            </Button>
          ) : null}
        </View>
      }
    >
      <Progress step={step} />

      {step === 0 && (
        <Question title="What should people call you?" sub="Your first name is enough.">
          <Field
            placeholder="Your name"
            value={name}
            onChangeText={setName}
            autoComplete="name"
            maxLength={40}
            autoFocus
          />
        </Question>
      )}

      {step === 1 && (
        <Question title="What are you into?" sub="Pick everything you do now, then how often.">
          <View style={styles.chips}>
            {ACTIVITIES.map((a) => (
              <Chip key={a} icon={ACTIVITY_ICON[a]} selected={!!levels[a]} onPress={() => toggle(a)}>
                {ACTIVITY_LABEL[a]}
              </Chip>
            ))}
          </View>
          {picked.map((a) => (
            <View key={a} style={styles.levelRow}>
              <T v="label" style={styles.levelName}>
                {ACTIVITY_LABEL[a]}
              </T>
              <View style={styles.chips}>
                {LEVELS.map((l) => (
                  <Chip key={l.id} selected={levels[a] === l.id} onPress={() => setLevels({ ...levels, [a]: l.id })}>
                    {l.label}
                  </Chip>
                ))}
              </View>
            </View>
          ))}
        </Question>
      )}

      {step === 2 && (
        <Question title="What is your main goal?" sub="One goal. Your weekly quests are built around it.">
          <View style={styles.chips}>
            {picked.map((a) => (
              <Chip
                key={a}
                icon={ACTIVITY_ICON[a]}
                selected={goalActivity === a}
                onPress={() => {
                  setGoalActivity(a);
                  setGoalTitle('');
                }}
              >
                {ACTIVITY_LABEL[a]}
              </Chip>
            ))}
          </View>
          {goalActivity ? (
            <>
              <View style={styles.chips}>
                {GOAL_IDEAS[goalActivity].map((g) => (
                  <Chip key={g} tone="soft" selected={goalTitle === g} onPress={() => setGoalTitle(g)}>
                    {g}
                  </Chip>
                ))}
              </View>
              <Field
                label="Or write your own"
                placeholder="Run 5 km without stopping"
                value={goalTitle}
                onChangeText={setGoalTitle}
                maxLength={120}
              />
            </>
          ) : null}
        </Question>
      )}

      {step === 3 && (
        <Question
          title="What have you never tried?"
          sub="Something you have avoided but would be good for you. We use it for stretch quests."
        >
          <View style={styles.chips}>
            {ACTIVITIES.filter((a) => !levels[a]).map((a) => (
              <Chip
                key={a}
                icon={ACTIVITY_ICON[a]}
                selected={neverTried === ACTIVITY_LABEL[a]}
                onPress={() => setNeverTried(ACTIVITY_LABEL[a])}
              >
                {ACTIVITY_LABEL[a]}
              </Chip>
            ))}
          </View>
          <Field placeholder="Or describe it" value={neverTried} onChangeText={setNeverTried} maxLength={120} />
        </Question>
      )}

      {step === 4 && (
        <Question
          title="Find people near you"
          sub="Nearby posts and meetups use your area, rounded to about 1 km. Your exact location is never shown."
        >
          <T v="body-sm" color="inkMuted">
            You can change this later in your phone settings.
          </T>
        </Question>
      )}
    </Screen>
  );
}

function Progress({ step }: { step: number }) {
  const { c } = useTheme();
  return (
    <View style={styles.progress} accessibilityLabel={`Step ${step + 1} of ${STEPS}`} accessibilityRole="progressbar">
      {Array.from({ length: STEPS }, (_, i) => (
        <View key={i} style={[styles.seg, { backgroundColor: i <= step ? c.brand : c.surfaceSunk }]} />
      ))}
    </View>
  );
}

function Question({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <View style={styles.q}>
      <T v="display-lg" accessibilityRole="header">
        {title}
      </T>
      <T v="body" color="inkMuted">
        {sub}
      </T>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  progress: { flexDirection: 'row', gap: space[1], paddingTop: space[6] },
  seg: { flex: 1, height: 6, borderRadius: radius.pill },
  q: { gap: space[4] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  levelRow: { gap: space[2] },
  levelName: { marginTop: space[1] },
  footer: { gap: space[2] },
});
