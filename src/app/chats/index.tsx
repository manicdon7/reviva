import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Avatar } from '@/components/Avatar';
import { EmptyState } from '@/components/EmptyState';
import { Notice } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { Header, IconButton, Screen } from '@/components/Screen';
import { T } from '@/components/Text';
import { myConversations } from '@/lib/api';
import { errorText, timeAgo } from '@/lib/format';
import { useUnread } from '@/lib/unread';
import type { Conversation } from '@shared/api';
import { radius, space, useTheme } from '@/theme';

export default function Chats() {
  const router = useRouter();
  const { refresh: refreshUnread } = useUnread();
  const { c } = useTheme();
  const [items, setItems] = useState<Conversation[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      myConversations()
        .then((list) => {
          setItems(list);
          refreshUnread();
        })
        .catch((e) => setError(errorText(e)));
    }, [refreshUnread]),
  );

  return (
    <Screen
      header={
        <Header
          title="Messages"
          back
          right={<IconButton icon="users" label="New group" onPress={() => router.push('/chats/new-group')} />}
        />
      }
    >
      {error ? <Notice tone="danger">{error}</Notice> : null}
      {items && items.length === 0 ? (
        <EmptyState
          icon="message-circle"
          title="No messages yet."
          body={'Tap "I\'m into this too" on a post or profile to start a chat, or make a group with the button above.'}
        />
      ) : null}
      <View>
        {(items ?? []).map((cv) => (
          <Pressable
            key={cv.id}
            onPress={() => router.push(`/chats/${cv.id}`)}
            accessibilityRole="button"
            accessibilityLabel={`${cv.kind === 'group' ? 'Group' : 'Chat with'} ${cv.name ?? cv.peer.name}${cv.unread ? ', unread' : ''}`}
            style={[styles.row, { borderBottomColor: c.line }]}
          >
            <Avatar name={cv.name ?? cv.peer.name} uri={cv.kind === 'group' ? null : cv.peer.avatarUrl} size={48} />
            <View style={styles.flex}>
              <View style={styles.titleRow}>
                {cv.kind === 'group' ? <Icon name="users" size={16} color="inkMuted" /> : null}
                <T v="title" numberOfLines={1} style={styles.flex}>
                  {cv.name ?? (cv.peer.name || 'Reviva member')}
                </T>
                {cv.muted ? <Icon name="bell-off" size={14} color="inkMuted" /> : null}
              </View>
              <T v="body-sm" color="inkMuted" numberOfLines={1}>
                {cv.lastMessage ?? 'Say hello'}
              </T>
            </View>
            <View style={styles.end}>
              <T v="caption" color="inkMuted">
                {timeAgo(cv.lastMessageAt)}
              </T>
              {cv.unread ? <View style={[styles.dot, { backgroundColor: c.coral }]} /> : null}
            </View>
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    paddingVertical: space[3],
    borderBottomWidth: 1,
    minHeight: 72,
  },
  flex: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space[1] },
  end: { alignItems: 'flex-end', gap: space[1] },
  dot: { width: 10, height: 10, borderRadius: radius.pill },
});
