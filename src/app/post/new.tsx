import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Field, Notice, SwitchRow } from '@/components/Field';
import { Header, Screen, Section } from '@/components/Screen';
import { T } from '@/components/Text';
import { createPost, getProfile, getThisWeek, getUserQuest } from '@/lib/api';
import { activityIcon, FEELINGS } from '@/lib/activities';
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
        setUq(open.find((q) => q.status === 'active') ?? open[0] ?? null);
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
    if (!me || !uq) return;
    setBusy(true);
    setError(null);
    try {
      const coords = shareArea ? await getCoords().catch(() => null) : null;
      const mediaId = await compressAndUpload(photo);
      const { progress } = await createPost({
        userQuestId: uq.id,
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
          title: uq.quest.title,
          progress: { done: progress.progress, target: progress.target },
          streak: progress.streak,
          completed,
          activity: uq.quest.activity,
          xp: uq.quest.xp,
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
        <Button block onPress={post} loading={busy} disabled={!uq}>
          Post proof
        </Button>
      }
      header={<Header title="Post proof" back />}
    >
      {choices ? (
        <Section title="Which quest?">
          {choices.length === 0 ? (
            <T v="body-sm" color="inkMuted">
              Every quest this week is done. Add your own from Today to keep going.
            </T>
          ) : (
            <View style={styles.row}>
              {choices.map((q) => (
                <Chip
                  key={q.id}
                  icon={activityIcon(q.quest.activity)}
                  selected={uq?.id === q.id}
                  onPress={() => setUq(q)}
                >
                  {q.quest.title}
                </Chip>
              ))}
            </View>
          )}
        </Section>
      ) : uq ? (
        <T v="display-md">{uq.quest.title}</T>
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
