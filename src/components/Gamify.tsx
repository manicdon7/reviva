import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { categoryOf, levelFor, rarityOf } from '@/lib/gamify';
import { activityIcon } from '@/lib/activities';
import {
  categoryColor,
  categoryInk,
  categoryLabel,
  rarityLabel,
  radius,
  space,
  useTheme,
  type Colors,
  type Rarity,
} from '@/theme';
import { Gradient } from './Gradient';
import { Icon } from './Icon';
import { Pop, useCountUp, useReduceMotion } from './motion';
import { T } from './Text';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** A ring that fills to `progress` (0–1) in sun. Children sit in the middle. */
export function ProgressRing({
  progress,
  size = 76,
  stroke = 8,
  color = 'coral',
  children,
  label,
}: {
  progress: number;
  size?: number;
  stroke?: number;
  color?: keyof Colors;
  children?: ReactNode;
  label?: string;
}) {
  const { c } = useTheme();
  const reduce = useReduceMotion();
  const r = (size - stroke) / 2;
  const length = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, progress));
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduce) return v.setValue(clamped);
    Animated.timing(v, {
      toValue: clamped,
      duration: 900,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [v, clamped, reduce]);
  return (
    <View
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
      accessible={!!label}
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
    >
      <Svg width={size} height={size} style={[StyleSheet.absoluteFill, { transform: [{ rotate: '-90deg' }] }]}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.line} strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={c[color]}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${length} ${length}`}
          strokeDashoffset={v.interpolate({ inputRange: [0, 1], outputRange: [length, 0] })}
        />
      </Svg>
      {children}
    </View>
  );
}

/** A pill-shaped XP bar: sun on a soft track. Animates from `from` (0–1) to `progress`. */
export function XPBar({
  progress,
  from = 0,
  height = 10,
  style,
  delay = 0,
}: {
  progress: number;
  from?: number;
  height?: number;
  style?: StyleProp<ViewStyle>;
  delay?: number;
}) {
  const { c } = useTheme();
  const reduce = useReduceMotion();
  const target = Math.max(0, Math.min(1, progress));
  const [v] = useState(() => new Animated.Value(reduce ? target : from));
  useEffect(() => {
    if (reduce) return v.setValue(target);
    Animated.timing(v, {
      toValue: target,
      duration: 1000,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [v, target, reduce, delay]);
  return (
    <View style={[{ height, borderRadius: radius.pill, backgroundColor: c.surfaceSunk, overflow: 'hidden' }, style]}>
      <Animated.View
        style={{
          height: '100%',
          borderRadius: radius.pill,
          overflow: 'hidden',
          width: v.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
        }}
      >
        <View style={[StyleSheet.absoluteFill, { backgroundColor: c.coral }]} />
      </Animated.View>
    </View>
  );
}

/** Level, title and an XP bar toward the next level. */
export function LevelCard({ xp, compact }: { xp: number; compact?: boolean }) {
  const { c, shadow } = useTheme();
  const lv = levelFor(xp);
  const shown = useCountUp(xp, { duration: 1100 });
  return (
    <View
      style={[styles.levelCard, shadow.card, { backgroundColor: c.surfaceRaised, borderColor: c.line }]}
      accessible
      accessibilityLabel={`Level ${lv.level}, ${lv.title}. ${xp} XP. ${lv.toNext} XP to level ${lv.level + 1}.`}
    >
      <View style={styles.levelRow}>
        <Pop>
          <Gradient style={styles.levelBadge}>
            <T v="micro" color="onGradient" style={styles.levelWord}>
              Level
            </T>
            <T v="xp-numeral" color="onGradient" style={styles.levelNum}>
              {String(lv.level)}
            </T>
          </Gradient>
        </Pop>
        <View style={styles.flex}>
          <T v="title">{lv.title}</T>
          <T v="body-sm" color="inkMuted">
            <T v="body-strong" color="xpText">{`${shown} XP`}</T>
            {compact ? '' : ` · ${lv.toNext} to level ${lv.level + 1}`}
          </T>
        </View>
      </View>
      <XPBar progress={lv.progress} delay={200} />
    </View>
  );
}

/** "+40 XP" in a gold wash. */
export function XPChip({ xp, size = 'md' }: { xp: number; size?: 'sm' | 'md' }) {
  const { c } = useTheme();
  return (
    <View
      style={[styles.chip, size === 'sm' && styles.chipSm, { backgroundColor: c.goldTint }]}
      accessible
      accessibilityLabel={`${xp} XP`}
    >
      <Icon name="zap" size={size === 'sm' ? 12 : 14} color="xpText" />
      <T v="label" color="xpText" style={size === 'sm' && styles.small}>{`+${xp} XP`}</T>
    </View>
  );
}

const RARITY_COLOR: Record<Rarity, keyof Colors> = {
  common: 'inkMuted',
  rare: 'skyInk',
  epic: 'epic',
  legendary: 'xpGold',
};

/** Rarity: a coloured dot and its name, so colour is never the only signal. */
export function RarityChip({ xp }: { xp: number }) {
  const { c } = useTheme();
  const rarity = rarityOf(xp);
  return (
    <View style={[styles.chip, styles.chipSm, { backgroundColor: c.surfaceSunk }]}>
      <View style={[styles.dot, { backgroundColor: c[RARITY_COLOR[rarity]] }]} />
      <T v="label" style={styles.small}>
        {rarityLabel[rarity]}
      </T>
    </View>
  );
}

/** The activity's duotone icon on its category tint. */
export function CategoryTile({ activity, size = 44, muted }: { activity: string; size?: number; muted?: boolean }) {
  const { c } = useTheme();
  const cat = categoryOf(activity);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size >= 44 ? radius.md : radius.sm,
        backgroundColor: muted ? c.surfaceSunk : c[categoryColor[cat]],
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon
        name={activityIcon(activity)}
        size={Math.round(size * 0.54)}
        color={muted ? 'inkMuted' : categoryInk[cat]}
        weight="duotone"
      />
    </View>
  );
}

/** Category name on its tint, e.g. "Outdoor". `onPhoto`: a solid paper chip with ink text, readable on any photo. */
export function CategoryChip({ activity, onPhoto }: { activity: string; onPhoto?: boolean }) {
  const { c } = useTheme();
  const cat = categoryOf(activity);
  return (
    <View
      style={[
        styles.chip,
        styles.chipSm,
        onPhoto ? [styles.photoChip, { backgroundColor: c.surfaceRaised }] : { backgroundColor: c[categoryColor[cat]] },
      ]}
    >
      <Icon name={activityIcon(activity)} size={14} color={categoryInk[cat]} weight="bold" />
      <T v="label" color={onPhoto ? 'ink' : categoryInk[cat]} style={styles.small}>
        {categoryLabel[cat]}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  photoChip: { minHeight: 26, paddingHorizontal: 10 },
  levelCard: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth * 2, padding: space[4], gap: space[3] },
  levelRow: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  levelBadge: {
    width: 64,
    height: 64,
    borderRadius: radius.md + 4,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-4deg' }],
  },
  levelWord: { fontSize: 9, lineHeight: 11, marginBottom: -4 },
  levelNum: { fontSize: 32, lineHeight: 36 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    minHeight: 26,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
  },
  chipSm: { minHeight: 22, paddingHorizontal: 8 },
  small: { fontSize: 12, lineHeight: 15 },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
