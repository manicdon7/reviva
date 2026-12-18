import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { G, Path, Rect } from 'react-native-svg';
import { fonts } from '@/theme';
import { stampPath } from './Stamp';
import { T } from './Text';

// The Reviva mark: a perforated postage stamp with a sunrise on an ink tile. "Revive" is a new day; the
// perforated edge says "collectible". Big perforations, a solid marigold sun with three short rays and a
// full-width horizon, so it still reads at 16 px. Drawn in a 64 × 64 artboard. Same drawing as
// Loader.tsx and scripts/make-icons.mjs. Never tilt it, recolour it or add effects.

export const LOGO = { ink: '#141217', paper: '#FBFAF7', sun: '#FFB51F' } as const;
/** The stamp inside the 64 artboard. */
export const LOGO_STAMP = stampPath(13, 12, 51, 52, 3, 4);
/** The three rays, rotated about the sun's centre (32, 40). */
export const LOGO_RAYS = [-50, 0, 50] as const;

/** Hides decorative artwork from screen readers on every platform. */
function Decorative({ children }: { children: ReactNode }) {
  return (
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {children}
    </View>
  );
}

/** The stamp, rays, sun and horizon, in the 64 artboard. */
function StampArt({ outline }: { outline?: boolean }) {
  return (
    <G>
      <Path
        d={LOGO_STAMP}
        fill={LOGO.paper}
        stroke={outline ? LOGO.ink : undefined}
        strokeWidth={outline ? 2 : undefined}
        strokeLinejoin="round"
      />
      {LOGO_RAYS.map((r) => (
        <Rect key={r} x={30.2} y={21.5} width={3.6} height={5} rx={1.8} fill={LOGO.sun} rotation={r} origin="32, 40" />
      ))}
      <Path d="M21 40A11 11 0 0 1 43 40Z" fill={LOGO.sun} />
      <Rect x={17} y={40} width={30} height={5} rx={1} fill={LOGO.ink} />
    </G>
  );
}

/** The mark alone: the stamp (with an ink edge) on a transparent ground. `height` sets its size. */
export function Mark({ height = 40 }: { height?: number }) {
  return (
    <Decorative>
      <Svg width={height} height={height} viewBox="10 9 44 46">
        <StampArt outline />
      </Svg>
    </Decorative>
  );
}

/** The app icon: a paper stamp with a marigold sunrise on an ink tile, the same in light and dark. */
export function AppIcon({ size = 64 }: { size?: number }) {
  return (
    <Decorative>
      <Svg width={size} height={size} viewBox="0 0 64 64">
        <Rect width={64} height={64} rx={14.3} fill={LOGO.ink} />
        <StampArt />
      </Svg>
    </Decorative>
  );
}

/** The app icon beside the lowercase "reviva" wordmark in Instrument Sans Bold. */
export function Wordmark({ size = 28 }: { size?: number }) {
  return (
    <View style={[styles.row, { gap: size * 0.32 }]} accessible accessibilityRole="header" accessibilityLabel="Reviva">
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
