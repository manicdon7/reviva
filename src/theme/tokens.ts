// Reviva design tokens, copied from the Reviva design system (tokens.json v2).
// Keep this file in sync with the design system; do not invent new values here.

const light = {
  surface: '#f5f6fa',
  surfaceRaised: '#ffffff',
  surfaceSunk: '#e9ecf4',
  ink: '#0e1b3d',
  inkMuted: '#4a5878',
  line: '#dde1ec',
  lineStrong: '#76829f',
  brand: '#ff5a1f',
  onBrand: '#0e1b3d',
  brandHover: '#ff7a45',
  brandTint: '#ffe4d6',
  accentText: '#c2410c',
  deep: '#0e1b3d',
  onDeep: '#ffffff',
  lime: '#c8f23c',
  cyan: '#19c3e6',
  inkOnBright: '#0e1b3d',
  danger: '#c42b2b',
  focus: '#1d4ed8',
};

export type Colors = typeof light;

const dark: Colors = {
  surface: '#0b1226',
  surfaceRaised: '#141c36',
  surfaceSunk: '#080d1c',
  ink: '#f2f4fa',
  inkMuted: '#a4aecb',
  line: '#25305a',
  lineStrong: '#6f7da6',
  brand: '#ff5a1f',
  onBrand: '#0e1b3d',
  brandHover: '#ff7a45',
  brandTint: '#3b2a22',
  accentText: '#ff8a5c',
  deep: '#22327a',
  onDeep: '#ffffff',
  lime: '#c8f23c',
  cyan: '#19c3e6',
  inkOnBright: '#0e1b3d',
  danger: '#ff8a8a',
  focus: '#7fb0ff',
};

export const colors = { light, dark };

export const space = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 24, 6: 32, 7: 48, 8: 64 } as const;

export const radius = { sm: 8, md: 12, lg: 16, xl: 24, pill: 999 } as const;

// Font family names match the keys passed to useFonts() in src/app/_layout.tsx.
export const fonts = {
  display800: 'Archivo_800ExtraBold',
  display700: 'Archivo_700Bold',
  sans400: 'PublicSans_400Regular',
  sans500: 'PublicSans_500Medium',
  sans600: 'PublicSans_600SemiBold',
  sans700: 'PublicSans_700Bold',
} as const;

// letterSpacing in the design system is in em; React Native wants points, so multiply by fontSize.
export const type = {
  'display-xl': { fontFamily: fonts.display800, fontSize: 48, lineHeight: 52, letterSpacing: -0.96 },
  'display-lg': { fontFamily: fonts.display800, fontSize: 34, lineHeight: 38, letterSpacing: -0.51 },
  'display-md': { fontFamily: fonts.display700, fontSize: 24, lineHeight: 28, letterSpacing: -0.24 },
  title: { fontFamily: fonts.sans600, fontSize: 18, lineHeight: 26 },
  body: { fontFamily: fonts.sans400, fontSize: 16, lineHeight: 24 },
  'body-sm': { fontFamily: fonts.sans400, fontSize: 14, lineHeight: 20 },
  label: { fontFamily: fonts.sans600, fontSize: 13, lineHeight: 16, letterSpacing: 0.13 },
  caption: { fontFamily: fonts.sans500, fontSize: 12, lineHeight: 16 },
} as const;

export type TypeVariant = keyof typeof type;

export const shadows = {
  light: {
    card: {
      shadowColor: '#0e1b3d',
      shadowOpacity: 0.1,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: 4 },
      elevation: 4,
    },
    sheet: {
      shadowColor: '#0e1b3d',
      shadowOpacity: 0.18,
      shadowRadius: 32,
      shadowOffset: { width: 0, height: -8 },
      elevation: 12,
    },
  },
  dark: {
    card: {
      shadowColor: '#000000',
      shadowOpacity: 0.45,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: 4 },
      elevation: 4,
    },
    sheet: {
      shadowColor: '#000000',
      shadowOpacity: 0.6,
      shadowRadius: 32,
      shadowOffset: { width: 0, height: -8 },
      elevation: 12,
    },
  },
};

export const motion = { pressMs: 120, pressScale: 0.98 } as const;
