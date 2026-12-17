import type { FeedPost, PublicProfile } from '@shared/api';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { getProfile, getSaved } from '@/lib/api';
import { activityLabel } from '@/lib/activities';
import { errorText, liveStreak } from '@/lib/format';
import { mediaSource } from '@/lib/http';
import { fonts, radius, space, useTheme } from '@/theme';
import { Avatar } from './Avatar';
import { EmptyState } from './EmptyState';
import { Notice } from './Field';
import { PlayBadge } from './PostVideo';
import { CategoryTile, LevelCard } from './Gamify';
import { Icon } from './Icon';
import { Loading } from './Loader';
import { AppIcon } from './Logo';
import { CaptionedStamp } from './Stamp';
import { FadeIn, Squish, useCountUp } from './motion';
import { T } from './Text';

type Tab = 'stamps' | 'posts' | 'saved';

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
  const { c, shadow } = useTheme();
  const router = useRouter();
  const [p, setP] = useState<PublicProfile | null>(null);
  const [saved, setSaved] = useState<FeedPost[] | null>(null);
  const [tab, setTab] = useState<Tab>('stamps');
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
  if (!p) return <Loading />;
  const streak = liveStreak(p.streak).days;
  // Older servers send no lifetime total; the recent finished quests are the next best count.
  const xp = p.xp ?? p.completedQuests.reduce((n, uq) => n + uq.quest.xp, 0);
  const grid =
    tab === 'posts'
      ? p.posts.map((x) => ({ id: x.id, mediaUrl: x.mediaUrl, mediaKind: x.mediaKind }))
      : (saved ?? []).map((x) => ({ id: x.id, mediaUrl: x.thumbUrl ?? x.mediaUrl, mediaKind: x.mediaKind }));

  return (
    <View style={styles.wrap}>
      <View style={[styles.cover, shadow.card, { backgroundColor: c.brandTint, borderColor: c.line }]}>
        <View style={styles.coverHead}>
          <AppIcon size={26} />
          <T v="label" color="accentText" style={styles.coverLabel}>
            REVIVA PASSPORT
          </T>
          <T style={[styles.coverNo, { color: c.inkMuted }]}>{`No. ${p.id.slice(-6).toUpperCase()}`}</T>
        </View>
        <View style={styles.top}>
          <Avatar name={p.name} uri={p.avatarUrl} size={72} ring={streak > 0 ? 'active' : 'hairline'} />
          <View style={styles.bio}>
            <View style={styles.nameRow}>
              <T v="display-md" numberOfLines={1}>
                {p.name || 'Reviva member'}
              </T>
              {p.verified ? <Icon name="shield-check" size={14} color="accentText" label="Verified" /> : null}
            </View>
            {p.username ? (
              <T v="caption" color="inkMuted">
                {`@${p.username}`}
              </T>
            ) : null}
            {p.city || p.goal ? (
              <T v="caption" color="inkMuted" numberOfLines={1}>
                {[p.city, p.goal ? `Goal: ${p.goal.title}` : null].filter(Boolean).join(' · ')}
              </T>
            ) : null}
          </View>
        </View>
        <View style={[styles.stats, { borderTopColor: c.line }]}>
          <Stat value={p.questCount} label={p.questCount === 1 ? 'Stamp' : 'Stamps'} />
          <Stat value={p.meetupCount} label={p.meetupCount === 1 ? 'Meetup' : 'Meetups'} />
          <Stat value={streak} label="Day streak" />
          <Stat value={xp} label="XP" />
        </View>
      </View>

      {p.bio ? (
        <T v="body-sm" style={styles.bioText}>
          {p.bio}
        </T>
      ) : null}

      {actions ? <View style={styles.actions}>{actions}</View> : null}

      <FadeIn delay={120} style={styles.level}>
        <LevelCard xp={xp} />
      </FadeIn>

      {p.interests.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.highlights}>
          {p.interests.map((i, n) => (
            <FadeIn key={i.activity} index={n} style={styles.highlight}>
              <View accessible accessibilityLabel={activityLabel(i.activity)} style={styles.highlightInner}>
                <CategoryTile activity={i.activity} size={60} />
                <T v="caption" numberOfLines={1} style={styles.highlightText}>
                  {activityLabel(i.activity)}
                </T>
              </View>
            </FadeIn>
          ))}
        </ScrollView>
      ) : null}

      <View style={[styles.tabs, { borderTopColor: c.line }]} accessibilityRole="tablist">
        <TabButton icon="stamp" label="Stamps" active={tab === 'stamps'} onPress={() => setTab('stamps')} />
        <TabButton icon="grid" label="Posts" active={tab === 'posts'} onPress={() => setTab('posts')} />
        {isMe ? <TabButton icon="save" label="Saved" active={tab === 'saved'} onPress={() => setTab('saved')} /> : null}
      </View>

      {tab === 'stamps' ? (
        p.completedQuests.length ? (
          <View style={styles.stampGrid}>
            {p.completedQuests.map((uq, n) => (
              <FadeIn key={uq.id} index={n} style={styles.stampCell}>
                <Squish
                  onPress={() => router.push(`/quest/${uq.id}`)}
                  accessibilityRole="button"
                  accessibilityLabel={`Stamp: ${uq.quest.title}`}
                  scaleTo={0.94}
                >
                  <CaptionedStamp activity={uq.quest.activity} title={uq.quest.title} size={88} />
                </Squish>
              </FadeIn>
            ))}
          </View>
        ) : (
          <EmptyState
            icon="stamp"
            title="No stamps yet."
            body={isMe ? 'Finish a quest to earn your first stamp.' : undefined}
          />
        )
      ) : grid.length ? (
        <View style={styles.grid}>
          {grid.map((post, n) => (
            <FadeIn key={post.id} index={n} distance={0} style={styles.cell}>
              <Squish
                onPress={() => router.push(`/post/${post.id}`)}
                accessibilityRole="imagebutton"
                accessibilityLabel="Open post"
                scaleTo={0.95}
              >
                <Image
                  source={mediaSource(post.mediaUrl)}
                  style={[styles.thumb, { backgroundColor: c.surfaceSunk }]}
                  contentFit="cover"
                  transition={200}
                />
                {post.mediaKind === 'video' ? (
                  <View style={styles.playCorner}>
                    <PlayBadge size={22} />
                  </View>
                ) : null}
              </Squish>
            </FadeIn>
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
  const { c } = useTheme();
  const shown = useCountUp(value, { duration: 800 });
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${value} ${label}`}>
      <T style={[styles.statValue, { color: c.ink }]}>{String(shown)}</T>
      <T v="caption" color="inkMuted">
        {label}
      </T>
    </View>
  );
}

function TabButton({
  icon,
  label,
  active,
  onPress,
}: {
  icon: 'grid' | 'save' | 'stamp';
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
      <Icon
        name={icon === 'save' && active ? 'save-filled' : icon}
        size={24}
        color={active ? 'accentText' : 'inkMuted'}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  playCorner: { position: 'absolute', top: 6, right: 6 },
  wrap: { gap: space[3] },
  pad: { padding: space[4] },
  cover: {
    marginHorizontal: space[4],
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    padding: space[4],
    gap: space[3],
    transform: [{ rotate: '-0.6deg' }],
  },
  coverHead: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  coverLabel: { flex: 1, letterSpacing: 1.6 },
  coverNo: { fontFamily: fonts.dotsBold, fontSize: 13, lineHeight: 16 },
  top: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  stats: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space[3] },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  statValue: { fontFamily: fonts.dots, fontSize: 24, lineHeight: 28, fontVariant: ['tabular-nums'] },
  bio: { flex: 1, gap: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: space[1] },
  bioText: { fontSize: 14, lineHeight: 20, paddingHorizontal: space[4] },
  stampGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: space[2], paddingTop: space[2] },
  stampCell: { width: '33.333%', alignItems: 'center', paddingVertical: space[2] },
  actions: { flexDirection: 'row', gap: space[2], paddingHorizontal: space[4] },
  highlights: { gap: space[3], paddingHorizontal: space[4] },
  highlight: { width: 72 },
  highlightInner: { alignItems: 'center', gap: 6 },
  level: { paddingHorizontal: space[4] },
  highlightText: { maxWidth: 72, textAlign: 'center' },
  tabs: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth * 2, marginTop: space[1] },
  tab: { flex: 1, height: 46, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 3 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 2 },
  cell: { width: '33.333%', padding: 1.5 },
  thumb: { width: '100%', aspectRatio: 1, borderRadius: radius.sm },
});
