import type { FeedPost } from '@shared/api';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';
import { activityLabel } from '@/lib/activities';
import { timeAgo } from '@/lib/format';
import { mediaSource } from '@/lib/http';
import { radius, space, useTheme } from '@/theme';
import { Avatar } from './Avatar';
import { Chip } from './Chip';
import { Icon } from './Icon';
import { T } from './Text';

export type PostActions = {
  onAuthor?: () => void;
  onOpen?: () => void;
  onRespect?: () => void;
  onComments?: () => void;
  onShare?: () => void;
  onSave?: () => void;
  onMore?: () => void;
};

/** Photo first, actions below, caption in plain text. The photo is the proof. */
export function PostCard({ post, ...on }: { post: FeedPost } & PostActions) {
  const { c } = useTheme();
  const respected = post.myReactions.includes('respect');
  const respectCount = post.reactions.respect;
  const quest = post.questTitle ?? activityLabel(post.activity);
  const meta = [
    timeAgo(post.createdAt),
    post.editedAt ? 'edited' : null,
    post.visibility === 'private' ? 'only you' : null,
    post.distanceKm != null ? `${post.distanceKm} km away` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <View style={styles.post}>
      <View style={styles.head}>
        <Pressable
          onPress={on.onAuthor}
          disabled={!on.onAuthor}
          style={styles.author}
          accessibilityRole="button"
          accessibilityLabel={`${post.author.name}, open profile`}
        >
          <Avatar
            name={post.author.name}
            uri={post.author.avatarUrl}
            size={28}
            ring={post.questCompleted ? 'active' : undefined}
          />
          <View style={styles.flex}>
            <T v="name" numberOfLines={1}>
              {post.author.name || 'Reviva member'}
            </T>
            <T v="caption" color="inkMuted" numberOfLines={1}>
              {quest}
            </T>
          </View>
        </Pressable>
        {on.onMore ? <ActionButton icon="more" label="More options" onPress={on.onMore} /> : null}
      </View>

      <Pressable
        onPress={on.onOpen}
        disabled={!on.onOpen}
        accessibilityRole="imagebutton"
        accessibilityLabel={`Proof photo: ${quest}`}
      >
        <Image
          source={mediaSource(post.mediaUrl)}
          style={[styles.media, { backgroundColor: c.surfaceSunk }]}
          contentFit="cover"
        />
        {post.questCompleted ? (
          <View style={[styles.badge, { backgroundColor: c.overlay }]}>
            <Icon name="check" size={14} color="onBrand" />
            <T v="label" style={styles.badgeText}>
              Quest completed
            </T>
          </View>
        ) : null}
      </Pressable>

      <View style={styles.actions}>
        <ActionButton
          icon={respected ? 'heart-filled' : 'heart'}
          label={respected ? 'Remove Respect' : 'Give Respect'}
          onPress={on.onRespect}
          active={respected}
        />
        <ActionButton icon="comment" label="Comments" onPress={on.onComments} />
        <ActionButton icon="share" label="Share" onPress={on.onShare} />
        <View style={styles.flex} />
        <ActionButton
          icon={post.saved ? 'save-filled' : 'save'}
          label={post.saved ? 'Remove from saved' : 'Save'}
          onPress={on.onSave}
        />
      </View>

      <View style={styles.text}>
        {respectCount > 0 ? (
          <T v="name">
            {post.respectBy
              ? respectCount === 1
                ? `Respect from ${post.respectBy}`
                : `Respect from ${post.respectBy} and ${respectCount - 1} ${respectCount === 2 ? 'other' : 'others'}`
              : `${respectCount} Respect`}
          </T>
        ) : null}
        {post.caption ? (
          <T v="body-sm" style={styles.caption}>
            <T v="name">{`${post.author.name} `}</T>
            {post.caption}
          </T>
        ) : null}
        {post.feelingTag ? <Chip tone="tag">{post.feelingTag}</Chip> : null}
        {post.commentCount > 0 ? (
          <Pressable onPress={on.onComments} accessibilityRole="button">
            <T v="body-sm" color="inkMuted">
              {post.commentCount === 1 ? 'View 1 comment' : `View all ${post.commentCount} comments`}
            </T>
          </Pressable>
        ) : null}
        <T v="micro" color="inkMuted">
          {meta}
        </T>
      </View>
    </View>
  );
}

function ActionButton({
  icon,
  label,
  onPress,
  active,
}: {
  icon: Parameters<typeof Icon>[0]['name'];
  label: string;
  onPress?: () => void;
  active?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      hitSlop={2}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={active != null ? { selected: active } : undefined}
      style={styles.action}
    >
      <Icon name={icon} size={25} color={active ? 'accentText' : 'ink'} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  post: { paddingBottom: space[2] },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: space[3],
    paddingRight: space[1],
    paddingVertical: space[2],
    gap: space[2],
  },
  author: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  flex: { flex: 1 },
  media: { width: '100%', aspectRatio: 4 / 5 },
  badge: {
    position: 'absolute',
    left: space[3],
    bottom: space[3],
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 28,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
  },
  badgeText: { color: '#FFFFFF', fontSize: 12 },
  actions: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space[1] },
  action: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  text: { paddingHorizontal: space[4], gap: 4 },
  caption: { fontSize: 14, lineHeight: 20 },
});
