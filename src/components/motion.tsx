import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Pressable,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { motion } from '@/theme';

// Motion primitives built on React Native's Animated (native driver where it can be). Everything here
// respects Reduce Motion: things appear where they end up, and nothing loops.

let reduceNow = false;
AccessibilityInfo.isReduceMotionEnabled()
  .then((r) => (reduceNow = r))
  .catch(() => {});

/** True while the person has Reduce Motion on. Updates live. */
export function useReduceMotion() {
  const [reduce, setReduce] = useState(reduceNow);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((r) => {
        reduceNow = r;
        if (live) setReduce(r);
      })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (r) => {
      reduceNow = r;
      setReduce(r);
    });
    return () => {
      live = false;
      sub.remove();
    };
  }, []);
  return reduce;
}

/** Fades in and rises a few points on mount. `index` staggers items in a list. */
export function FadeIn({
  children,
  index = 0,
  delay = 0,
  distance = motion.enterDistance,
  style,
}: {
  children: ReactNode;
  index?: number;
  delay?: number;
  distance?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const [v] = useState(() => new Animated.Value(reduceNow ? 1 : 0));
  useEffect(() => {
    if (reduceNow) return v.setValue(1);
    Animated.timing(v, {
      toValue: 1,
      duration: motion.enterMs,
      delay: delay + Math.min(index, 8) * motion.staggerMs,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [v, index, delay]);
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: v,
          transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/** Springs from small to full size when it mounts, and again whenever `trigger` changes. */
export function Pop({
  children,
  trigger,
  from = 0.4,
  delay = 0,
  appear = true,
  style,
}: {
  children: ReactNode;
  trigger?: unknown;
  from?: number;
  delay?: number;
  /** False: show at full size on mount and pop only when `trigger` changes. */
  appear?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const [v] = useState(() => new Animated.Value(reduceNow || !appear ? 1 : from));
  const first = useRef(true);
  useEffect(() => {
    if (reduceNow) return v.setValue(1);
    const mounting = first.current;
    first.current = false;
    if (mounting && !appear) return;
    if (!mounting) v.setValue(from);
    Animated.sequence([
      Animated.delay(delay),
      Animated.spring(v, { toValue: 1, ...motion.spring, useNativeDriver: true }),
    ]).start();
  }, [v, trigger, from, delay, appear]);
  return <Animated.View style={[style, { transform: [{ scale: v }] }]}>{children}</Animated.View>;
}

/** A gentle up-and-down float, for illustrations. Still with Reduce Motion. */
export function Float({
  children,
  distance = 5,
  duration = 2400,
  delay = 0,
  style,
}: {
  children: ReactNode;
  distance?: number;
  duration?: number;
  delay?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const reduce = useReduceMotion();
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduce) {
      v.setValue(0);
      return;
    }
    const half = { duration: duration / 2, easing: Easing.inOut(Easing.sin), useNativeDriver: true };
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(v, { toValue: 1, ...half }),
        Animated.timing(v, { toValue: 0, ...half }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v, reduce, duration, delay]);
  return (
    <Animated.View
      style={[
        style,
        { transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -distance] }) }] },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/**
 * A Pressable that squashes softly under the finger and springs back. Drop-in for Pressable when the
 * whole thing should feel physical (cards, tiles, big buttons).
 */
export function Squish({
  children,
  style,
  outerStyle,
  scaleTo = motion.pressScale,
  onPressIn,
  onPressOut,
  ...rest
}: Omit<PressableProps, 'style' | 'children'> & {
  children: ReactNode;
  /** Applied to the moving view: looks and inner layout. */
  style?: StyleProp<ViewStyle>;
  /** Applied to the touch target: how it sits in its parent (flex, margins). */
  outerStyle?: StyleProp<ViewStyle>;
  scaleTo?: number;
}) {
  const [v] = useState(() => new Animated.Value(1));
  const to = (value: number) => {
    if (reduceNow) return;
    Animated.spring(v, { toValue: value, damping: 15, stiffness: 320, mass: 0.6, useNativeDriver: true }).start();
  };
  return (
    <Pressable
      {...rest}
      style={outerStyle}
      onPressIn={(e: GestureResponderEvent) => {
        to(scaleTo);
        onPressIn?.(e);
      }}
      onPressOut={(e: GestureResponderEvent) => {
        to(1);
        onPressOut?.(e);
      }}
    >
      <Animated.View style={[style, { transform: [{ scale: v }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

/** A number that counts up to its value (from `from` the first time). Shows it at once with Reduce Motion. */
export function useCountUp(target: number, { duration = 900, delay = 0, from = 0 } = {}) {
  const [shown, setShown] = useState(reduceNow ? target : from);
  // Later changes count on from the number already showing, not from zero.
  const last = useRef(from);
  useEffect(() => {
    if (reduceNow) return;
    const v = new Animated.Value(last.current);
    last.current = target;
    const id = v.addListener(({ value }) => setShown(Math.round(value)));
    Animated.timing(v, {
      toValue: target,
      duration,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
    return () => {
      v.removeListener(id);
      v.stopAnimation();
    };
  }, [target, duration, delay, from]);
  return reduceNow ? target : shown;
}
