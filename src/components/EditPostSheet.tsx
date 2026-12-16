import type { FeedPost } from '@shared/api';
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { editPost } from '@/lib/api';
import { FEELINGS } from '@/lib/activities';
import { errorText } from '@/lib/format';
import { radius, space, useTheme } from '@/theme';
import { Button } from './Button';
import { Chip } from './Chip';
import { Field, SwitchRow } from './Field';
import { T } from './Text';

/** Change a post's caption, feeling or who can see it. The photo and quest stay as they were. */
export function EditPostSheet({
  post,
  onClose,
  onSaved,
}: {
  post: FeedPost | null;
  onClose: () => void;
  onSaved: (post: FeedPost) => void;
}) {
  const { c, shadow } = useTheme();
  return (
    <Modal visible={!!post} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={styles.scrim} onPress={onClose} accessibilityLabel="Close" />
        <View style={[styles.sheet, shadow.sheet, { backgroundColor: c.surfaceRaised }]}>
          {post ? <Form key={post.id} post={post} onClose={onClose} onSaved={onSaved} /> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Form({ post, onClose, onSaved }: { post: FeedPost; onClose: () => void; onSaved: (post: FeedPost) => void }) {
  const [caption, setCaption] = useState(post.caption ?? '');
  const [feeling, setFeeling] = useState<string | null>(post.feelingTag);
  const [isPrivate, setPrivate] = useState(post.visibility === 'private');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      onSaved(
        await editPost(post.id, {
          caption: caption.trim() || null,
          feelingTag: feeling,
          visibility: isPrivate ? 'private' : 'public',
        }),
      );
      onClose();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
      <T v="display-md">Edit post</T>
      <Field
        label="Caption"
        placeholder="What did you do?"
        value={caption}
        onChangeText={setCaption}
        multiline
        maxLength={500}
        error={error}
      />
      <T v="label">How did it feel?</T>
      <View style={styles.chips}>
        {FEELINGS.map((f) => (
          <Chip key={f} selected={feeling === f} onPress={() => setFeeling(feeling === f ? null : f)}>
            {f}
          </Chip>
        ))}
      </View>
      <SwitchRow
        label="Only me"
        hint="Hide this post from everyone else. You can change it back any time."
        value={isPrivate}
        onValueChange={setPrivate}
      />
      <Button block onPress={save} loading={busy}>
        Save changes
      </Button>
      <Button block variant="ghost" onPress={onClose} disabled={busy}>
        Cancel
      </Button>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end' },
  scrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, maxHeight: '90%' },
  body: { padding: space[4], paddingBottom: space[6], gap: space[3] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
});
