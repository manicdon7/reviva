import { href } from '@/lib/nav';
import type { FeedPost, PublicProfile } from '@shared/api';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { getProfile, getSaved } from '@/lib/api';
import { activityLabel } from '@/lib/activities';
import { errorText, liveStreak } from '@/lib/format';
import { mediaSource } from '@/lib/http';
import { radius, space, useTheme } from '@/theme';
import { Avatar } from './Avatar';
import { Gradient } from './Gradient';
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
  const { c } = useTheme();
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

  const meta = [p.city, p.goal ? p.goal.title : null].filter(Boolean) as string[];

  return (
    <View style={styles.wrap}>
      <Gradient style={styles.banner}>
        <View style={styles.bannerMark}>
          <AppIcon size={28} />
        </View>
      </Gradient>
      <View style={styles.idRow}>
        <View style={[styles.avatarRing, { backgroundColor: c.surface }]}>
          <Avatar name={p.name} uri={p.avatarUrl} size={84} />
        </View>
        {streak > 0 ? (
          <View
            style={[styles.streak, { backgroundColor: c.goldTint }]}
            accessible
            accessibilityLabel={`${streak} day streak`}
          >
            <Icon name="flame" size={16} color="respect" />
            <T v="name">{`${streak} day streak`}</T>
          </View>
        ) : null}
      </View>

      <View style={styles.idText}>
        <View style={styles.nameRow}>
          <T v="display-md" numberOfLines={1} style={styles.shrink}>
            {p.name || 'Reviva member'}
          </T>
          {p.verified ? <Icon name="seal-check" size={20} color="brand" weight="fill" label="Verified" /> : null}
        </View>
        {p.username ? (
          <T v="body-sm" color="inkMuted">
            {`@${p.username}`}
          </T>
        ) : null}
        {p.bio ? (
          <T v="body" style={styles.bioText}>
            {p.bio}
          </T>
        ) : null}
        {meta.length ? (
          <View style={styles.metaRow}>
            {p.city ? (
              <View style={styles.metaItem}>
                <Icon name="map-pin" size={15} color="inkMuted" />
                <T v="body-sm" color="inkMuted">
                  {p.city}
                </T>
              </View>
            ) : null}
            {p.goal ? (
              <View style={[styles.metaItem, styles.shrink]}>
                <Icon name="target" size={15} color="inkMuted" />
                <T v="body-sm" color="inkMuted" numberOfLines={1} style={styles.shrink}>
                  {p.goal.title}
                </T>
              </View>
            ) : null}
          </View>
        ) : null}
        <View style={styles.stats}>
          <Stat value={p.questCount} label={p.questCount === 1 ? 'Stamp' : 'Stamps'} />
          <Stat
            value={p.followerCount}
            label={p.followerCount === 1 ? 'Follower' : 'Followers'}
            onPress={() => router.push(href(`/people/${p.id}?tab=followers`))}
          />
          <Stat
            value={p.followingCount}
            label="Following"
            onPress={() => router.push(href(`/people/${p.id}?tab=following`))}
          />
          <Stat value={xp} label="XP" />
        </View>
        <View style={styles.relation}>
          {p.isFriend ? (
            <View style={[styles.friend, { backgroundColor: c.brandTint }]}>
              <Icon name="users" size={14} color="accentText" />
              <T v="label" color="accentText">
                Friends
              </T>
            </View>
          ) : p.followsYou && !isMe ? (
            <T v="caption" color="inkMuted">
              Follows you
            </T>
          ) : null}
          {p.bucketVisible ? (
            <Squish
              onPress={() => router.push(href(`/bucket/${p.id}`))}
              accessibilityRole="button"
              accessibilityLabel="Bucket list"
              style={[styles.friend, { backgroundColor: c.surfaceSunk }]}
              scaleTo={0.96}
            >
              <Icon name="bucket" size={14} color="ink" />
              <T v="label">Bucket list</T>
            </Squish>
          ) : null}
        </View>
      </View>

      {actions ? <View style={styles.actions}>{actions}</View> : null}

      <FadeIn delay={120} style={styles.level}>
        <LevelCard xp={xp} />
      </FadeIn>

      {p.interests.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.highlights}>
          {p.interests.map((i, n) => (
            <FadeIn key={i.activity} index={n} style={styles.highlight}>
              <View accessible accessibilityLabel={activityLabel(i.activity)} style={styles.highlightInner}>
                <CategoryTile activity={i.activity} size={56} />
                <T v="caption" numberOfLines={1} style={styles.highlightText}>
                  {activityLabel(i.activity)}
                </T>
              </View>
            </FadeIn>
          ))}
        </ScrollView>
      ) : null}

      <View style={[styles.tabs, { borderBottomColor: c.line }]} accessibilityRole="tablist">
        <TabButton label="Stamps" active={tab === 'stamps'} onPress={() => setTab('stamps')} />
        <TabButton label="Posts" active={tab === 'posts'} onPress={() => setTab('posts')} />
        {isMe ? <TabButton label="Saved" active={tab === 'saved'} onPress={() => setTab('saved')} /> : null}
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

