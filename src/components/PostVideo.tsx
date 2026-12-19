import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentRef, type RefObject } from 'react';
import { AppState, Dimensions, StyleSheet, View } from 'react-native';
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
 * True while at least half of the view is on screen, the screen it is on is the one showing, and the app is
 * open. It checks the position a few times a second, so it works inside any list or scroll view.
 */
function useOnScreen(ref: RefObject<ComponentRef<typeof View> | null>) {
  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState(true);
  const [active, setActive] = useState(AppState.currentState === 'active');

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => setActive(st === 'active'));
    return () => sub.remove();
  }, []);
  useEffect(() => {
    const check = () =>
      ref.current?.measureInWindow((_x: number, y: number, _w: number, h: number) => {
        const screen = Dimensions.get('window').height;
        const shown = Math.min(y + h, screen) - Math.max(y, 0);
        setVisible(h > 0 && shown >= h * 0.5);
      });
    check();
    const timer = setInterval(check, 300);
    return () => clearInterval(timer);
  }, [ref]);
  return visible && focused && active;
}

/**
 * A video post. It shows the preview still, plays (muted, once) while it is on screen, and goes back to the
 * still when it scrolls away or another screen opens. The player only exists while playing, so a feed full of
 * videos stays light. The video streams from the API with the sign-in header.
 */
export function PostVideo({ url, poster, label }: { url: string; poster: string | null; label: string }) {
  const { c } = useTheme();
  const box = useRef<ComponentRef<typeof View>>(null);
  const onScreen = useOnScreen(box);
  return (
    <View ref={box} collapsable={false} style={[styles.box, { backgroundColor: c.surfaceSunk }]}>
      {onScreen ? (
        <Player url={url} />
      ) : (
        <View style={styles.fill} accessibilityLabel={`Video: ${label}`}>
          {poster ? (
            <Image source={mediaSource(poster)} style={styles.fill} contentFit="cover" transition={250} />
          ) : null}
          <View style={styles.center}>
            <PlayBadge size={64} />
          </View>
        </View>
      )}
    </View>
  );
}

function Player({ url }: { url: string }) {
  const source = mediaSource(url);
  const player = useVideoPlayer(source ? { uri: source.uri, headers: source.headers } : null, (p) => {
    p.loop = false;
    p.muted = true;
    p.play();
  });
  return <VideoView player={player} style={styles.fill} contentFit="cover" nativeControls />;
}

const styles = StyleSheet.create({
  box: { width: '100%', aspectRatio: 4 / 5, overflow: 'hidden' },
  fill: { width: '100%', height: '100%' },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  badge: { alignItems: 'center', justifyContent: 'center' },
});
