import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Field, Notice } from '@/components/Field';
import { Header, Screen, Section } from '@/components/Screen';
import { T } from '@/components/Text';
import { createPost, getUserQuest } from '@/lib/api';
import { FEELINGS } from '@/lib/activities';
import { useMe } from '@/lib/auth';
import { notify } from '@/lib/confirm';
import { errorText } from '@/lib/format';
import { getCoords } from '@/lib/location';
import { compressAndUpload, pickPhoto } from '@/lib/media';
import type { UserQuest } from '@shared/api';
import { radius, space, useTheme } from '@/theme';

export default function NewPost() {
  const { uq: uqId } = useLocalSearchParams<{ uq: string }>();
  const me = useMe();
  const router = useRouter();
  const { c } = useTheme();
  const [uq, setUq] = useState<UserQuest | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  const [feeling, setFeeling] = useState<string | null>(null);
  const [visibility, setVisibility] = useState<'public' | 'private'>('public');
  const [shareArea, setShareArea] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (uqId)
      getUserQuest(uqId)
        .then(setUq)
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
      router.dismissTo('/');
      if (progress) {
        const msg =
          progress.status === 'completed'
            ? `Quest done. Streak: ${progress.streak} ${progress.streak === 1 ? 'day' : 'days'}.`
            : `${progress.progress} of ${progress.target} done. Streak: ${progress.streak} ${progress.streak === 1 ? 'day' : 'days'}.`;
        notify('Posted', msg);
      }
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
    >
      <Header title="Post proof" back />
      {uq ? <T v="title">{uq.quest.title}</T> : null}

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
        <View style={styles.row}>
          <Chip selected={visibility === 'public'} onPress={() => setVisibility('public')}>
            Everyone
          </Chip>
          <Chip selected={visibility === 'private'} onPress={() => setVisibility('private')}>
            Only me
          </Chip>
          <Chip icon="map-pin" selected={shareArea} onPress={() => setShareArea(!shareArea)}>
            Show in Nearby
          </Chip>
        </View>
        <T v="caption" color="inkMuted">
          Nearby uses your area, rounded to about 1 km.
        </T>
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
