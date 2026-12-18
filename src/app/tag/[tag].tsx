import type { FeedPost } from '@shared/api';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EmptyState } from '@/components/EmptyState';
import { Notice } from '@/components/Field';
import { Loading } from '@/components/Loader';
import { PostCard } from '@/components/PostCard';
import { Header, IconButton } from '@/components/Screen';
import { usePostActions } from '@/components/usePostActions';
import { getFeed } from '@/lib/api';
import { errorText } from '@/lib/format';
import { shareTag } from '@/lib/share';
import { space, useTheme } from '@/theme';

/** Posts with a hashtag, newest first. Opened from a #tag in a caption or from search. */
export default function Tag() {
  const { tag: raw } = useLocalSearchParams<{ tag: string }>();
  const tag = decodeURIComponent(raw ?? '')
    .replace(/^#/, '')
    .toLowerCase();
  const { c } = useTheme();
  const [data, setData] = useState<{ tag: string; posts: FeedPost[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [end, setEnd] = useState(false);
  const loadingMore = useRef(false);

  const posts = data?.tag === tag ? data.posts : null;
  const setPosts = useCallback(
    (change: (cur: FeedPost[] | null) => FeedPost[] | null) =>
      setData((d) => (d && d.tag === tag ? { tag, posts: change(d.posts) ?? [] } : d)),
    [tag],
  );

  useEffect(() => {
    let live = true;
    getFeed({ tag })
      .then((rows) => {
        if (!live) return;
        setData({ tag, posts: rows });
        setEnd(rows.length < 20);
        setError(null);
      })
      .catch((e) => live && setError(errorText(e)));
    return () => {
      live = false;
    };
  }, [tag]);

  const more = async () => {
    if (!posts?.length || end || loadingMore.current) return;
    loadingMore.current = true;
    try {
      const rows = await getFeed({ tag, before: posts[posts.length - 1]!.createdAt });
      setPosts((cur) => [...(cur ?? []), ...rows.filter((r) => !cur?.some((p) => p.id === r.id))]);
      setEnd(rows.length < 20);
    } finally {
      loadingMore.current = false;
    }
  };

  const update = useCallback(
    (id: string, change: (p: FeedPost) => FeedPost) => {
      setPosts((ps) => ps?.map((p) => (p.id === id ? change(p) : p)) ?? null);
    },
    [setPosts],
  );
  const { actionsFor, sheet } = usePostActions({
    update,
    onRemoved: (id) => setPosts((ps) => ps?.filter((p) => p.id !== id) ?? null),
  });

  return (
    <SafeAreaView edges={['top']} style={[styles.fill, { backgroundColor: c.surface }]}>
      <View style={styles.column}>
        <Header
          title={`#${tag}`}
          back
          right={<IconButton icon="share" label="Share this tag" onPress={() => shareTag(tag)} />}
        />
      </View>
      {error ? (
        <View style={styles.pad}>
          <Notice tone="danger">{error}</Notice>
        </View>
      ) : null}
      <FlatList
        data={posts ?? []}
        keyExtractor={(p) => p.id}
        onEndReached={more}
        onEndReachedThreshold={0.5}
        ListEmptyComponent={
          posts ? (
            <EmptyState
              icon="hash"
              title="No posts with this tag yet."
              body="Be the first: add it to a caption or in the tags field when you post."
            />
          ) : (
            <Loading />
          )
        }
        renderItem={({ item }) => (
          <View style={styles.column}>
            <PostCard post={item} {...actionsFor(item)} />
          </View>
        )}
      />
      {sheet}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  column: { width: '100%', maxWidth: 480, alignSelf: 'center' },
  pad: { padding: space[4] },
});