function Stat({ value, label, onPress }: { value: number; label: string; onPress?: () => void }) {
  const shown = useCountUp(value, { duration: 800 });
  const body = (
    <>
      <T v="name" style={styles.statValue}>
        {String(shown)}
      </T>
      <T v="body-sm" color="inkMuted">
        {label}
      </T>
    </>
  );
  return onPress ? (
    <Squish
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${value} ${label}`}
      style={styles.stat}
      scaleTo={0.94}
    >
      {body}
    </Squish>
  ) : (
    <View style={styles.stat} accessible accessibilityLabel={`${value} ${label}`}>
      {body}
    </View>
  );
}

/** A text tab with a short sun underline when selected, like X's profile tabs. */
function TabButton({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      style={styles.tab}
    >
      <T v={active ? 'body-strong' : 'body'} color={active ? 'ink' : 'inkMuted'}>
        {label}
      </T>
      <View style={[styles.underline, { backgroundColor: active ? c.coral : 'transparent' }]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  relation: { flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap', marginTop: space[2] },
  friend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: space[3],
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  playCorner: { position: 'absolute', top: 6, right: 6 },
  wrap: { gap: space[3] },
  pad: { padding: space[4] },
  shrink: { flexShrink: 1 },
  banner: { height: 112, marginHorizontal: space[4], borderRadius: radius.lg },
  bannerMark: { position: 'absolute', right: space[3], top: space[3], opacity: 0.95 },
  idRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: space[5],
    marginTop: -56,
  },
  avatarRing: { padding: 4, borderRadius: radius.pill },
  streak: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 34,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    marginBottom: 6,
  },
  idText: { paddingHorizontal: space[4], gap: 4 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bioText: { marginTop: space[1] },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: space[4], marginTop: space[1] },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  stats: { flexDirection: 'row', gap: space[5], marginTop: space[2] },
  stat: { flexDirection: 'row', alignItems: 'baseline', gap: 5 },
  statValue: { fontSize: 15, lineHeight: 20, fontVariant: ['tabular-nums'] },
  stampGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: space[2], paddingTop: space[2] },
  stampCell: { width: '33.333%', alignItems: 'center', paddingVertical: space[2] },
  actions: { flexDirection: 'row', gap: space[2], paddingHorizontal: space[4] },
  highlights: { gap: space[3], paddingHorizontal: space[4] },
  highlight: { width: 68 },
  highlightInner: { alignItems: 'center', gap: 6 },
  level: { paddingHorizontal: space[4] },
  highlightText: { maxWidth: 68, textAlign: 'center' },
  tabs: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth, marginTop: space[1] },
  tab: { flex: 1, height: 48, alignItems: 'center', justifyContent: 'flex-end', gap: 10 },
  underline: { width: 44, height: 4, borderRadius: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingTop: 2 },
  cell: { width: '33.333%', padding: 1 },
  thumb: { width: '100%', aspectRatio: 1 },
});
