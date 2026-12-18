import type { AppNotification, NotificationType } from '@shared/api';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { Notice } from '@/components/Field';
import { Icon, type IconName } from '@/components/Icon';
import { Loading } from '@/components/Loader';
import { Squish } from '@/components/motion';
import { Header, Screen } from '@/components/Screen';
import { T } from '@/components/Text';
import { acceptChallenge, declineChallenge, getNotifications, markNotificationsRead } from '@/lib/api';
import { errorText, timeShort } from '@/lib/format';
import { tap } from '@/lib/haptics';
import { mediaSource } from '@/lib/http';
import { useUnread } from '@/lib/unread';
import { radius, space, useTheme } from '@/theme';

const ICON: Record<NotificationType, IconName> = {
  follow: 'user-plus',
  respect: 'respect',
  comment: 'comment',
  reply: 'reply',
  comment_like: 'respect',
  mention: 'at',
  tagged: 'tag',
  group_added: 'users',
  quest_new: 'target',
  quest_reminder: 'flame',
  friend_done: 'trophy',
  challenge: 'rocket',
  challenge_accepted: 'check-circle',
  bucket_done: 'bucket',
};

/** Everything that happened that you may want to know about: follows, Respect, comments, mentions, challenges. */
export default function Notifications() {
  const { c } = useTheme();
  const router = useRouter();
  const { setNotifications } = useUnread();
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let live = true;
      getNotifications()
        .then((r) => {
          if (!live) return;
          setItems(r.items);
          setError(null);
        })
        .catch((e) => live && setError(errorText(e)));
      return () => {
        live = false;
      };
    }, []),
  );

  const markAll = async () => {
    try {
      await markNotificationsRead();
      setItems((cur) => cur?.map((n) => ({ ...n, read: true })) ?? cur);
      setNotifications(0);
    } catch (e) {
      setError(errorText(e));
    }
  };

  const open = (n: AppNotification) => {
    tap();
    if (!n.read) {
      setItems((cur) => cur?.map((x) => (x.id === n.id ? { ...x, read: true } : x)) ?? cur);
      setNotifications(Math.max(0, (items?.filter((x) => !x.read).length ?? 1) - 1));
      markNotificationsRead([n.id]).catch(() => {});
    }
    router.push(n.url as Href);
  };

  const respond = async (n: AppNotification, accept: boolean) => {
    if (!n.challengeId) return;
    setBusy(n.id);
    try {
      if (accept) {
        const { userQuestId } = await acceptChallenge(n.challengeId);
        setItems((cur) => cur?.map((x) => (x.id === n.id ? { ...x, challengeId: null, read: true } : x)) ?? cur);
        router.push(`/quest/${userQuestId}`);
      } else {
        await declineChallenge(n.challengeId);
        setItems((cur) => cur?.map((x) => (x.id === n.id ? { ...x, challengeId: null, read: true } : x)) ?? cur);
      }
    } catch (e) {
      setError(errorText(e));
    }
    setBusy(null);
  };

  const anyUnread = items?.some((n) => !n.read);

  return (
    <Screen
      padded={false}
      header={
        <Header
          title="Notifications"
          back
          right={
            anyUnread ? (
              <Button variant="ghost" size="sm" onPress={markAll}>
                Mark all read
              </Button>
            ) : null
          }
        />
      }
    >
      {error ? (
        <View style={styles.pad}>
          <Notice tone="danger">{error}</Notice>
        </View>
      ) : null}
      {!items && !error ? <Loading /> : null}
      {items && items.length === 0 ? (
        <EmptyState
          icon="bell"
          title="All quiet."
          body="Follows, Respect, comments, mentions and challenges from friends show up here."
        />
      ) : null}
      {(items ?? []).map((n) => (
        <View key={n.id} style={[styles.row, { backgroundColor: n.read ? c.surface : c.brandTint }]}>
          <Squish
            onPress={() => open(n)}
            accessibilityRole="button"
            accessibilityLabel={n.text}
            style={styles.item}
            scaleTo={0.99}
          >
            <View>
              {n.actor ? (
                <Avatar name={n.actor.name} uri={n.actor.avatarUrl} size={44} />
              ) : (
                <View style={[styles.system, { backgroundColor: c.surfaceSunk }]}>
                  <Icon name={ICON[n.type]} size={22} color="accentText" />
                </View>
              )}
              {n.actor ? (
                <View style={[styles.badge, { backgroundColor: c.surfaceRaised, borderColor: c.line }]}>
                  <Icon name={ICON[n.type]} size={12} color="accentText" />
                </View>
              ) : null}
            </View>
            <View style={styles.flex}>
              <T v="body-sm" numberOfLines={3}>
                {n.text}
              </T>
              <T v="caption" color="inkMuted">
                {timeShort(n.createdAt)}
              </T>
              {n.challengeId ? (
                <View style={styles.actions}>
                  <Button size="sm" onPress={() => respond(n, true)} loading={busy === n.id}>
                    Accept
                  </Button>
                  <Button size="sm" variant="outline" onPress={() => respond(n, false)} disabled={busy === n.id}>
                    Not now
                  </Button>
                </View>
              ) : null}
            </View>
            {n.mediaUrl ? (
              <Image
                source={mediaSource(n.mediaUrl)}
                style={[styles.thumb, { backgroundColor: c.surfaceSunk }]}
                contentFit="cover"
              />
            ) : null}
          </Squish>
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  pad: { padding: space[4] },
  row: { paddingHorizontal: space[4], paddingVertical: space[3] },
  item: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  flex: { flex: 1, gap: 2 },
  system: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumb: { width: 44, height: 44, borderRadius: radius.sm },
  actions: { flexDirection: 'row', gap: space[2], marginTop: space[2] },
});
