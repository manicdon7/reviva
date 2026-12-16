import type { Comment, FeedPost } from '@shared/api';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { Field, Notice } from '@/components/Field';
import { PostCard } from '@/components/PostCard';
import { SafetySheet, type SafetyTarget } from '@/components/SafetySheet';
import { Divider, Header, Screen } from '@/components/Screen';
import { T } from '@/components/Text';
import { usePostActions } from '@/components/usePostActions';
import { addComment, deleteComment, editComment, getComments, getPost, startConversation } from '@/lib/api';
import { confirm } from '@/lib/confirm';
import { tap, warn } from '@/lib/haptics';
import { useMe } from '@/lib/auth';
import { errorText, timeShort } from '@/lib/format';
import { ApiError } from '@/lib/http';
import { space } from '@/theme';

export default function PostDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMe();
  const router = useRouter();
  const [post, setPost] = useState<FeedPost | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [draft, setDraft] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [safety, setSafety] = useState<SafetyTarget | null>(null);
  const [missing, setMissing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [p, cs] = await Promise.all([getPost(id), getComments(id)]);
      setPost(p);
      setComments(cs);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) setMissing(true);
      else setError(errorText(e));
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const update = useCallback((_id: string, change: (p: FeedPost) => FeedPost) => {
    setPost((p) => (p ? change(p) : p));
  }, []);
  const { actionsFor, sheet } = usePostActions({
    update,
    onRemoved: () => router.back(),
    onBlocked: () => router.back(),
  });

  const send = async () => {
    if (!draft.trim()) return;
    setBusy(true);
    try {
      if (editingId) await editComment(editingId, draft.trim());
      else await addComment(id, draft);
      tap();
      setDraft('');
      setEditingId(null);
      setError(null);
      await load();
    } catch (e) {
      setError(errorText(e));
    }
    setBusy(false);
  };

  const startEdit = (cm: Comment) => {
    setEditingId(cm.id);
    setDraft(cm.body);
  };
  const cancelEdit = () => {
    setEditingId(null);
    setDraft('');
  };
  const removeComment = async (cm: Comment) => {
    if (!(await confirm({ title: 'Delete this comment?', confirmLabel: 'Delete', destructive: true }))) return;
    try {
      await deleteComment(cm.id);
      warn();
      if (editingId === cm.id) cancelEdit();
      await load();
    } catch (e) {
      setError(errorText(e));
    }
  };

  const chat = async () => {
    if (!post) return;
    try {
      router.push(`/chats/${await startConversation(post.author.id)}`);
    } catch (e) {
      setError(errorText(e));
    }
  };

  if (missing) {
    return (
      <Screen header={<Header title="" back />}>
        <EmptyState icon="image" title="This post is not available." />
      </Screen>
    );
  }

  return (
    <Screen
      padded={false}
      edges={['top', 'bottom']}
      header={<Header title="Post" back />}
      footer={
        <View style={styles.footer}>
          {editingId ? (
            <View style={styles.editing}>
              <T v="caption" color="inkMuted" style={styles.flex}>
                Editing your comment
              </T>
              <Pressable onPress={cancelEdit} accessibilityRole="button" hitSlop={10}>
                <T v="caption" color="accentText">
                  Cancel
                </T>
              </Pressable>
            </View>
          ) : null}
          <View style={styles.composer}>
            <View style={styles.flex}>
              <Field
                placeholder={editingId ? 'Edit your comment' : 'Add a comment'}
                value={draft}
                onChangeText={setDraft}
                maxLength={500}
                onSubmitEditing={send}
                returnKeyType="send"
                accessibilityLabel="Add a comment"
              />
            </View>
            <Button size="sm" onPress={send} loading={busy} disabled={!draft.trim()}>
              {editingId ? 'Update' : 'Post'}
            </Button>
          </View>
        </View>
      }
    >
      {post ? (
        <>
          <PostCard post={post} {...actionsFor(post)} onComments={undefined} onOpen={undefined} />
          {post.author.id !== me ? (
            <View style={styles.pad}>
              <Button block icon="message-circle" onPress={chat}>
                {"I'm into this too"}
              </Button>
            </View>
          ) : null}
        </>
      ) : null}
      {error ? (
        <View style={styles.pad}>
          <Notice tone="danger">{error}</Notice>
        </View>
      ) : null}

      <Divider />
      <View style={styles.comments}>
        <T v="title" accessibilityRole="header" aria-level={2}>
          {comments.length ? `${comments.length} ${comments.length === 1 ? 'comment' : 'comments'}` : 'Comments'}
        </T>
        {comments.length === 0 ? (
          <T v="body-sm" color="inkMuted">
            No comments yet. Say something kind.
          </T>
        ) : null}
        {comments.map((cm) => (
          <View key={cm.id} style={styles.comment}>
            <Pressable
              onPress={() => router.push(`/user/${cm.author.id}`)}
              accessibilityRole="button"
              accessibilityLabel={`${cm.author.name}, open profile`}
            >
              <Avatar name={cm.author.name} size={32} />
            </Pressable>
            <View style={styles.flex}>
              <T v="body-sm" style={styles.commentText}>
                <T v="name">{`${cm.author.name || 'Member'} `}</T>
                {cm.body}
                {cm.editedAt ? (
                  <T v="caption" color="inkMuted">
                    {' (edited)'}
                  </T>
                ) : null}
              </T>
              <View style={styles.meta}>
                <T v="caption" color="inkMuted">
                  {timeShort(cm.createdAt)}
                </T>
                {cm.author.id === me ? (
                  <Pressable onPress={() => startEdit(cm)} accessibilityRole="button" hitSlop={10}>
                    <T v="caption" color="inkMuted">
                      Edit
                    </T>
                  </Pressable>
                ) : null}
                {cm.author.id === me || post?.author.id === me ? (
                  <Pressable onPress={() => void removeComment(cm)} accessibilityRole="button" hitSlop={10}>
                    <T v="caption" color="inkMuted">
                      Delete
                    </T>
                  </Pressable>
                ) : null}
                {cm.author.id !== me ? (
                  <Pressable
                    onPress={() =>
                      setSafety({
                        type: 'comment',
                        id: cm.id,
                        userId: cm.author.id,
                        userName: cm.author.name || 'this person',
                      })
                    }
                    accessibilityRole="button"
                    hitSlop={10}
                  >
                    <T v="caption" color="inkMuted">
                      Report
                    </T>
                  </Pressable>
                ) : null}
              </View>
            </View>
          </View>
        ))}
      </View>
      {sheet}
      <SafetySheet target={safety} onClose={() => setSafety(null)} onBlocked={load} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  footer: { gap: space[1] },
  editing: { flexDirection: 'row', alignItems: 'center', gap: space[2], paddingHorizontal: space[1] },
  composer: { flexDirection: 'row', alignItems: 'flex-start', gap: space[2] },
  flex: { flex: 1 },
  pad: { paddingHorizontal: space[4], paddingVertical: space[2] },
  comments: { padding: space[4], gap: space[4] },
  comment: { flexDirection: 'row', gap: space[3] },
  commentText: { fontSize: 14, lineHeight: 20 },
  meta: { flexDirection: 'row', gap: space[4], marginTop: 2 },
});
