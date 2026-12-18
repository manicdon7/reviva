import type { Comment, FeedPost } from '@shared/api';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ActionSheet, type SheetAction } from '@/components/ActionSheet';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { CommentRow } from '@/components/CommentRow';
import { EmptyState } from '@/components/EmptyState';
import { Field, Notice } from '@/components/Field';
import { PostCard } from '@/components/PostCard';
import { SafetySheet, type SafetyTarget } from '@/components/SafetySheet';
import { Divider, Header, IconButton, Screen } from '@/components/Screen';
import { T } from '@/components/Text';
import { usePostActions } from '@/components/usePostActions';
import {
  addComment,
  deleteComment,
  editComment,
  getComments,
  getPost,
  setCommentLike,
  startConversation,
} from '@/lib/api';
import { confirm } from '@/lib/confirm';
import { tap, warn } from '@/lib/haptics';
import { useMe } from '@/lib/auth';
import { errorText } from '@/lib/format';
import { sharePost } from '@/lib/share';
import { ApiError } from '@/lib/http';
import { space } from '@/theme';

type Sort = 'top' | 'new';

export default function PostDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMe();
  const router = useRouter();
  const [post, setPost] = useState<FeedPost | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [replies, setReplies] = useState<Record<string, Comment[]>>({});
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [sort, setSort] = useState<Sort>('top');
  const [draft, setDraft] = useState('');
  const [editing, setEditing] = useState<Comment | null>(null);
  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const [menu, setMenu] = useState<{ comment: Comment; actions: SheetAction[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [safety, setSafety] = useState<SafetyTarget | null>(null);
  const [missing, setMissing] = useState(false);

  const loadReplies = useCallback(
    async (parentId: string) => {
      try {
        const rows = await getComments(id, { parent: parentId });
        setReplies((r) => ({ ...r, [parentId]: rows }));
      } catch (e) {
        setError(errorText(e));
      }
    },
    [id],
  );

  const load = useCallback(async () => {
    try {
      const [p, cs] = await Promise.all([getPost(id), getComments(id, { sort })]);
      setPost(p);
      setComments(cs);
      setError(null);
      // Keep any open reply threads fresh.
      for (const parent of cs.filter((c) => open[c.id])) void loadReplies(parent.id);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) setMissing(true);
      else setError(errorText(e));
    }
    // `open` is read, not watched: opening a thread loads it directly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, sort, loadReplies]);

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

  const clearComposer = () => {
    setDraft('');
    setEditing(null);
    setReplyTo(null);
  };

  const send = async () => {
    const body = draft.trim();
    if (!body) return;
    setBusy(true);
    try {
      if (editing) {
        const saved = await editComment(editing.id, body);
        const swap = (list: Comment[]) => list.map((c) => (c.id === saved.id ? saved : c));
        setComments(swap);
        setReplies((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, swap(v)])));
      } else {
        const parent = replyTo ? (replyTo.parentId ?? replyTo.id) : null;
        const created = await addComment(
          id,
          replyTo && replyTo.parentId ? `@${replyTo.author.username ?? ''} ${body}`.trim() : body,
          parent,
        );
        if (parent) {
          setOpen((o) => ({ ...o, [parent]: true }));
          await loadReplies(parent);
          setComments((cs) => cs.map((c) => (c.id === parent ? { ...c, replyCount: c.replyCount + 1 } : c)));
        } else {
          setComments((cs) => [created, ...cs]);
        }
        setPost((p) => (p ? { ...p, commentCount: p.commentCount + 1 } : p));
      }
      tap();
      clearComposer();
      setError(null);
    } catch (e) {
      setError(errorText(e));
    }
    setBusy(false);
  };

  const like = async (c: Comment) => {
    const on = !c.liked;
    const flip = (x: Comment) => (x.id === c.id ? { ...x, liked: on, likes: Math.max(0, x.likes + (on ? 1 : -1)) } : x);
    setComments((cs) => cs.map(flip));
    setReplies((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.map(flip)])));
    tap();
    try {
      await setCommentLike(c.id, on);
    } catch (e) {
      const back = (x: Comment) =>
        x.id === c.id ? { ...x, liked: !on, likes: Math.max(0, x.likes + (on ? -1 : 1)) } : x;
      setComments((cs) => cs.map(back));
      setReplies((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.map(back)])));
      setError(errorText(e));
    }
  };

  const removeComment = async (c: Comment) => {
    if (
      !(await confirm({
        title: 'Delete this comment?',
        message: c.replyCount ? 'Its replies go too.' : undefined,
        confirmLabel: 'Delete',
        destructive: true,
      }))
    )
      return;
    try {
      await deleteComment(c.id);
      warn();
      if (editing?.id === c.id) clearComposer();
      await load();
    } catch (e) {
      setError(errorText(e));
    }
  };

  const openMenu = (c: Comment) => {
    const mineComment = c.author.id === me;
    const actions: SheetAction[] = [];
    if (mineComment)
      actions.push({
        label: 'Edit',
        icon: 'edit',
        onPress: () => {
          setReplyTo(null);
          setEditing(c);
          setDraft(c.body);
        },
      });
    if (mineComment || post?.author.id === me)
      actions.push({ label: 'Delete', icon: 'trash', destructive: true, onPress: () => void removeComment(c) });
    if (!mineComment)
      actions.push({
        label: 'Report',
        icon: 'flag',
        onPress: () =>
          setSafety({ type: 'comment', id: c.id, userId: c.author.id, userName: c.author.name || 'this person' }),
      });
    setMenu({ comment: c, actions });
  };

  const startReply = (c: Comment) => {
    setEditing(null);
    setReplyTo(c);
    setDraft('');
  };

  const toggleReplies = (c: Comment) => {
    const next = !open[c.id];
    setOpen((o) => ({ ...o, [c.id]: next }));
    if (next) void loadReplies(c.id);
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

  const hint = editing
    ? 'Editing your comment'
    : replyTo
      ? `Replying to @${replyTo.author.username ?? replyTo.author.name}`
      : null;

  return (
    <Screen
      padded={false}
      edges={['top', 'bottom']}
      header={
        <Header
          title="Post"
          back
          right={post ? <IconButton icon="share" label="Share post" onPress={() => sharePost(post)} /> : null}
        />
      }
      footer={
        <View style={styles.footer}>
          {hint ? (
            <View style={styles.editing}>
              <T v="caption" color="inkMuted" style={styles.flex}>
                {hint}
              </T>
              <Pressable onPress={clearComposer} accessibilityRole="button" hitSlop={10}>
                <T v="caption" color="accentText">
                  Cancel
                </T>
              </Pressable>
            </View>
          ) : null}
          <View style={styles.composer}>
            <View style={styles.flex}>
              <Field
                placeholder={
                  editing ? 'Edit your comment' : replyTo ? 'Write a reply' : 'Add a comment. Use @ to mention someone'
                }
                value={draft}
                onChangeText={setDraft}
                maxLength={500}
                onSubmitEditing={send}
                returnKeyType="send"
                accessibilityLabel="Add a comment"
              />
            </View>
            <Button size="sm" onPress={send} loading={busy} disabled={!draft.trim()}>
              {editing ? 'Update' : replyTo ? 'Reply' : 'Post'}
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
        <View style={styles.commentsHead}>
          <T v="title" accessibilityRole="header" aria-level={2} style={styles.flex}>
            {post && post.commentCount
              ? `${post.commentCount} ${post.commentCount === 1 ? 'comment' : 'comments'}`
              : 'Comments'}
          </T>
          {comments.length > 1 ? (
            <View style={styles.sorts}>
              <Chip selected={sort === 'top'} onPress={() => setSort('top')}>
                Top
              </Chip>
              <Chip selected={sort === 'new'} onPress={() => setSort('new')}>
                Newest
              </Chip>
            </View>
          ) : null}
        </View>
        {comments.length === 0 ? (
          <T v="body-sm" color="inkMuted">
            No comments yet. Say something kind.
          </T>
        ) : null}
        {comments.map((cm) => (
          <View key={cm.id}>
            <CommentRow
              comment={cm}
              onReply={() => startReply(cm)}
              onLike={() => void like(cm)}
              onMore={() => openMenu(cm)}
            />
            {cm.replyCount > 0 ? (
              <Pressable
                onPress={() => toggleReplies(cm)}
                accessibilityRole="button"
                style={styles.viewReplies}
                hitSlop={6}
              >
                <T v="caption" color="accentText" style={styles.bold}>
                  {open[cm.id] ? 'Hide replies' : `View ${cm.replyCount} ${cm.replyCount === 1 ? 'reply' : 'replies'}`}
                </T>
              </Pressable>
            ) : null}
            {open[cm.id] ? (
              <View style={styles.replies}>
                {(replies[cm.id] ?? []).map((r) => (
                  <CommentRow
                    key={r.id}
                    reply
                    comment={r}
                    onReply={() => startReply(r)}
                    onLike={() => void like(r)}
                    onMore={() => openMenu(r)}
                  />
                ))}
              </View>
            ) : null}
          </View>
        ))}
      </View>
      {sheet}
      <ActionSheet title="Comment" actions={menu?.actions ?? null} onClose={() => setMenu(null)} />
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
  comments: { padding: space[4], gap: space[2] },
  commentsHead: { flexDirection: 'row', alignItems: 'center', gap: space[2], marginBottom: space[2] },
  sorts: { flexDirection: 'row', gap: space[2] },
  viewReplies: { marginLeft: 36 + space[3], paddingVertical: space[1] },
  replies: { marginLeft: 36 + space[3] },
  bold: { fontWeight: '600' },
});
