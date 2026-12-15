// Reviva design tokens. This is the source of truth for the app's look.

// "Volt" palette: electric violet and volt lime on deep ink, with hot orange for streaks.
// Every text and control pair is checked for contrast (4.5:1 text, 3:1 borders and focus) in both themes.
const light = {
  surface: '#F7F4FF',
  surfaceRaised: '#FFFFFF',
  surfaceSunk: '#ECE6FF',
  ink: '#150B3A',
  inkMuted: '#4A3F78',
  line: '#DDD4FA',
  lineStrong: '#7466A8',
  brand: '#6A2CFF',
  onBrand: '#FFFFFF',
  brandHover: '#5516E0',
  brandTint: '#E8DFFF',
  accentText: '#5B21E6',
  deep: '#150B3A',
  onDeep: '#FFFFFF',
  hot: '#FF7A1A',
  onHot: '#150B3A',
  lime: '#C6FF3D',
  cyan: '#27D3F0',
  inkOnBright: '#150B3A',
  danger: '#C8123F',
  focus: '#0B57FF',
};

export type Colors = typeof light;

const dark: Colors = {
  surface: '#0F0828',
  surfaceRaised: '#1B1244',
  surfaceSunk: '#0A051C',
  ink: '#F6F2FF',
  inkMuted: '#BDB3E6',
  line: '#31256A',
  lineStrong: '#8C7DCB',
  brand: '#9D78FF',
  onBrand: '#0F0828',
  brandHover: '#B79BFF',
  brandTint: '#2D1F6E',
  accentText: '#BCA3FF',
  deep: '#2A1B6B',
  onDeep: '#FFFFFF',
  hot: '#FF8A2E',
  onHot: '#150B3A',
  lime: '#C6FF3D',
  cyan: '#27D3F0',
  inkOnBright: '#150B3A',
  danger: '#FF8FA8',
  focus: '#8DB5FF',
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
