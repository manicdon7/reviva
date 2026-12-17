import type { ActivityItem } from '@shared/api';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Avatar } from '@/components/Avatar';
import { EmptyState } from '@/components/EmptyState';
import { Notice } from '@/components/Field';
import { Header, Screen } from '@/components/Screen';
import { T } from '@/components/Text';
import { getActivityInbox } from '@/lib/api';
import { errorText, timeShort } from '@/lib/format';
import { mediaSource } from '@/lib/http';
import { radius, space, useTheme } from '@/theme';

/** Respect and comments on your posts, newest first. */
export default function Activity() {
  const { c } = useTheme();
  const router = useRouter();
  const [items, setItems] = useState<ActivityItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      getActivityInbox()
        .then(setItems)
        .catch((e) => setError(errorText(e)));
    }, []),
  );

  return (
    <Screen padded={false} header={<Header title="Activity" back />}>
      {error ? (
        <View style={styles.pad}>
          <Notice tone="danger">{error}</Notice>
        </View>
      ) : null}
      {items && items.length === 0 ? (
        <EmptyState
          icon="respect"
          title="Nothing yet."
          body="When people give your posts Respect or comment, it shows up here."
        />
      ) : null}
      {(items ?? []).map((it) => (
        <View key={it.id} style={styles.row}>
          <Pressable
            onPress={() => router.push(`/user/${it.actor.id}`)}
            accessibilityRole="button"
            accessibilityLabel={`${it.actor.name}, open profile`}
          >
            <Avatar name={it.actor.name} uri={it.actor.avatarUrl} size={44} />
          </Pressable>
          <Pressable
            onPress={() => router.push(`/post/${it.postId}`)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.item, { backgroundColor: pressed ? c.surfaceSunk : c.surface }]}
          >
            <T v="body-sm" style={styles.flex} numberOfLines={3}>
              <T v="name">{it.actor.name || 'Someone'}</T>
              {it.kind === 'respect' ? ' gave your post Respect. ' : ` commented: ${it.body ?? ''} `}
              <T v="body-sm" color="inkMuted">
                {timeShort(it.createdAt)}
              </T>
            </T>
            <Image
              source={mediaSource(it.mediaUrl)}
              style={[styles.thumb, { backgroundColor: c.surfaceSunk }]}
              contentFit="cover"
            />
          </Pressable>
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  pad: { padding: space[4] },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    paddingHorizontal: space[4],
    paddingVertical: space[2],
  },
  flex: { flex: 1 },
  item: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space[3], borderRadius: radius.sm },
  thumb: { width: 44, height: 44, borderRadius: radius.sm },
});
