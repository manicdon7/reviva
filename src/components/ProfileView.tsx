import type { FeedPost, PublicProfile } from '@shared/api';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { getProfile, getSaved } from '@/lib/api';
import { activityIcon, activityLabel } from '@/lib/activities';
import { errorText, liveStreak } from '@/lib/format';
import { mediaSource } from '@/lib/http';
import { radius, space, useTheme } from '@/theme';
import { Avatar } from './Avatar';
import { EmptyState } from './EmptyState';
import { Notice } from './Field';
import { Icon } from './Icon';
import { T } from './Text';

type Tab = 'posts' | 'saved';

/**
 * A profile, laid out like the kit: photo and counts, name and bio, two actions, activity
 * highlights, then a grid of posts (and, on your own profile, what you saved).
 */
export function ProfileView({
  userId,
  isMe,
  actions,
  onLoaded,
}: {
  userId: string;
  isMe?: boolean;
  actions?: ReactNode;
  onLoaded?: (p: PublicProfile) => void;
}) {
  const { c } = useTheme();
  const router = useRouter();
  const [p, setP] = useState<PublicProfile | null>(null);
  const [saved, setSaved] = useState<FeedPost[] | null>(null);
  const [tab, setTab] = useState<Tab>('posts');
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let live = true;
      getProfile(userId)
        .then((profile) => {
          if (!live) return;
          setP(profile);
          setError(null);
          onLoaded?.(profile);
        })
        .catch((e) => live && setError(errorText(e)));
      if (isMe)
        getSaved()
          .then((s) => live && setSaved(s))
          .catch(() => {});
      return () => {
        live = false;
      };
    }, [userId, isMe, onLoaded]),
  );

  if (error) {
    return (
      <View style={styles.pad}>
        <Notice tone="danger">{error}</Notice>
      </View>
    );
  }
  if (!p) return null;
  const streak = liveStreak(p.streak).days;
  const grid = tab === 'posts' ? p.posts.map((x) => ({ id: x.id, mediaUrl: x.mediaUrl })) : (saved ?? []);

  return (
    <View style={styles.wrap}>
      <View style={styles.top}>
        <Avatar name={p.name} uri={p.avatarUrl} size={74} />
        <Stat value={p.questCount} label={p.questCount === 1 ? 'Quest' : 'Quests'} />
        <Stat value={p.meetupCount} label={p.meetupCount === 1 ? 'Meetup' : 'Meetups'} />
        <Stat value={streak} label="Streak" />
      </View>

      <View style={styles.bio}>
        <View style={styles.nameRow}>
          <T v="name">{p.name || 'Reviva member'}</T>
          {p.verified ? <Icon name="shield-check" size={14} color="accentText" label="Verified" /> : null}
        </View>
        {p.username ? (
          <T v="caption" color="inkMuted">
            {`@${p.username}`}
          </T>
        ) : null}
        {p.bio ? (
          <T v="body-sm" style={styles.bioText}>
            {p.bio}
          </T>
        ) : null}
        <T v="caption" color="inkMuted">
          {[p.city, p.goal ? `Goal: ${p.goal.title}` : null].filter(Boolean).join(' · ')}
        </T>
      </View>

      {actions ? <View style={styles.actions}>{actions}</View> : null}

      {p.interests.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.highlights}>
          {p.interests.map((i) => (
            <View key={i.activity} style={styles.highlight} accessible accessibilityLabel={activityLabel(i.activity)}>
              <View style={[styles.circle, { backgroundColor: c.surfaceSunk, borderColor: c.line }]}>
                <Icon name={activityIcon(i.activity)} size={26} color="accentText" />
              </View>
              <T v="caption" numberOfLines={1} style={styles.highlightText}>
                {activityLabel(i.activity)}
              </T>
            </View>
          ))}
        </ScrollView>
      ) : null}

      <View style={[styles.tabs, { borderTopColor: c.line }]} accessibilityRole="tablist">
        <TabButton icon="grid" label="Posts" active={tab === 'posts'} onPress={() => setTab('posts')} />
        {isMe ? <TabButton icon="save" label="Saved" active={tab === 'saved'} onPress={() => setTab('saved')} /> : null}
      </View>

      {grid.length ? (
        <View style={styles.grid}>
          {grid.map((post) => (
            <Pressable
              key={post.id}
              style={styles.cell}
              onPress={() => router.push(`/post/${post.id}`)}
              accessibilityRole="imagebutton"
              accessibilityLabel="Open post"
            >
              <Image
                source={mediaSource(post.mediaUrl)}
                style={[styles.thumb, { backgroundColor: c.surfaceSunk }]}
                contentFit="cover"
              />
            </Pressable>
          ))}
        </View>
      ) : (
        <EmptyState
          icon={tab === 'posts' ? 'camera' : 'save'}
          title={tab === 'posts' ? 'No posts yet.' : 'Nothing saved yet.'}
          body={tab === 'saved' ? 'Tap the bookmark on a post to keep a quest idea for later.' : undefined}
        />
      )}
    </View>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${value} ${label}`}>
      <T v="name" style={styles.statValue}>
        {String(value)}
      </T>
      <T v="body-sm">{label}</T>
    </View>
  );
}

function TabButton({
  icon,
  label,
  active,
  onPress,
}: {
  icon: 'grid' | 'save';
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      style={[styles.tab, { borderBottomColor: active ? c.ink : 'transparent' }]}
    >
      <Icon name={icon === 'save' && active ? 'save-filled' : icon} size={24} color={active ? 'ink' : 'inkMuted'} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space[3] },
  pad: { padding: space[4] },
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space[4], gap: space[2] },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: 17, lineHeight: 22 },
  bio: { paddingHorizontal: space[4], gap: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: space[1] },
  bioText: { fontSize: 14, lineHeight: 20 },
  actions: { flexDirection: 'row', gap: space[2], paddingHorizontal: space[4] },
  highlights: { gap: space[3], paddingHorizontal: space[4] },
  highlight: { width: 72, alignItems: 'center', gap: 6 },
  circle: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  highlightText: { maxWidth: 72, textAlign: 'center' },
  tabs: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth * 2, marginTop: space[1] },
  tab: { flex: 1, height: 44, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 1.5 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 2 },
  cell: { width: '33%', flexGrow: 1, maxWidth: '33.2%' },
  thumb: { width: '100%', aspectRatio: 1 },
});
