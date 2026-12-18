import type { FeedPost } from '@shared/api';
import { Image } from 'expo-image';
import { href } from '@/lib/nav';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { activityLabel } from '@/lib/activities';
import { timeAgo } from '@/lib/format';
import { mediaSource } from '@/lib/http';
import { radius, space, useTheme } from '@/theme';
import { Avatar } from './Avatar';
import { Chip } from './Chip';
import { PostVideo } from './PostVideo';
import { RichText } from './RichText';
import { CategoryChip } from './Gamify';
import { Icon } from './Icon';
import { Pop, Squish } from './motion';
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

/**
 * A post, social-feed style: who and which quest, the proof photo (rounded, inset), then actions with
 * their counts inline (Respect is a fist bump that fills in marigold), the caption and comments. Posts are separated by a
 * hairline, not boxed. A finished quest wears a marigold "Quest done" badge on the photo.
 */
export function PostCard({ post, ...on }: { post: FeedPost } & PostActions) {
  const { c } = useTheme();
  const router = useRouter();
  const respected = post.myReactions.includes('respect');
  const respectCount = post.reactions.respect;
  const quest = post.questTitle ?? activityLabel(post.activity);
  const meta = [
    post.editedAt ? 'edited' : null,
    post.visibility === 'private' ? 'only you' : null,
    post.distanceKm != null ? `${post.distanceKm} km away` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <View style={[styles.post, { borderBottomColor: c.line }]}>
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
            size={38}
            ring={post.questCompleted ? 'active' : undefined}
          />
          <View style={styles.flex}>
            <View style={styles.nameRow}>
              <T v="name" numberOfLines={1} style={styles.shrink}>
                {post.author.name || 'Reviva member'}
              </T>
              <T v="body-sm" color="inkMuted">{`· ${timeAgo(post.createdAt)}`}</T>
            </View>
            <View style={styles.subRow}>
              <T v="caption" color="inkMuted" numberOfLines={1} style={styles.shrink}>
                {quest}
              </T>
            </View>
            {post.placeName ? (
              <View style={styles.subRow}>
                <Icon name="map-pin" size={12} color="inkMuted" />
                <T v="caption" color="inkMuted" numberOfLines={1} style={styles.shrink}>
                  {post.placeName}
                </T>
              </View>
            ) : null}
          </View>
        </Pressable>
        {on.onMore ? <ActionButton icon="more" label="More options" onPress={on.onMore} /> : null}
      </View>

      <View style={[styles.mediaWrap, { borderColor: c.line }]}>
        {post.mediaKind === 'video' ? (
          <PostVideo url={post.mediaUrl} poster={post.thumbUrl} label={quest} />
        ) : (
          <Squish
            onPress={on.onOpen}
            disabled={!on.onOpen}
            accessibilityRole="imagebutton"
            accessibilityLabel={`Proof photo: ${quest}`}
            scaleTo={0.985}
          >
            <Image
              source={mediaSource(post.mediaUrl)}
              style={[styles.media, { backgroundColor: c.surfaceSunk }]}
              contentFit="cover"
              transition={250}
            />
          </Squish>
        )}
        <View style={styles.badges} pointerEvents="none">
          <CategoryChip activity={post.activity} onPhoto />
          {post.questCompleted ? (
            <View style={[styles.badge, { backgroundColor: c.coral }]}>
              <Icon name="seal-check" size={15} color="onCoral" weight="fill" />
              <T v="label" color="onCoral" style={styles.badgeText}>
                Quest done
              </T>
            </View>
          ) : null}
        </View>
      </View>

      <View style={styles.actions}>
        <ActionButton
          icon="respect"
          label={respected ? 'Remove Respect' : 'Give Respect'}
          onPress={on.onRespect}
          active={respected}
          pop={respected}
          count={respectCount}
        />
        <ActionButton icon="comment" label="Comments" onPress={on.onComments} count={post.commentCount} />
        <ActionButton icon="share" label="Share" onPress={on.onShare} />
        <View style={styles.flex} />
        <ActionButton
          icon={post.saved ? 'save-filled' : 'save'}
          label={post.saved ? 'Remove from saved' : 'Save'}
          onPress={on.onSave}
          tone={post.saved ? 'ink' : undefined}
        />
      </View>

      <View style={styles.text}>
        {respectCount > 0 && post.respectBy ? (
          <T v="body-sm" color="inkMuted">
            {'Respect from '}
            <T v="name">{post.respectBy}</T>
            {respectCount > 1 ? ` and ${respectCount - 1} ${respectCount === 2 ? 'other' : 'others'}` : ''}
          </T>
        ) : null}
        {post.caption ? (
          <T v="body-sm" style={styles.caption}>
            <T v="name">{`${post.author.name} `}</T>
            <RichText v="body-sm">{post.caption}</RichText>
          </T>
        ) : null}
        {post.tags.length ? (
          <View style={styles.metaRow}>
            {post.tags
              .filter((t) => !(post.caption ?? '').toLowerCase().includes(`#${t}`))
              .map((t) => (
                <Squish
                  key={t}
                  onPress={() => router.push(href(`/tag/${encodeURIComponent(t)}`))}
                  accessibilityRole="link"
                  accessibilityLabel={`Hashtag ${t}`}
                  scaleTo={0.95}
                >
                  <T v="body-sm" color="accentText">{`#${t}`}</T>
                </Squish>
              ))}
          </View>
        ) : null}
        {post.mentions.length ? (
          <View style={styles.metaRow}>
            <T v="caption" color="inkMuted">
              With
            </T>
            {post.mentions.map((m) => (
              <Squish
                key={m.id}
                onPress={() => router.push(`/user/${m.id}`)}
                accessibilityRole="link"
                accessibilityLabel={`Profile ${m.username}`}
                scaleTo={0.95}
              >
                <T v="caption" color="accentText">{`@${m.username}`}</T>
              </Squish>
            ))}
          </View>
        ) : null}
        {post.feelingTag || meta ? (
          <View style={styles.metaRow}>
            {post.feelingTag ? <Chip tone="tag">{post.feelingTag}</Chip> : null}
            {meta ? (
              <T v="caption" color="inkMuted">
                {meta}
              </T>
            ) : null}
          </View>
        ) : null}
        {post.commentCount > 0 ? (
          <Pressable onPress={on.onComments} accessibilityRole="button" hitSlop={6}>
            <T v="body-sm" color="inkMuted">
              {post.commentCount === 1 ? 'View 1 comment' : `View all ${post.commentCount} comments`}
            </T>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

function ActionButton({
  icon,
  label,
  onPress,
  active,
  pop,
  count,
  tone,
}: {
  icon: Parameters<typeof Icon>[0]['name'];
  label: string;
  onPress?: () => void;
  active?: boolean;
  /** Springs the icon whenever this changes (Respect given or taken back). */
  pop?: boolean;
  /** Shown beside the icon when above zero. */
  count?: number;
  tone?: 'ink';
}) {
  const color = tone ?? 'ink';
  return (
    <Squish
      onPress={onPress}
      disabled={!onPress}
      hitSlop={2}
      accessibilityRole="button"
      accessibilityLabel={count ? `${label}, ${count}` : label}
      accessibilityState={active != null ? { selected: active } : undefined}
      scaleTo={0.85}
      style={[styles.action, count ? styles.actionWide : null]}
    >
      <Pop trigger={pop} from={pop ? 0.4 : 0.85} appear={false}>
        {active ? (
          // Given: a marigold fill inside the ink outline, like a sticker.
          <Icon name={icon} size={24} color="ink" fill="coral" />
        ) : (
          <Icon name={icon} size={24} color={color} />
        )}
      </Pop>
      {count ? (
        <T v="label" color={active ? 'accentText' : 'inkMuted'} style={styles.count}>
          {String(count)}
        </T>
      ) : null}
    </Squish>
  );
}

const styles = StyleSheet.create({
  post: { paddingTop: space[3], paddingBottom: space[4], borderBottomWidth: StyleSheet.hairlineWidth },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: space[4],
    paddingRight: space[2],
    paddingBottom: space[3],
    gap: space[2],
  },
  author: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space[3] },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  shrink: { flexShrink: 1 },
  flex: { flex: 1 },
  mediaWrap: {
    marginHorizontal: space[3],
    borderRadius: radius.lg,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
  },
  media: { width: '100%', aspectRatio: 4 / 5 },
  badges: {
    position: 'absolute',
    left: space[3],
    bottom: space[3],
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 24,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
  },
  badgeText: { fontSize: 12, lineHeight: 15 },
  actions: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space[2], paddingTop: space[1] },
  action: { minWidth: 44, height: 44, alignItems: 'center', justifyContent: 'center', flexDirection: 'row' },
  actionWide: { gap: 5, paddingHorizontal: space[2] },
  count: { fontSize: 14, lineHeight: 18 },
  text: { paddingHorizontal: space[4], gap: 6 },
  caption: { fontSize: 15, lineHeight: 21 },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap' },
});
