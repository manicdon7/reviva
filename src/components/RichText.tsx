import { useRouter, type Href } from 'expo-router';
import { type ComponentProps } from 'react';
import { T } from './Text';

type Variant = ComponentProps<typeof T>['v'];

const TOKEN = /(#[\p{L}\p{M}\p{N}_]{2,30}|@[a-zA-Z][a-zA-Z0-9_.]{2,19})/gu;

/**
 * Text where #hashtags open that tag's posts and @usernames open that person, in the accent colour.
 * Everything else is plain text, so captions, comments and bios all read the same way.
 */
export function RichText({
  children,
  v = 'body-sm',
  numberOfLines,
}: {
  children: string;
  v?: Variant;
  numberOfLines?: number;
}) {
  const router = useRouter();
  const parts = children.split(TOKEN);
  return (
    <T v={v} numberOfLines={numberOfLines}>
      {parts.map((part, i) => {
        if (i % 2 === 0) return part;
        const isTag = part.startsWith('#');
        const target = isTag
          ? `/tag/${encodeURIComponent(part.slice(1).toLowerCase())}`
          : `/user/@${part
              .slice(1)
              .toLowerCase()
              .replace(/[._]+$/, '')}`;
        return (
          <T
            key={i}
            v={v}
            color="accentText"
            accessibilityRole="link"
            accessibilityLabel={isTag ? `Hashtag ${part.slice(1)}` : `Profile ${part.slice(1)}`}
            onPress={() => router.push(target as Href)}
          >
            {part}
          </T>
        );
      })}
    </T>
  );
}
