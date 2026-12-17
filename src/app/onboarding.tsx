import { MAX_INTERESTS, type SkillLevel } from '@shared/api';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ActivityPicker } from '@/components/ActivityPicker';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Field, Notice } from '@/components/Field';
import { XPBar } from '@/components/Gamify';
import { Illustration, type Scene } from '@/components/Illustration';
import { FadeIn } from '@/components/motion';
import { UsernameField, type UsernameState } from '@/components/UsernameField';
import { Screen } from '@/components/Screen';
import { T } from '@/components/Text';
import { completeOnboarding, updateMe } from '@/lib/api';
import type { InputInstance } from '@/lib/keyboard';
import { activityIcon, activityLabel, goalIdeas } from '@/lib/activities';
import { useAuth } from '@/lib/auth';
import { errorText } from '@/lib/format';
import { ApiError } from '@/lib/http';
import { getCoords } from '@/lib/location';
import { refreshActivities } from '@/lib/useActivities';
import { normaliseUsername } from '@shared/api';
import { space } from '@/theme';

const LEVELS: { id: SkillLevel; label: string }[] = [
  { id: 'beginner', label: 'New to it' },
  { id: 'intermediate', label: 'Regular' },
  { id: 'advanced', label: 'Serious' },
];

const STEPS = 5;

export default function Onboarding() {
  const { me } = useAuth();
  // Made before usernames existed: everything else is already set, so only ask for the username.
  if (me?.onboarded && !me.username) return <ChooseUsername />;
  return <Steps />;
}

/** One small screen for existing accounts that still need a username. */
function ChooseUsername() {
  const { me, setMe } = useAuth();
  const [username, setUsername] = useState('');
  const [state, setState] = useState<UsernameState>('empty');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ok = state === 'free' || state === 'unknown';

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      setMe(await updateMe({ username }));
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
          <Button block onPress={save} loading={busy} disabled={!ok}>
            Continue
          </Button>
        </View>
      }
    >
      <View style={styles.q}>
        <T v="display-serif" accessibilityRole="header">
          {`Pick a username${me?.name ? `, ${me.name.split(' ')[0]}` : ''}`}
        </T>
        <T v="body" color="inkMuted">
          People now find each other by username. Choose yours: it is unique to you and you can change it later.
        </T>
        <UsernameField value={username} onChangeText={setUsername} onState={setState} autoFocus />
      </View>
    </Screen>
  );
}

