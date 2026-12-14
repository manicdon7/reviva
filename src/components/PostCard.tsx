import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';
import { mediaSource } from '@/lib/http';
import { radius, space, useTheme } from '@/theme';
import { Avatar } from './Avatar';
import { Chip } from './Chip';
import { Icon } from './Icon';
import { T } from './Text';

export type Reaction = { label: string; count?: number; active?: boolean; onPress?: () => void };

/** A completed-quest post. The photo is the proof; always pass mediaAlt. */
export function PostCard({
  author,
  avatarUri,
  quest,
  mediaUrl,
  mediaAlt,
  caption,
  feeling,
  reactions,
  footer,
  onAuthorPress,
  onMore,
  onPress,
}: {
  author: string;
  avatarUri?: string | null;
  quest: string;
  mediaUrl: string;
  mediaAlt: string;
  caption?: string | null;
  feeling?: string | null;
  reactions?: Reaction[];
  footer?: string;
  onAuthorPress?: () => void;
  onMore?: () => void;
  onPress?: () => void;
}) {
  const { c } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: c.surfaceRaised, borderColor: c.line }]}>
      <View style={styles.head}>
        <Pressable
          onPress={onAuthorPress}
          disabled={!onAuthorPress}
          style={styles.author}
          accessibilityRole="button"
          accessibilityLabel={`${author}, open profile`}
        >
          <Avatar name={author} uri={avatarUri} />
          <View style={styles.authorText}>
            <T v="label">{author}</T>
            <T v="caption" color="inkMuted" numberOfLines={1}>
              {quest}
            </T>
          </View>
        </Pressable>
        {onMore ? (
          <Pressable onPress={onMore} hitSlop={12} accessibilityRole="button" accessibilityLabel="Report or block">
            <Icon name="flag" size={18} color="inkMuted" />
          </Pressable>
        ) : null}
      </View>
      <Pressable onPress={onPress} disabled={!onPress} accessibilityLabel={mediaAlt} accessibilityRole="image">
        <Image
          source={mediaSource(mediaUrl)}
          style={[styles.media, { backgroundColor: c.surfaceSunk }]}
          contentFit="cover"
        />
      </Pressable>
      {caption ? <T v="body">{caption}</T> : null}
      {feeling ? (
        <Chip tone="lime" icon="check">
          {feeling}
        </Chip>
      ) : null}
      {reactions ? (
        <View style={styles.reactions}>
          {reactions.map((r) => (
            <Chip key={r.label} selected={r.active} onPress={r.onPress ?? (() => {})}>
              {r.label + (r.count ? ` · ${r.count}` : '')}
            </Chip>
          ))}
        </View>
      ) : null}
      {footer ? (
        <Pressable onPress={onPress} disabled={!onPress} accessibilityRole="button">
          <T v="caption" color="inkMuted">
            {footer}
          </T>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: radius.lg, padding: space[4], gap: space[3] },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[3] },
  author: { flexDirection: 'row', alignItems: 'center', gap: space[3], flex: 1 },
  authorText: { flex: 1 },
  media: { width: '100%', aspectRatio: 4 / 5, borderRadius: radius.md },
  reactions: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
});
