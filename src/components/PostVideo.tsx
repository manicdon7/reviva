import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { mediaSource } from '@/lib/http';
import { useTheme } from '@/theme';
import { Icon } from './Icon';

/** A small play button over a still, used on video posts in grids. */
export function PlayBadge({ size = 28 }: { size?: number }) {
  const { c } = useTheme();
  return (
    <View
      pointerEvents="none"
      style={[styles.badge, { width: size, height: size, borderRadius: size / 2, backgroundColor: c.overlay }]}
    >
      <Icon name="play" size={size * 0.6} color="onBrand" />
    </View>
  );
}

/**
 * A video post. It shows the preview still with a play button, and only creates a player once someone
 * taps, so a feed full of videos stays light. The video streams from the API with the sign-in header.
 */
export function PostVideo({ url, poster, label }: { url: string; poster: string | null; label: string }) {
  const { c } = useTheme();
  const [playing, setPlaying] = useState(false);
  if (playing) return <Player url={url} />;
  return (
    <Pressable
      onPress={() => setPlaying(true)}
      accessibilityRole="button"
      accessibilityLabel={`Play video: ${label}`}
      style={[styles.box, { backgroundColor: c.surfaceSunk }]}
    >
      {poster ? <Image source={mediaSource(poster)} style={styles.fill} contentFit="cover" transition={250} /> : null}
      <View style={styles.center}>
        <PlayBadge size={64} />
      </View>
    </Pressable>
  );
}

function Player({ url }: { url: string }) {
  const { c } = useTheme();
  const source = mediaSource(url);
  const player = useVideoPlayer(source ? { uri: source.uri, headers: source.headers } : null, (p) => {
    p.loop = true;
    p.play();
  });
  return (
    <View style={[styles.box, { backgroundColor: c.surfaceSunk }]}>
      <VideoView player={player} style={styles.fill} contentFit="cover" nativeControls />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: '100%', aspectRatio: 4 / 5, overflow: 'hidden' },
  fill: { width: '100%', height: '100%' },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  badge: { alignItems: 'center', justifyContent: 'center' },
});
