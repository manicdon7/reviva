import type { FeedPost, SearchResult } from '@shared/api';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityFilter } from '@/components/ActivityFilter';
import { Avatar } from '@/components/Avatar';
import { Chip } from '@/components/Chip';
import { EmptyState } from '@/components/EmptyState';
import { Notice, SearchField } from '@/components/Field';
import { PlayBadge } from '@/components/PostVideo';
import { Header, Section } from '@/components/Screen';
import { T } from '@/components/Text';
import { Loading } from '@/components/Loader';
import { getFeed, search } from '@/lib/api';
import { activityIcon, activityLabel } from '@/lib/activities';
import { errorText } from '@/lib/format';
import { mediaSource } from '@/lib/http';
import { getCoords } from '@/lib/location';
import { space, useTheme } from '@/theme';

/** Discover: search people and activities, or browse proof photos by activity or near you. */
export default function Explore() {
  const { c } = useTheme();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult | null>(null);
  const [activity, setActivity] = useState<string | null>(null);
  const [nearby, setNearby] = useState(false);
  const [posts, setPosts] = useState<FeedPost[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      if (nearby) await getCoords().catch(() => null);
      setPosts(await getFeed({ activity, nearby }));
      setError(null);
    } catch (e) {
      setError(errorText(e));
    }
  }, [activity, nearby]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  // Search as you type, a moment after the last key.
  useEffect(() => {
    const q = query.trim();
    if (!q) return;
    const timer = setTimeout(() => {
      search(q)
        .then(setResults)
        .catch((e) => setError(errorText(e)));
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  const searching = query.trim().length > 0;

  return (
    <SafeAreaView edges={['top']} style={[styles.fill, { backgroundColor: c.surface }]}>
      <View style={styles.column}>
        <Header title="Explore" />
        <View style={styles.pad}>
          <SearchField value={query} onChangeText={setQuery} placeholder="Search people by @username" />
        </View>
        {!searching ? (
          <ActivityFilter
            value={activity}
            onChange={setActivity}
            extra={
              <Chip icon="map-pin" selected={nearby} onPress={() => setNearby(!nearby)}>
                Nearby
              </Chip>
            }
          />
        ) : null}
        {error ? (
          <View style={styles.pad}>
            <Notice tone="danger">{error}</Notice>
          </View>
        ) : null}
      </View>

      {searching ? (
        <FlatList
          key="results"
          data={results?.people ?? []}
          keyExtractor={(p) => p.id}
          contentContainerStyle={styles.results}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={
            results?.activities.length ? (
              <View style={styles.column}>
                <Section title="Activities" inset>
                  <View style={styles.chips}>
                    {results.activities.map((a) => (
                      <Chip
                        key={a}
                        icon={activityIcon(a)}
                        onPress={() => {
                          setActivity(a);
                          setNearby(false);
                          setQuery('');
                        }}
                      >
                        {activityLabel(a)}
                      </Chip>
                    ))}
                  </View>
                </Section>
                {results.people.length ? (
                  <View style={styles.peopleTitle}>
                    <Section title="People" inset>
                      <View />
                    </Section>
                  </View>
                ) : null}
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            results && !results.activities.length ? (
              <EmptyState icon="search" title="No one found." body="Check the username, or try part of it." />
            ) : undefined
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => router.push(`/user/${item.id}`)}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.person,
                styles.column,
                { backgroundColor: pressed ? c.surfaceSunk : c.surface },
              ]}
            >
              <Avatar name={item.name} uri={item.avatarUrl} size={44} />
              <View style={styles.flex}>
                <T v="name">{item.username ? `@${item.username}` : item.name || 'Reviva member'}</T>
                <T v="body-sm" color="inkMuted">
                  {[item.username ? item.name : null, item.city].filter(Boolean).join(' · ')}
                </T>
              </View>
            </Pressable>
          )}
        />
      ) : (
        <FlatList
          key="grid"
          data={posts ?? []}
          keyExtractor={(p) => p.id}
          numColumns={3}
          style={styles.gridList}
          contentContainerStyle={styles.grid}
          columnWrapperStyle={styles.gridRow}
          ListEmptyComponent={
            posts ? (
              <EmptyState
                icon={nearby ? 'map-pin' : 'compass'}
                title={nearby ? 'No posts near you yet.' : 'No posts here yet.'}
                body={
                  nearby
                    ? 'Turn on location, or be the first: finish a quest and post proof.'
                    : 'Finish a quest and post proof to start it off.'
                }
              />
            ) : (
              <Loading />
            )
          }
          renderItem={({ item }) => (
            <Pressable
              style={styles.cell}
              onPress={() => router.push(`/post/${item.id}`)}
              accessibilityRole="imagebutton"
              accessibilityLabel={`${item.author.name}: ${item.questTitle ?? activityLabel(item.activity)}`}
            >
              <Image
                source={mediaSource(item.thumbUrl ?? item.mediaUrl)}
                style={[styles.thumb, { backgroundColor: c.surfaceSunk }]}
                contentFit="cover"
              />
              {item.mediaKind === 'video' ? (
                <View style={styles.playCorner}>
                  <PlayBadge size={22} />
                </View>
              ) : null}
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  playCorner: { position: 'absolute', top: 6, right: 6 },
  fill: { flex: 1 },
  flex: { flex: 1 },
  column: { width: '100%', maxWidth: 480, alignSelf: 'center' },
  pad: { paddingHorizontal: space[4], paddingBottom: space[3] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2], paddingHorizontal: space[4] },
  results: { paddingBottom: space[5], gap: space[1] },
  peopleTitle: { marginTop: space[5], marginBottom: space[2] },
  person: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    paddingHorizontal: space[4],
    paddingVertical: space[2],
  },
  gridList: { marginTop: space[3] },
  grid: { gap: 2, width: '100%', maxWidth: 480, alignSelf: 'center' },
  gridRow: { gap: 2 },
  cell: { flex: 1 / 3 },
  thumb: { width: '100%', aspectRatio: 1 },
});