function Steps() {
  const usernameInput = useRef<InputInstance>(null);
  const { setMe } = useAuth();
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [usernameState, setUsernameState] = useState<UsernameState>('empty');
  const [levels, setLevels] = useState<Record<string, SkillLevel>>({});
  const [goalActivity, setGoalActivity] = useState<string | null>(null);
  const [goalTitle, setGoalTitle] = useState('');
  const [neverTried, setNeverTried] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const picked = Object.keys(levels);

  const toggle = (a: string) =>
    setLevels((prev) => {
      const next = { ...prev };
      if (next[a]) delete next[a];
      else if (Object.keys(next).length < MAX_INTERESTS) next[a] = 'beginner';
      return next;
    });

  const usernameOk = usernameState === 'free' || usernameState === 'unknown';
  const nameOk = name.trim().length >= 2;
  const goalOk = !!goalActivity && picked.includes(goalActivity) && goalTitle.trim().length >= 3;
  const canNext = [nameOk && usernameOk, picked.length > 0, goalOk, true, true][step];
  // Say what is missing instead of leaving a dead button.
  const missing = [
    !nameOk
      ? 'Add your name to continue.'
      : usernameState === 'taken'
        ? 'That username is taken. Try another.'
        : !usernameOk
          ? 'Choose a username to continue.'
          : null,
    picked.length === 0 ? 'Pick at least one activity to continue.' : null,
    !goalActivity
      ? 'Choose the activity your goal is about.'
      : goalTitle.trim().length < 3
        ? 'Pick a goal or write your own to continue.'
        : null,
    null,
    null,
  ][step];

  const finish = async (withLocation: boolean) => {
    setBusy(true);
    setError(null);
    try {
      if (withLocation) await getCoords().catch(() => null);
      const me = await completeOnboarding({
        name: name.trim(),
        username: normaliseUsername(username) ?? username,
        interests: picked.map((activity) => ({ activity, skillLevel: levels[activity]! })),
        goal: { title: goalTitle.trim(), category: goalActivity! },
        neverTried: neverTried.trim() || null,
      });
      refreshActivities();
      setMe(me);
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
      // A taken username or a bad name sends the person back to where it can be fixed.
      if (e instanceof ApiError && (e.code === 'username_taken' || e.code === 'invalid_username')) setStep(0);
    }
  };

  return (
    <Screen
      edges={['top', 'bottom']}
      footer={
        <View style={styles.footer}>
          {error ? <Notice tone="danger">{error}</Notice> : null}
          {!error && missing ? <Notice>{missing}</Notice> : null}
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
        <Question
          title="Let's set you up"
          sub="Both are required. People find you by your username."
          scene={SCENES[0]!}
        >
          <Field
            label="Your name"
            placeholder="Priya"
            value={name}
            onChangeText={setName}
            autoComplete="name"
            maxLength={40}
            autoFocus
            returnKeyType="next"
            onSubmitEditing={() => usernameInput.current?.focus()}
          />
          <UsernameField
            inputRef={usernameInput}
            value={username}
            onChangeText={setUsername}
            onState={setUsernameState}
            onSubmitEditing={() => usernameInput.current?.blur()}
          />
        </Question>
      )}

      {step === 1 && (
        <Question
          title="What are you into?"
          scene={SCENES[1]!}
          sub="Pick as many as you like from the list. Then tell us how often you do each."
        >
          <ActivityPicker selected={picked} onToggle={toggle} />
          {picked.length >= MAX_INTERESTS ? (
            <Notice>{`That is the most you can follow: ${MAX_INTERESTS}.`}</Notice>
          ) : null}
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
        </Question>
      )}

      {step === 2 && (
        <Question
          title="What is your main goal?"
          sub="One goal. Your weekly quests are built around it."
          scene={SCENES[2]!}
        >
          <View style={styles.chips}>
            {picked.map((a) => (
              <Chip
                key={a}
                icon={activityIcon(a)}
                selected={goalActivity === a}
                onPress={() => {
                  setGoalActivity(a);
                  setGoalTitle('');
                }}
              >
                {activityLabel(a)}
              </Chip>
            ))}
          </View>
          {goalActivity ? (
            <>
              <View style={styles.chips}>
                {goalIdeas(goalActivity).map((g) => (
                  <Chip key={g} selected={goalTitle === g} onPress={() => setGoalTitle(g)}>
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
          scene={SCENES[3]!}
          sub="Optional. Something you have avoided but would be good for you. We use it to pick stretch quests."
        >
          <ActivityPicker
            selected={neverTried ? [neverTried.toLowerCase()] : []}
            onToggle={(a) => setNeverTried((cur) => (cur.toLowerCase() === a ? '' : activityLabel(a)))}
            exclude={picked}
          />
        </Question>
      )}

      {step === 4 && (
        <Question
          title="Find people near you"
          scene={SCENES[4]!}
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

const SCENES: Scene[] = ['trail', 'search', 'trophy', 'map', 'friends'];

/** Five coral segments; the current one fills as you arrive. */
function Progress({ step }: { step: number }) {
  return (
    <View style={styles.progress} accessibilityLabel={`Step ${step + 1} of ${STEPS}`} accessibilityRole="progressbar">
      {Array.from({ length: STEPS }, (_, i) => (
        <XPBar key={i} progress={i <= step ? 1 : 0} height={6} style={styles.seg} />
      ))}
    </View>
  );
}

/** One step: a small scene, the question and its controls, rising in each time the step changes. */
function Question({
  title,
  sub,
  scene,
  children,
}: {
  title: string;
  sub: string;
  scene: Scene;
  children: React.ReactNode;
}) {
  return (
    <FadeIn key={title} style={styles.q}>
      <View style={styles.art}>
        <Illustration scene={scene} size={128} />
      </View>
      <T v="display-serif" accessibilityRole="header">
        {title}
      </T>
      <T v="body" color="inkMuted">
        {sub}
      </T>
      {children}
    </FadeIn>
  );
}

const styles = StyleSheet.create({
  progress: { flexDirection: 'row', gap: space[1], paddingTop: space[5] },
  seg: { flex: 1 },
  q: { gap: space[4] },
  art: { alignItems: 'flex-start' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  levelRow: { gap: space[2] },
  footer: { gap: space[2] },
});
