import { extractTags, type FeedPost } from '@shared/api';
import { PlaceField, TagsField } from './PostDetailsFields';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { editPost } from '@/lib/api';
import { FEELINGS } from '@/lib/activities';
import { errorText } from '@/lib/format';
import { space } from '@/theme';
import { Button } from './Button';
import { Chip } from './Chip';
import { Field, SwitchRow } from './Field';
import { Sheet } from './Sheet';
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
  return (
    <Sheet visible={!!post} onClose={onClose}>
      {post ? <Form key={post.id} post={post} onClose={onClose} onSaved={onSaved} /> : null}
    </Sheet>
  );
}

function Form({ post, onClose, onSaved }: { post: FeedPost; onClose: () => void; onSaved: (post: FeedPost) => void }) {
  const [caption, setCaption] = useState(post.caption ?? '');
  const [feeling, setFeeling] = useState<string | null>(post.feelingTag);
  const [isPrivate, setPrivate] = useState(post.visibility === 'private');
  const [place, setPlace] = useState(post.placeName ?? '');
  const [tags, setTags] = useState(post.tags.filter((t) => !extractTags(post.caption).includes(t)));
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
          placeName: place.trim() || null,
          tags,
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
      <PlaceField value={place} onChange={setPlace} />
      <TagsField caption={caption} tags={tags} onChange={setTags} />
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
  body: { padding: space[4], paddingTop: space[2], gap: space[3] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
});
