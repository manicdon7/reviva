import type { Comment } from '@shared/api';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { timeShort } from '@/lib/format';
import { space, useTheme } from '@/theme';
import { Avatar } from './Avatar';
import { Icon } from './Icon';
import { Squish } from './motion';
import { RichText } from './RichText';
import { T } from './Text';

/**
 * One comment, laid out like the big social apps: photo, name and time, the text, then Reply and More on
 * the left and Respect with its count on the right.
 */
export function CommentRow({
  comment,
  reply,
  onReply,
  onLike,
  onMore,
}: {
  comment: Comment;
  /** A reply (smaller photo, indented by its parent). */
  reply?: boolean;
  onReply: () => void;
  onLike: () => void;
  onMore: () => void;
}) {
  const router = useRouter();
  const { c } = useTheme();
  const c0 = comment;
  return (
    <View style={styles.row}>
      <Squish
        onPress={() => router.push(`/user/${c0.author.id}`)}
        accessibilityRole="button"
        accessibilityLabel={`${c0.author.name}, open profile`}
        scaleTo={0.92}
      >
        <Avatar name={c0.author.name} uri={c0.author.avatarUrl} size={reply ? 28 : 36} />
      </Squish>
      <View style={styles.body}>
        <View style={styles.head}>
          <T v="name" numberOfLines={1} style={styles.shrink}>
            {c0.author.username ? `@${c0.author.username}` : c0.author.name || 'Member'}
          </T>
          <T v="caption" color="inkMuted">
            {timeShort(c0.createdAt)}
            {c0.editedAt ? ' · edited' : ''}
          </T>
        </View>
        <RichText>{c0.body}</RichText>
        <View style={styles.actions}>
          <Squish
            onPress={onReply}
            accessibilityRole="button"
            accessibilityLabel={`Reply to ${c0.author.name}`}
            hitSlop={8}
            scaleTo={0.94}
          >
            <T v="caption" color="inkMuted" style={styles.bold}>
              Reply
            </T>
          </Squish>
          <Squish
            onPress={onMore}
            accessibilityRole="button"
            accessibilityLabel="More options for this comment"
            hitSlop={8}
            scaleTo={0.9}
          >
            <Icon name="more" size={18} color="inkMuted" />
          </Squish>
        </View>
      </View>
      <Squish
        onPress={onLike}
        accessibilityRole="button"
        accessibilityLabel={c0.liked ? `Remove Respect, ${c0.likes} given` : `Give Respect, ${c0.likes} given`}
        accessibilityState={{ selected: c0.liked }}
        style={styles.like}
        hitSlop={8}
        scaleTo={0.85}
      >
        <Icon
          name={c0.liked ? 'respect' : 'respect'}
          size={20}
          color={c0.liked ? 'respect' : 'inkMuted'}
          weight={c0.liked ? 'fill' : 'regular'}
        />
        {c0.likes > 0 ? (
          <T v="caption" color={c0.liked ? 'accentText' : 'inkMuted'}>
            {String(c0.likes)}
          </T>
        ) : (
          <View style={{ height: 14 }} />
        )}
      </Squish>
      <View style={[styles.line, { backgroundColor: c.line }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space[3], paddingVertical: space[2] },
  body: { flex: 1, gap: 2 },
  head: { flexDirection: 'row', alignItems: 'baseline', gap: space[2] },
  shrink: { flexShrink: 1 },
  bold: { fontWeight: '600' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space[4], marginTop: 2 },
  like: { alignItems: 'center', minWidth: 32, paddingTop: 2 },
  line: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 0 },
});
