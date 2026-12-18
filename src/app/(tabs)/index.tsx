import type { FeedPost, UserQuest } from '@shared/api';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { EmptyState } from '@/components/EmptyState';
import { Notice } from '@/components/Field';
import { MessagesButton } from '@/components/MessagesButton';
import { FadeIn } from '@/components/motion';
import { PassportPage } from '@/components/PassportPage';
import { PostCard } from '@/components/PostCard';
import { Header, IconButton } from '@/components/Screen';
import { StoriesRow, type Story } from '@/components/StoriesRow';
import { usePostActions } from '@/components/usePostActions';
import { Loading } from '@/components/Loader';
import { getFeed, getThisWeek } from '@/lib/api';
import { useUnread } from '@/lib/unread';
import { useAuth } from '@/lib/auth';
import { errorText } from '@/lib/format';
import { space, useTheme } from '@/theme';

const DAY_MS = 24 * 60 * 60 * 1000;

export default function Home() {
  const { c } = useTheme();
  const { me } = useAuth();
  const { notifications } = useUnread();
  const router = useRouter();
  const [posts, setPosts] = useState<FeedPost[] | null>(null);
  const [week, setWeek] = useState<UserQuest[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [end, setEnd] = useState(false);
  const [scope, setScope] = useState<'all' | 'following'>('all');
  const loadingMore = useRef(false);

  const [loadedAt, setLoadedAt] = useState(0);

  // One request at a time, so loading on mount and on focus never doubles up.
  const inflight = useRef<Promise<void> | null>(null);
  const load = useCallback(() => {
    inflight.current ??= (async () => {
      try {
        // This week's quests feed the passport page; a failure there never blocks the feed.
        const [rows, quests] = await Promise.all([getFeed({ scope }), getThisWeek().catch(() => null)]);
        setPosts(rows);
        if (quests) setWeek(quests);
        setEnd(rows.length < 20);
        setLoadedAt(Date.now());
        setError(null);
      } catch (e) {
        setError(errorText(e));
      } finally {
        inflight.current = null;
      }
    })();
    return inflight.current;
  }, [scope]);

  // Load on mount as well as on focus: right after sign-in the tab can mount before it is focused.
  useEffect(() => {
    void load();
  }, [load]);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const more = async () => {
    if (!posts?.length || end || loadingMore.current) return;
    loadingMore.current = true;
    try {
      const rows = await getFeed({ scope, before: posts[posts.length - 1]!.createdAt });
      setPosts((cur) => [...(cur ?? []), ...rows.filter((r) => !cur?.some((p) => p.id === r.id))]);
      setEnd(rows.length < 20);
    } finally {
      loadingMore.current = false;
    }
  };

  const update = useCallback((id: string, change: (p: FeedPost) => FeedPost) => {
    setPosts((ps) => ps?.map((p) => (p.id === id ? change(p) : p)) ?? null);
  }, []);
  const { actionsFor, sheet } = usePostActions({
    update,
    onRemoved: (id) => setPosts((ps) => ps?.filter((p) => p.id !== id) ?? null),
    onBlocked: load,
  });

  // Stories: other people with recent posts, newest first. Green ring = finished a quest in the last day.
  const stories = useMemo<Story[]>(() => {
    const seen = new Set<string>();
    const out: Story[] = [];
    for (const p of posts ?? []) {
      if (p.author.id === me?.id || seen.has(p.author.id)) continue;
      seen.add(p.author.id);
      out.push({
        id: p.author.id,
        name: p.author.name || 'Member',
        avatarUrl: p.author.avatarUrl,
        fresh: p.questCompleted && loadedAt - new Date(p.createdAt).getTime() < DAY_MS,
        onPress: () => router.push(`/post/${p.id}`),
      });
    }
    return out.slice(0, 15);
  }, [posts, me, router, loadedAt]);

  return (
    <SafeAreaView edges={['top']} style={[styles.fill, { backgroundColor: c.surface }]}>
      <View style={styles.column}>
        <Header
          title="Today"
          brand
          right={
            <>
              <IconButton
                icon={notifications > 0 ? 'bell-filled' : 'bell'}
                label={notifications > 0 ? `Notifications, ${notifications} unread` : 'Notifications'}
                badge={notifications > 0}
                onPress={() => router.push('/activity')}
              />
              <MessagesButton />
            </>
          }
        />
      </View>
      <FlatList
        data={posts ?? []}
        keyExtractor={(p) => p.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.column}>
            <PassportPage quests={week} />
            <View style={styles.scope}>
              <Chip selected={scope === 'all'} onPress={() => setScope('all')}>
                For you
              </Chip>
              <Chip icon="users" selected={scope === 'following'} onPress={() => setScope('following')}>
                Following
              </Chip>
            </View>
            <StoriesRow
              me={{ name: me?.name ?? '', avatarUrl: me?.avatarUrl ?? null }}
              onMine={() => router.push('/today')}
              stories={stories}
            />
            {error ? (
              <View style={styles.pad}>
                <Notice tone="danger">{error}</Notice>
              </View>
            ) : null}
          </View>
        }
        onEndReached={more}
        onEndReachedThreshold={0.5}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
            tintColor={c.inkMuted}
            colors={[c.brand]}
            progressBackgroundColor={c.surfaceRaised}
          />
        }
        ListEmptyComponent={
          posts ? (
            scope === 'following' ? (
              <EmptyState
                icon="users"
                title="Follow people to fill this."
                body="Posts from people you follow show up here, newest first."
                action={<Button onPress={() => router.push('/explore')}>Find people</Button>}
              />
            ) : (
              <EmptyState
                icon="camera"
                scene="camera"
                title="Your circle is quiet."
                body="Finish a quest and post proof to get the feed going."
                action={<Button onPress={() => router.push('/today')}>{"See this week's quests"}</Button>}
              />
            )
          ) : (
            <Loading />
          )
        }
        renderItem={({ item, index }) => (
          <FadeIn index={index} style={styles.column}>
            <PostCard post={item} {...actionsFor(item)} />
          </FadeIn>
        )}
      />
      {sheet}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scope: { flexDirection: 'row', gap: space[2], paddingHorizontal: space[4], paddingTop: space[2] },
  fill: { flex: 1 },
  list: { paddingBottom: space[6] },
  column: { width: '100%', maxWidth: 480, alignSelf: 'center' },
  pad: { padding: space[4] },
});
