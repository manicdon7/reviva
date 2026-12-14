import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { FlatList, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { EmptyState } from '@/components/EmptyState';
import { Notice } from '@/components/Field';
import { PostCard } from '@/components/PostCard';
import { SafetySheet, type SafetyTarget } from '@/components/SafetySheet';
import { Header, IconButton } from '@/components/Screen';
import { getFeed, setReaction } from '@/lib/api';
import { ACTIVITIES, ACTIVITY_LABEL, REACTIONS, type Activity, type ReactionType } from '@/lib/activities';
import { useMe } from '@/lib/auth';
import { errorText, timeAgo } from '@/lib/format';
import { getCoords } from '@/lib/location';
import type { FeedPost } from '@shared/api';
import { space, useTheme } from '@/theme';

export default function Feed() {
  const { c } = useTheme();
  const me = useMe();
  const router = useRouter();
  const [tab, setTab] = useState<'for-you' | 'nearby'>('for-you');
  const [activity, setActivity] = useState<Activity | null>(null);
  const [posts, setPosts] = useState<FeedPost[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [safety, setSafety] = useState<SafetyTarget | null>(null);
  const [end, setEnd] = useState(false);
  const loadingMore = useRef(false);

  const load = useCallback(async () => {
    try {
      if (tab === 'nearby') await getCoords().catch(() => null);
      const rows = await getFeed({ activity, nearby: tab === 'nearby' });
      setPosts(rows);
      setEnd(rows.length < 20);
      setError(null);
    } catch (e) {
      setError(errorText(e));
    }
  }, [tab, activity]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const more = async () => {
    if (!posts?.length || end || loadingMore.current) return;
    loadingMore.current = true;
    try {
      const rows = await getFeed({ activity, nearby: tab === 'nearby', before: posts[posts.length - 1].createdAt });
      setPosts([...posts, ...rows]);
      setEnd(rows.length < 20);
    } finally {
      loadingMore.current = false;
    }
  };

  const react = async (post: FeedPost, type: ReactionType) => {
    const on = !post.myReactions.includes(type);
    const patch = (p: FeedPost): FeedPost =>
      p.id !== post.id
        ? p
        : {
            ...p,
            reactions: { ...p.reactions, [type]: p.reactions[type] + (on ? 1 : -1) },
            myReactions: on ? [...p.myReactions, type] : p.myReactions.filter((r) => r !== type),
          };
    setPosts((ps) => ps?.map(patch) ?? null);
    try {
      await setReaction(post.id, type, on);
    } catch {
      load();
    }
  };

  const header = (
    <View style={styles.headerBlock}>
      <Header
        title="Feed"
        right={<IconButton icon="message-circle" label="Messages" onPress={() => router.push('/chats')} />}
      />
      <View style={styles.row}>
        <Chip selected={tab === 'for-you'} onPress={() => setTab('for-you')}>
          For you
        </Chip>
        <Chip selected={tab === 'nearby'} icon="map-pin" onPress={() => setTab('nearby')}>
          Nearby
        </Chip>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        <Chip selected={!activity} onPress={() => setActivity(null)}>
          All
        </Chip>
        {ACTIVITIES.map((a) => (
          <Chip key={a} selected={activity === a} onPress={() => setActivity(activity === a ? null : a)}>
            {ACTIVITY_LABEL[a]}
          </Chip>
        ))}
      </ScrollView>
      {error ? <Notice tone="danger">{error}</Notice> : null}
    </View>
  );

  return (
    <SafeAreaView edges={['top']} style={[styles.fill, { backgroundColor: c.surface }]}>
      <FlatList
        data={posts ?? []}
        keyExtractor={(p) => p.id}
        ListHeaderComponent={header}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={{ height: space[4] }} />}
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
          />
        }
        ListEmptyComponent={
          posts ? (
            tab === 'nearby' ? (
              <EmptyState
                icon="map-pin"
                title="No posts near you yet."
                body="Turn on location, or be the first: finish a quest and post proof."
                action={
                  <Button variant="outline" onPress={() => router.push('/meetups')}>
                    See meetups
                  </Button>
                }
              />
            ) : (
              <EmptyState
                icon="compass"
                title="No posts yet."
                body="Finish a quest and post proof to start the feed."
              />
            )
          ) : undefined
        }
        renderItem={({ item: p }) => (
          <View style={styles.item}>
            <PostCard
              author={p.author.name || 'Reviva member'}
              avatarUri={p.author.avatarUrl}
              quest={[
                p.questTitle ?? ACTIVITY_LABEL[p.activity],
                p.distanceKm != null ? `${p.distanceKm} km away` : null,
                timeAgo(p.createdAt),
              ]
                .filter(Boolean)
                .join(' · ')}
              mediaUrl={p.mediaUrl}
              mediaAlt={`Proof photo from ${p.author.name}: ${p.questTitle ?? ACTIVITY_LABEL[p.activity]}`}
              caption={p.caption}
              feeling={p.feelingTag}
              reactions={REACTIONS.map((r) => ({
                label: r.label,
                count: p.reactions[r.type],
                active: p.myReactions.includes(r.type),
                onPress: () => react(p, r.type),
              }))}
              footer={p.commentCount ? `${p.commentCount} comments` : 'Comment'}
              onAuthorPress={() => router.push(`/user/${p.author.id}`)}
              onPress={() => router.push(`/post/${p.id}`)}
              onMore={
                p.author.id !== me
                  ? () => setSafety({ type: 'post', id: p.id, userId: p.author.id, userName: p.author.name })
                  : undefined
              }
            />
          </View>
        )}
      />
      <SafetySheet target={safety} onClose={() => setSafety(null)} onBlocked={load} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  list: { paddingHorizontal: space[4], paddingBottom: space[5], alignItems: 'stretch' },
  headerBlock: { gap: space[3], marginBottom: space[4], maxWidth: 480, width: '100%', alignSelf: 'center' },
  item: { maxWidth: 480, width: '100%', alignSelf: 'center' },
  row: { flexDirection: 'row', gap: space[2], flexWrap: 'nowrap' },
});
