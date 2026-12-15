import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { Field, Notice } from '@/components/Field';
import { PostCard } from '@/components/PostCard';
import { SafetySheet, type SafetyTarget } from '@/components/SafetySheet';
import { Header, Screen, Section } from '@/components/Screen';
import { T } from '@/components/Text';
import { addComment, deletePost, getComments, getPost, setReaction, startConversation } from '@/lib/api';
import { activityLabel, REACTIONS, type ReactionType } from '@/lib/activities';
import { useMe } from '@/lib/auth';
import { confirm } from '@/lib/confirm';
import { errorText, timeAgo } from '@/lib/format';
import { ApiError } from '@/lib/http';
import type { Comment, FeedPost } from '@shared/api';
import { space, useTheme } from '@/theme';

export default function PostDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMe();
  const router = useRouter();
  const { c } = useTheme();
  const [post, setPost] = useState<FeedPost | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [draft, setDraft] = useState('');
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
      load();
    }, [load]),
  );

  const react = async (type: ReactionType) => {
    if (!post) return;
    const on = !post.myReactions.includes(type);
    setPost({
      ...post,
      reactions: { ...post.reactions, [type]: post.reactions[type] + (on ? 1 : -1) },
      myReactions: on ? [...post.myReactions, type] : post.myReactions.filter((r) => r !== type),
    });
    try {
      await setReaction(post.id, type, on);
    } catch {
      load();
    }
  };

  const remove = async () => {
    if (!post) return;
    const yes = await confirm({
      title: 'Delete this post?',
      message: 'The photo and its comments are removed. Your quest progress stays.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!yes) return;
    try {
      await deletePost(post.id);
      router.back();
    } catch (e) {
      setError(errorText(e));
    }
  };

  const send = async () => {
    if (!draft.trim()) return;
    setBusy(true);
    try {
      await addComment(id, draft);
      setDraft('');
      await load();
    } catch (e) {
      setError(errorText(e));
    }
    setBusy(false);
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
      <Screen>
        <Header title="" back />
        <EmptyState icon="image" title="This post is not available." />
      </Screen>
    );
  }

  return (
    <Screen
      edges={['top', 'bottom']}
      footer={
        <View style={styles.composer}>
          <View style={styles.flex}>
            <Field
              placeholder="Add a comment"
              value={draft}
              onChangeText={setDraft}
              maxLength={500}
              onSubmitEditing={send}
              returnKeyType="send"
            />
          </View>
          <Button size="sm" onPress={send} loading={busy} disabled={!draft.trim()}>
            Send
          </Button>
        </View>
      }
    >
      <Header title="Post" back />
      {post ? (
        <>
          <PostCard
            author={post.author.name || 'Reviva member'}
            avatarUri={post.author.avatarUrl}
            quest={`${post.questTitle ?? activityLabel(post.activity)} · ${timeAgo(post.createdAt)}`}
            mediaUrl={post.mediaUrl}
            mediaAlt={`Proof photo from ${post.author.name}`}
            caption={post.caption}
            feeling={post.feelingTag}
            reactions={REACTIONS.map((r) => ({
              label: r.label,
              count: post.reactions[r.type],
              active: post.myReactions.includes(r.type),
              onPress: () => react(r.type),
            }))}
            onAuthorPress={() => router.push(`/user/${post.author.id}`)}
            onMore={
              post.author.id !== me
                ? () => setSafety({ type: 'post', id: post.id, userId: post.author.id, userName: post.author.name })
                : undefined
            }
          />
          {post.author.id !== me ? (
            <Button block variant="dark" icon="message-circle" onPress={chat}>
              {"I'm into this too"}
            </Button>
          ) : (
            <Button block variant="danger" icon="trash" onPress={remove}>
              Delete post
            </Button>
          )}
        </>
      ) : null}
      {error ? <Notice tone="danger">{error}</Notice> : null}
      <Section title={comments.length ? `${comments.length} comments` : 'Comments'}>
        {comments.length === 0 ? (
          <T v="body-sm" color="inkMuted">
            No comments yet.
          </T>
        ) : null}
        {comments.map((cm) => (
          <View key={cm.id} style={[styles.comment, { borderBottomColor: c.line }]}>
            <Pressable onPress={() => router.push(`/user/${cm.author.id}`)} accessibilityRole="button">
              <T v="label">{cm.author.name || 'Reviva member'}</T>
            </Pressable>
            <T v="body">{cm.body}</T>
            <View style={styles.meta}>
              <T v="caption" color="inkMuted">
                {timeAgo(cm.createdAt)}
              </T>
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
                  hitSlop={8}
                >
                  <T v="caption" color="inkMuted">
                    Report
                  </T>
                </Pressable>
              ) : null}
            </View>
          </View>
        ))}
      </Section>
      <SafetySheet target={safety} onClose={() => setSafety(null)} onBlocked={() => router.back()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  composer: { flexDirection: 'row', alignItems: 'flex-start', gap: space[2] },
  flex: { flex: 1 },
  comment: { gap: space[1], paddingBottom: space[3], borderBottomWidth: 1 },
  meta: { flexDirection: 'row', gap: space[4] },
});
