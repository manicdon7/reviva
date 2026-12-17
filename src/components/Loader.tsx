import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { space, useTheme } from '@/theme';
import { useReduceMotion } from './motion';
import { stampPath } from './Stamp';
import { T } from './Text';

// The loading animation, built from the logo: the stamp lands with a soft thunk, the sun rises over the
// horizon, the three rays pop in one by one, it holds, and starts again. The same drawing as Logo.tsx
// and scripts/make-loader-gif.mjs (the README's GIF). With Reduce Motion it is the still logo.

const PAPER = '#FBF7F2';
const PLUM = '#2A2238';
const SUN = '#FF9F7A';
const LILAC = '#CDBEFF';
const STAMP = stampPath(15, 13, 49, 51, 2.3, 5);
const HORIZON = 42.5; // top of the horizon bar, in the 64 artboard
const CYCLE = 2600;

/** 0→1 over [a, b] of the cycle (in ms), clamped. */
const span = (t: Animated.Value, a: number, b: number, from = 0, to = 1) =>
  t.interpolate({ inputRange: [0, a / CYCLE, b / CYCLE, 1], outputRange: [from, from, to, to] });

export function StampLoader({ size = 96, ground = true }: { size?: number; ground?: boolean }) {
  const { scheme } = useTheme();
  const reduce = useReduceMotion();
  const [t] = useState(() => new Animated.Value(reduce ? 0.7 : 0));
  const k = size / 64;
  const dark = scheme === 'dark' && ground;
  const paper = dark ? '#FFC9B5' : PAPER;
  const sun = dark ? PLUM : SUN;

  useEffect(() => {
    if (reduce) {
      t.setValue(0.7);
      return;
    }
    const loop = Animated.loop(
      Animated.timing(t, { toValue: 1, duration: CYCLE, easing: Easing.linear, useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [t, reduce]);

  // Stamp: drops in from 1.35× with a small overshoot, fades out at the end of the cycle.
  const scale = t.interpolate({
    inputRange: [0, 0.08, 0.15, 0.2, 1],
    outputRange: [1.35, 0.94, 1.03, 1, 1],
  });
  const opacity = t.interpolate({ inputRange: [0, 0.06, 0.9, 1], outputRange: [0, 1, 1, 0] });
  // Sun rises from behind the horizon.
  const rise = span(t, 450, 1050, 14 * k, 0);
  const ray = (i: number) => span(t, 1050 + i * 130, 1200 + i * 130);

  return (
    <View style={{ width: size, height: size }} accessible accessibilityRole="progressbar" accessibilityLabel="Loading">
      {ground ? (
        <Svg width={size} height={size} viewBox="0 0 64 64" style={StyleSheet.absoluteFill}>
          <Rect width={64} height={64} rx={14.3} fill={dark ? PLUM : LILAC} />
        </Svg>
      ) : null}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity, transform: [{ scale }, { rotate: '-6deg' }] }]}>
        <Svg width={size} height={size} viewBox="0 0 64 64" style={StyleSheet.absoluteFill}>
          <Path d={STAMP} fill={paper} />
        </Svg>
        {/* The sun, clipped at the horizon so it rises from behind it. */}
        <View style={[styles.clip, { height: HORIZON * k }]}>
          <Animated.View style={{ transform: [{ translateY: rise }] }}>
            <Svg width={size} height={size} viewBox="0 0 64 64">
              <Path d="M21 40A11 11 0 0 1 43 40Z" fill={sun} />
            </Svg>
          </Animated.View>
        </View>
        {[
          { x: 30.5, y: 19, r: 0, ox: 32, oy: 21.5 },
          { x: 20.5, y: 23.5, r: -45, ox: 22, oy: 26 },
          { x: 40.5, y: 23.5, r: 45, ox: 42, oy: 26 },
        ].map((r, i) => (
          <Animated.View key={i} style={[StyleSheet.absoluteFill, { opacity: ray([1, 0, 2][i]) }]}>
            <Svg width={size} height={size} viewBox="0 0 64 64">
              <Rect
                x={r.x}
                y={r.y}
                width={3}
                height={5}
                rx={1.5}
                fill={sun}
                rotation={r.r}
                origin={`${r.ox}, ${r.oy}`}
              />
            </Svg>
          </Animated.View>
        ))}
        <Svg width={size} height={size} viewBox="0 0 64 64" style={StyleSheet.absoluteFill}>
          <Rect x={19} y={HORIZON} width={26} height={3} rx={1.5} fill={PLUM} />
        </Svg>
      </Animated.View>
    </View>
  );
}

/** A centred loader for a whole screen or a section that is still loading. */
export function Loading({ label, size = 84 }: { label?: string; size?: number }) {
  return (
    <View style={styles.center}>
      <StampLoader size={size} />
      {label ? (
        <T v="body-sm" color="inkMuted">
          {label}
        </T>
      ) : null}
    </View>
  );
}

/**
 * The first screen while the app signs in, on the same lilac as the native splash and with the stamp
 * at the same size, so the static splash turns into the animation without a jump. Free hosting can
 * take a while to wake, so after a few seconds it says so.
 */
export function BootScreen() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(id);
  }, []);
  return (
    <View style={[styles.boot, { backgroundColor: LILAC }]}>
      <StampLoader size={132} ground={false} />
      <T v="body-sm" style={[styles.bootText, { color: PLUM, opacity: slow ? 0.8 : 0 }]}>
        Waking up the server. One moment.
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { position: 'absolute', left: 0, top: 0, right: 0, overflow: 'hidden' },
  center: { alignItems: 'center', justifyContent: 'center', gap: space[3], paddingVertical: space[8] },
  boot: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  bootText: { position: 'absolute', bottom: 96, textAlign: 'center' },
});
