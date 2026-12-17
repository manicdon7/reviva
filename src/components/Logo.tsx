import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { G, Path, Rect } from 'react-native-svg';
import { fonts, useTheme } from '@/theme';
import { stampPath } from './Stamp';
import { T } from './Text';

// The Reviva mark: a perforated postage stamp with a rising sun, tilted 6° like a stamp stuck on by
// hand. "Revive" is a new day; the perforated edge says "collectible". Drawn in a 64 × 64 artboard.
// Never straighten it, recolour the sun or add effects. Lilac dusk is the icon ground.

const PAPER = '#FBF7F2';
const PLUM = '#2A2238';
const SUN = '#FF9F7A';
const LILAC = '#CDBEFF';
/** The stamp inside the 64 artboard. */
const STAMP = stampPath(15, 13, 49, 51, 2.3, 5);

/** Hides decorative artwork from screen readers on every platform. */
function Decorative({ children }: { children: ReactNode }) {
  return (
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {children}
    </View>
  );
}

/** The stamp, sun and horizon, in the 64 artboard. */
function StampArt({ paper, sun, ink }: { paper: string; sun: string; ink: string }) {
  return (
    <G rotation={-6} origin="32, 32">
      <Path d={STAMP} fill={paper} />
      <Path d="M21 40A11 11 0 0 1 43 40Z" fill={sun} />
      <Rect x={19} y={42.5} width={26} height={3} rx={1.5} fill={ink} />
      <Rect x={30.5} y={19} width={3} height={5} rx={1.5} fill={sun} />
      <Rect x={20.5} y={23.5} width={3} height={5} rx={1.5} fill={sun} rotation={-45} origin="22, 26" />
      <Rect x={40.5} y={23.5} width={3} height={5} rx={1.5} fill={sun} rotation={45} origin="42, 26" />
    </G>
  );
}

/** The mark alone: the stamp on a transparent ground. `height` sets its size. */
export function Mark({ height = 40 }: { height?: number }) {
  return (
    <Decorative>
      <Svg width={height} height={height} viewBox="10 8 44 48">
        <StampArt paper="#FFFFFF" sun={SUN} ink={PLUM} />
      </Svg>
    </Decorative>
  );
}

/** The app icon: a paper stamp with a sunrise on a lilac squircle (dark: a peach stamp on plum). */
export function AppIcon({ size = 64 }: { size?: number }) {
  const { scheme } = useTheme();
  const dark = scheme === 'dark';
  return (
    <Decorative>
      <Svg width={size} height={size} viewBox="0 0 64 64">
        <Rect width={64} height={64} rx={14.3} fill={dark ? PLUM : LILAC} />
        <StampArt paper={dark ? '#FFC9B5' : PAPER} sun={dark ? PLUM : SUN} ink={PLUM} />
      </Svg>
    </Decorative>
  );
}

/** The app icon beside the lowercase "reviva" wordmark in Bricolage Grotesque ExtraBold. */
export function Wordmark({ size = 28 }: { size?: number }) {
  return (
    <View
      style={[styles.row, { gap: size * 0.32 }]}
      accessible
      accessibilityRole="header"
      accessibilityLabel="Reviva"
    >
      <AppIcon size={Math.round(size * 1.2)} />
      <T
        style={{
          fontFamily: fonts.display800,
          fontSize: size,
          lineHeight: size * 1.15,
          letterSpacing: -size * 0.035,
        }}
      >
        reviva
      </T>
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center' } });
