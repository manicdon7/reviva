import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ActivityPicker } from '@/components/ActivityPicker';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Field, Notice, SwitchRow } from '@/components/Field';
import { Header, Screen, Section } from '@/components/Screen';
import { T } from '@/components/Text';
import { addCustomQuest, createPost, getProfile, getThisWeek, getUserQuest } from '@/lib/api';
import { activityIcon, FEELINGS, type Activity } from '@/lib/activities';
import { useAuth } from '@/lib/auth';
import { useCelebrate } from '@/lib/celebrate';
import { errorText } from '@/lib/format';
import { getCoords } from '@/lib/location';
import { compressAndUpload, pickPhoto } from '@/lib/media';
import type { UserQuest } from '@shared/api';
import { radius, space, useTheme } from '@/theme';

export default function NewPost() {
  const { uq: uqId } = useLocalSearchParams<{ uq: string }>();
  const { me: profile, refreshMe } = useAuth();
  const me = profile?.id ?? null;
  const celebrate = useCelebrate();
  const router = useRouter();
  const { c } = useTheme();
  const [uq, setUq] = useState<UserQuest | null>(null);
  // Opened from the Post proof tab without a quest: choose one of this week's open quests.
  const [choices, setChoices] = useState<UserQuest[] | null>(null);
  // "Something else": proof of a thing that isn't one of this week's quests. Posting turns it into a
  // one-time quest of your own, so it still earns a stamp, XP and a streak day.
  const [other, setOther] = useState(false);
  const [otherTitle, setOtherTitle] = useState('');
  const [otherActivity, setOtherActivity] = useState<Activity>(
    profile?.goal?.category ?? profile?.interests[0]?.activity ?? 'running',
  );
  // The quest made for "Something else", kept so a retry after a failed upload doesn't make another.
  const madeFor = useRef<{ key: string; uq: UserQuest } | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  const [feeling, setFeeling] = useState<string | null>(null);
  const [visibility, setVisibility] = useState<'public' | 'private'>('public');
  const [shareArea, setShareArea] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (uqId) {
      getUserQuest(uqId)
        .then(setUq)
        .catch((e) => setError(errorText(e)));
      return;
    }
    getThisWeek()
      .then((week) => {
        const open = week.filter((q) => q.status !== 'completed');
        setChoices(open);
        const first = open.find((q) => q.status === 'active') ?? open[0] ?? null;
        setUq(first);
        if (!first) setOther(true);
      })
      .catch((e) => setError(errorText(e)));
  }, [uqId]);

  const pick = async (source: 'camera' | 'library') => {
    try {
      const uri = await pickPhoto(source);
      if (uri) {
        setPhoto(uri);
        setError(null);
      }
    } catch (e) {
      setError(errorText(e));
    }
  };

  const post = async () => {
    if (!photo) return setError('Add a photo to post your proof.');
    const what = otherTitle.trim();
    if (other && what.length < 3) return setError('Say what you did, like "Tried a pottery class".');
    if (!me || (!other && !uq)) return;
    setBusy(true);
    setError(null);
    try {
      let target = uq;
      if (other) {
        const key = `${what}|${otherActivity}`;
        if (madeFor.current?.key !== key) madeFor.current = { key, uq: await addCustomQuest(what, otherActivity, 1) };
        target = madeFor.current.uq;
      }
      if (!target) return setBusy(false);
      const coords = shareArea ? await getCoords().catch(() => null) : null;
      const mediaId = await compressAndUpload(photo);
      const { progress } = await createPost({
        userQuestId: target.id,
        mediaId,
        caption: caption.trim() || null,
        feelingTag: feeling,
        visibility,
        location: coords,
      });
      const completed = progress?.status === 'completed';
      // A finished quest moves your level: read the new lifetime XP for the level bar (best effort).
      const totalXp = completed
        ? await getProfile(me)
            .then((p) => p.xp)
            .catch(() => undefined)
        : undefined;
      router.dismissTo('/');
      void refreshMe(); // the streak on your profile moves straight away
      if (progress)
        celebrate({
          title: target.quest.title,
          progress: { done: progress.progress, target: progress.target },
          streak: progress.streak,
          completed,
          activity: target.quest.activity,
          xp: target.quest.xp,
          totalXp,
        });
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };

  return (
    <Screen
      edges={['top', 'bottom']}
      footer={
        <Button block onPress={post} loading={busy} disabled={!uq && !other}>
          Post proof
        </Button>
      }
      header={<Header title="Post proof" back />}
    >
      {choices ? (
        <Section title="Which quest?">
          {choices.length === 0 ? (
            <T v="body-sm" color="inkMuted">
              Every quest this week is done. Post anything else you did below.
            </T>
          ) : null}
          <View style={styles.row}>
            {choices.map((q) => (
              <Chip
                key={q.id}
                icon={activityIcon(q.quest.activity)}
                selected={!other && uq?.id === q.id}
                onPress={() => {
                  setUq(q);
                  setOther(false);
                  setError(null);
                }}
              >
                {q.quest.title}
              </Chip>
            ))}
            <Chip
              icon="sparkles"
              selected={other}
              onPress={() => {
                setOther(true);
                setError(null);
              }}
            >
              Something else
            </Chip>
          </View>
        </Section>
      ) : uq ? (
        <T v="display-md">{uq.quest.title}</T>
      ) : null}

      {other ? (
        <>
          <Field
            label="What did you do?"
            placeholder="Tried a pottery class"
            value={otherTitle}
            onChangeText={(t) => {
              setOtherTitle(t);
              setError(null);
            }}
            maxLength={80}
            hint="It goes in your passport as a one-time quest, with a stamp and XP."
          />
          <Section title="Activity">
            <ActivityPicker selected={[otherActivity]} onToggle={setOtherActivity} />
          </Section>
        </>
      ) : null}

      {photo ? (
        <View style={styles.previewWrap}>
          <Image
            source={{ uri: photo }}
            style={[styles.preview, { backgroundColor: c.surfaceSunk }]}
            contentFit="cover"
            accessibilityLabel="Your proof photo"
          />
          <Button variant="outline" size="sm" onPress={() => setPhoto(null)}>
            Change photo
          </Button>
        </View>
      ) : (
        <View style={[styles.placeholder, { backgroundColor: c.surfaceSunk, borderColor: c.lineStrong }]}>
          <T v="body-sm" color="inkMuted">
            A real photo from today. Cropped 4:5.
          </T>
          <View style={styles.row}>
            <Button icon="camera" onPress={() => pick('camera')}>
              Take photo
            </Button>
            <Button variant="outline" icon="image" onPress={() => pick('library')}>
              Choose
            </Button>
          </View>
        </View>
      )}

      <Field
        label="Caption"
        placeholder="400 m without stopping. Last month I managed 100."
        value={caption}
        onChangeText={setCaption}
        multiline
        maxLength={500}
      />

      <Section title="How did it go?">
        <View style={styles.row}>
          {FEELINGS.map((f) => (
            <Chip key={f} selected={feeling === f} onPress={() => setFeeling(feeling === f ? null : f)}>
              {f}
            </Chip>
          ))}
        </View>
      </Section>

      <Section title="Who can see it">
        <SwitchRow
          label="Only me"
          hint="Keep this post off the feed. It still counts for your quest and streak."
          value={visibility === 'private'}
          onValueChange={(v) => setVisibility(v ? 'private' : 'public')}
        />
        <SwitchRow
          label="Show to nearby people"
          hint="Uses your area, rounded to about 1 km."
          value={shareArea}
          onValueChange={setShareArea}
        />
      </Section>

      {error ? <Notice tone="danger">{error}</Notice> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  previewWrap: { gap: space[2], alignItems: 'flex-start' },
  preview: { width: '100%', aspectRatio: 4 / 5, borderRadius: radius.md },
  placeholder: {
    aspectRatio: 4 / 5,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[3],
    padding: space[4],
  },
});
