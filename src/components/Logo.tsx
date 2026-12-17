import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { fonts, useTheme } from '@/theme';
import { T } from './Text';

// The Reviva mark: a quest marker, a bold slanted "!" with a gold dot. Drawn exactly as the design
// system's reviva-mark.svg and reviva-app-icon.svg. Never straighten the slant, recolour the dot,
// outline the mark or add a gradient. coral-bold is for the logo only.

/** The "!" stroke, in the 64 × 64 artboard. Drawn with a 4 pt round-joined stroke of its own colour. */
const BAR = 'M31 11H42L36 40H28Z';
/** The mark's own box inside the artboard (from reviva-mark.svg): 36 wide, 56 tall. */
const MARK_BOX = { x: 14, y: 4, w: 36, h: 56 };

/** Hides decorative artwork from screen readers on every platform. */
function Decorative({ children }: { children: ReactNode }) {
  return (
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {children}
    </View>
  );
}

function Marker({ bar, dot }: { bar: string; dot: string }) {
  return (
    <>
      <Path d={BAR} fill={bar} stroke={bar} strokeWidth={4} strokeLinejoin="round" />
      <Circle cx={29.5} cy={51} r={6} fill={dot} />
    </>
  );
}

/** The mark alone on a transparent ground: coral-bold "!" and an xp-gold dot. `height` sets its size. */
export function Mark({ height = 40 }: { height?: number }) {
  const { c } = useTheme();
  const width = (height * MARK_BOX.w) / MARK_BOX.h;
  return (
    <Decorative>
      <Svg width={width} height={height} viewBox={`${MARK_BOX.x} ${MARK_BOX.y} ${MARK_BOX.w} ${MARK_BOX.h}`}>
        <Marker bar={c.coralBold} dot={c.xpGold} />
      </Svg>
    </Decorative>
  );
}

/** The app icon: white "!" and a sunny dot on a coral-bold squircle (dark: coral-bold "!" and gold dot on ink). */
export function AppIcon({ size = 64 }: { size?: number }) {
  const { scheme } = useTheme();
  const dark = scheme === 'dark';
  return (
    <Decorative>
      <Svg width={size} height={size} viewBox="0 0 64 64">
        <Rect width={64} height={64} rx={14.3} fill={dark ? '#1C1B22' : '#FF5A36'} />
        <Marker bar={dark ? '#FF5A36' : '#FFFFFF'} dot={dark ? '#FFC93D' : '#FFE58A'} />
      </Svg>
    </Decorative>
  );
}

/**
 * The mark to the left of the lowercase "reviva" wordmark (weight 800, -2% tracking, in ink). Per the
 * brand book the mark spans the wordmark's cap height plus descender, with a gap of half its width.
 */
export function Wordmark({ size = 28 }: { size?: number }) {
  // Nunito's cap height is about 0.705 em and its descender about 0.25 em.
  const markHeight = size * 0.955;
  const markWidth = (markHeight * MARK_BOX.w) / MARK_BOX.h;
  return (
    <View
      style={[styles.row, { gap: markWidth / 2 }]}
      accessible
      accessibilityRole="header"
      accessibilityLabel="Reviva"
    >
      <Mark height={markHeight} />
      <T
        style={{
          fontFamily: fonts.display800,
          fontSize: size,
          lineHeight: size * 1.2,
          letterSpacing: -size * 0.02,
        }}
      >
        reviva
      </T>
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center' } });
