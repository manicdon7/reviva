import { StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { activityIcon } from '@/lib/activities';
import { categoryOf } from '@/lib/gamify';
import { categoryColor, categoryInk, useTheme } from '@/theme';
import { Icon } from './Icon';
import { T } from './Text';

/**
 * A perforated rectangle: concave half-circle "bites" along every edge, like a postage stamp.
 * `n` bites per side, radius `r`, inside the box (x0, y0)–(x1, y1).
 */
export function stampPath(x0: number, y0: number, x1: number, y1: number, r: number, n: number) {
  const sw = (x1 - x0) / n;
  const sh = (y1 - y0) / n;
  const f = (v: number) => Number(v.toFixed(2));
  let d = `M${x0} ${y0}`;
  for (let i = 0; i < n; i++) {
    const cx = x0 + sw * (i + 0.5);
    d += `L${f(cx - r)} ${y0}A${r} ${r} 0 0 0 ${f(cx + r)} ${y0}`;
  }
  d += `L${x1} ${y0}`;
  for (let i = 0; i < n; i++) {
    const cy = y0 + sh * (i + 0.5);
    d += `L${x1} ${f(cy - r)}A${r} ${r} 0 0 0 ${x1} ${f(cy + r)}`;
  }
  d += `L${x1} ${y1}`;
  for (let i = 0; i < n; i++) {
    const cx = x1 - sw * (i + 0.5);
    d += `L${f(cx + r)} ${y1}A${r} ${r} 0 0 0 ${f(cx - r)} ${y1}`;
  }
  d += `L${x0} ${y1}`;
  for (let i = 0; i < n; i++) {
    const cy = y1 - sh * (i + 0.5);
    d += `L${x0} ${f(cy + r)}A${r} ${r} 0 0 0 ${x0} ${f(cy - r)}`;
  }
  return d + 'Z';
}

const EDGE = stampPath(3, 3, 61, 61, 2.4, 7);

/** A small stable tilt per stamp, so a grid looks hand-stuck without jumping between renders. */
export function tiltFor(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return ((Math.abs(h) % 9) - 4) * 1; // -4° … 4°
}

/**
 * A quest stamp: a white perforated edge around the activity's tint, with its duotone icon in the matching colour.
 * Pass `empty` for a dashed slot still to be earned.
 */
export function Stamp({
  activity,
  size = 64,
  tilt = 0,
  empty,
  label,
}: {
  activity?: string;
  size?: number;
  tilt?: number;
  empty?: boolean;
  label?: string;
}) {
  const { c, scheme } = useTheme();
  if (empty || !activity) {
    return (
      <View
        accessibilityLabel={label ?? 'Stamp still to earn'}
        style={[
          styles.empty,
          { width: size * 0.88, height: size * 0.88, margin: size * 0.06, borderColor: c.lineStrong, opacity: 0.55 },
        ]}
      />
    );
  }
  const fill = c[categoryColor[categoryOf(activity)]];
  return (
    <View
      accessible={!!label}
      accessibilityLabel={label}
      style={{ width: size, height: size, transform: [{ rotate: `${tilt}deg` }] }}
    >
      <Svg width={size} height={size} viewBox="0 0 64 64" style={StyleSheet.absoluteFill}>
        <Path d={EDGE} fill={scheme === 'dark' ? c.surfaceSunk : '#FFFFFF'} stroke={c.line} strokeWidth={0.6} />
        <Rect x={8} y={8} width={48} height={48} rx={3} fill={fill} />
      </Svg>
      <View style={styles.icon} pointerEvents="none">
        <Icon
          name={activityIcon(activity)}
          size={Math.round(size * 0.4)}
          color={categoryInk[categoryOf(activity)]}
          weight="duotone"
        />
      </View>
    </View>
  );
}

/** A stamp with its caption under it, for the passport grid. */
export function CaptionedStamp({ activity, title, size = 92 }: { activity: string; title: string; size?: number }) {
  return (
    <View style={styles.captioned}>
      <Stamp activity={activity} size={size} tilt={tiltFor(title)} label={`${title} stamp`} />
      <T v="label" numberOfLines={2} style={styles.caption}>
        {title}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { borderWidth: 2, borderStyle: 'dashed', borderRadius: 6 },
  icon: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  captioned: { alignItems: 'center', gap: 6 },
  caption: { textAlign: 'center', fontSize: 12, lineHeight: 15 },
});
