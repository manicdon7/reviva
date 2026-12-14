import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { PublicProfile } from '@shared/api';
import { getProfile } from '@/lib/api';
import { ACTIVITY_ICON, ACTIVITY_LABEL } from '@/lib/activities';
import { errorText, liveStreak } from '@/lib/format';
import { mediaSource } from '@/lib/http';
import { radius, space, useTheme } from '@/theme';
import { Avatar } from './Avatar';
import { Chip } from './Chip';
import { EmptyState } from './EmptyState';
import { Notice } from './Field';
import { Icon } from './Icon';
import { Section } from './Screen';
import { StreakBadge } from './StreakBadge';
import { T } from './Text';

/** Profile header, streak, goal, interests, posts and completed quests. `actions` sits under the header. */
export function ProfileView({
  userId,
  actions,
  onLoaded,
}: {
  userId: string;
  actions?: ReactNode;
  onLoaded?: (p: PublicProfile) => void;
}) {
  const { c } = useTheme();
  const router = useRouter();
  const [p, setP] = useState<PublicProfile | null>(null);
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
      return () => {
        live = false;
      };
    }, [userId, onLoaded]),
  );

  if (error) return <Notice tone="danger">{error}</Notice>;
  if (!p) return null;
  const s = liveStreak(p.streak);

  return (
    <>
      <View style={styles.head}>
        <Avatar name={p.name} uri={p.avatarUrl} size={72} />
        <View style={styles.flex}>
          <T v="display-md">{p.name || 'Reviva member'}</T>
          <View style={styles.line}>
            <Icon name="map-pin" size={14} color="inkMuted" />
            <T v="body-sm" color="inkMuted">
              {p.city}
            </T>
            {p.verified ? (
              <>
                <Icon name="shield-check" size={14} color="accentText" />
                <T v="body-sm" color="accentText">
                  Verified
                </T>
              </>
            ) : null}
          </View>
        </View>
      </View>
      {p.bio ? <T v="body">{p.bio}</T> : null}

      <View style={styles.row}>
        {s.days > 0 ? <StreakBadge days={s.days} /> : null}
        {p.streak.longest ? <Chip tone="soft" icon="trophy">{`Best ${p.streak.longest} days`}</Chip> : null}
        <Chip tone="lime" icon="check">{`${p.completedQuests.length} quests done`}</Chip>
      </View>
      {s.ended ? <T v="body-sm" color="inkMuted">{`Streak ended at ${s.endedAt} days.`}</T> : null}

      {actions}

      {p.goal ? (
        <Section title="Main goal">
          <View style={[styles.goal, { backgroundColor: c.surfaceRaised, borderColor: c.line }]}>
            <Icon name="target" size={20} color="accentText" />
            <T v="body" style={styles.flex}>
              {p.goal.title}
            </T>
          </View>
        </Section>
      ) : null}

      {p.interests.length ? (
        <Section title="Into">
          <View style={styles.row}>
            {p.interests.map((i) => (
              <Chip key={i.activity} icon={ACTIVITY_ICON[i.activity]}>
                {ACTIVITY_LABEL[i.activity]}
              </Chip>
            ))}
          </View>
        </Section>
      ) : null}

      <Section title="Posts">
        {p.posts.length ? (
          <View style={styles.grid}>
            {p.posts.map((post) => (
              <Pressable
                key={post.id}
                style={styles.cell}
                onPress={() => router.push(`/post/${post.id}`)}
                accessibilityRole="button"
                accessibilityLabel={`${ACTIVITY_LABEL[post.activity]} post`}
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
          <EmptyState icon="camera" title="No posts yet." />
        )}
      </Section>

      {p.completedQuests.length ? (
        <Section title="Completed quests">
          {p.completedQuests.map((uq) => (
            <View key={uq.id} style={[styles.doneRow, { borderBottomColor: c.line }]}>
              <Icon name={ACTIVITY_ICON[uq.quest.activity]} size={18} color="inkMuted" />
              <T v="body-sm" style={styles.flex}>
                {uq.quest.title}
              </T>
              <T v="caption" color="inkMuted">{`+${uq.quest.xp} XP`}</T>
            </View>
          ))}
        </Section>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space[4] },
  flex: { flex: 1 },
  line: { flexDirection: 'row', alignItems: 'center', gap: space[1], flexWrap: 'wrap' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  goal: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    padding: space[4],
    borderWidth: 1,
    borderRadius: radius.lg,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  cell: { width: '31.5%' },
  thumb: { width: '100%', aspectRatio: 4 / 5, borderRadius: radius.md },
  doneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    paddingVertical: space[3],
    borderBottomWidth: 1,
  },
});
