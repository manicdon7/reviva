// Reviva design tokens, from the "Reviva UI kit" design (Foundations board).
// Mostly black, white and grey, with one calm green. The kit is light only; the dark theme mirrors it.
// Every text, border and focus pair is contrast-checked in CI (npm run check:contrast).

const light = {
  /** Screens and cards. */
  surface: '#FFFFFF',
  surfaceRaised: '#FFFFFF',
  /** "Fill": search fields, secondary buttons, chips, date tiles. */
  surfaceSunk: '#F2F3F5',
  ink: '#14161A',
  // The kit's #6B7280 is 4.35:1 on the fill colour; this is the closest grey that passes 4.5:1.
  inkMuted: '#666D7A',
  /** "Hairline": dividers between rows. */
  line: '#E4E6EB',
  /** Borders of inputs and outline buttons. */
  lineStrong: '#8E939C',
  /** "Accent": the one primary action per screen, progress, story rings. */
  brand: '#17705D',
  onBrand: '#FFFFFF',
  brandHover: '#125C4C',
  /** "Accent soft": tags and selected states. */
  brandTint: '#E6F2EF',
  accentText: '#17705D',
  /** Inverse: the selected filter chip. */
  deep: '#14161A',
  onDeep: '#FFFFFF',
  avatar: '#E4E6EB',
  /** Labels laid over photos. */
  overlay: 'rgba(20,22,26,0.72)',
  danger: '#C42B2B',
  focus: '#17705D',
};

export type Colors = typeof light;

const dark: Colors = {
  surface: '#0F1113',
  surfaceRaised: '#17191D',
  surfaceSunk: '#202329',
  ink: '#F3F4F6',
  inkMuted: '#A1A7B3',
  line: '#2B2F36',
  lineStrong: '#7C8390',
  brand: '#3DBE98',
  onBrand: '#0F1113',
  brandHover: '#5ACCAA',
  brandTint: '#16332B',
  accentText: '#5ACCAA',
  deep: '#F3F4F6',
  onDeep: '#0F1113',
  avatar: '#2B2F36',
  overlay: 'rgba(0,0,0,0.66)',
  danger: '#FF8A8A',
  focus: '#5ACCAA',
};

export const colors = { light, dark };

export const space = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 24, 6: 32, 7: 48, 8: 64 } as const;

export const radius = { sm: 6, md: 10, lg: 12, xl: 16, pill: 999 } as const;

// Font family names match the keys passed to useFonts() in src/app/_layout.tsx.
export const fonts = {
  display800: 'Archivo_800ExtraBold',
  display700: 'Archivo_700Bold',
  sans400: 'PublicSans_400Regular',
  sans500: 'PublicSans_500Medium',
  sans600: 'PublicSans_600SemiBold',
  sans700: 'PublicSans_700Bold',
} as const;

// "Small and quiet, like a feed should be." letterSpacing is in points (em × size).
export const type = {
  'display-xl': { fontFamily: fonts.display800, fontSize: 40, lineHeight: 46, letterSpacing: -0.8 },
  'display-lg': { fontFamily: fonts.display800, fontSize: 24, lineHeight: 28, letterSpacing: -0.48 },
  'display-md': { fontFamily: fonts.display700, fontSize: 20, lineHeight: 26, letterSpacing: -0.2 },
  title: { fontFamily: fonts.display700, fontSize: 16, lineHeight: 21, letterSpacing: -0.16 },
  'body-strong': { fontFamily: fonts.sans600, fontSize: 15, lineHeight: 20 },
  body: { fontFamily: fonts.sans400, fontSize: 15, lineHeight: 21 },
  name: { fontFamily: fonts.sans700, fontSize: 14, lineHeight: 18 },
  'body-sm': { fontFamily: fonts.sans400, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: fonts.sans600, fontSize: 13, lineHeight: 16 },
  caption: { fontFamily: fonts.sans400, fontSize: 12, lineHeight: 16 },
  micro: { fontFamily: fonts.sans500, fontSize: 11, lineHeight: 16, letterSpacing: 0.22, textTransform: 'uppercase' },
} as const;

export type TypeVariant = keyof typeof type;

// The kit uses hairlines, not shadows. Only bottom sheets lift off the page.
export const shadows = {
  light: {
    sheet: {
      shadowColor: '#14161A',
      shadowOpacity: 0.16,
      shadowRadius: 24,
      shadowOffset: { width: 0, height: -6 },
      elevation: 12,
    },
  },
  dark: {
    sheet: {
      shadowColor: '#000000',
      shadowOpacity: 0.5,
      shadowRadius: 24,
      shadowOffset: { width: 0, height: -6 },
      elevation: 12,
    },
  },
};

export const motion = { pressMs: 120, pressScale: 0.98 } as const;
