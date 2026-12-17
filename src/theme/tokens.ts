// Reviva design tokens: "Ink & Marigold", built from the logo. Warm paper and deep ink carry the UI,
// primary buttons are solid ink, and golden-hour marigold is the one accent (streaks, progress, Respect,
// Quest done, the create button). The logo's lilac is the second highlight, and the lilac-to-marigold
// "dusk" gradient is kept for a few moments. Stamp tints colour the activity categories. Every value has a light and a dark
// version, and every text, border and focus pair is contrast-checked in CI (npm run check:contrast).

const light = {
  /** Paper: the screen background, a warm off-white like a passport page. */
  surface: '#FBFAF7',
  /** Cards, sheets, grouped list rows. */
  surfaceRaised: '#FFFFFF',
  /** Search fields, secondary buttons, segmented controls. */
  surfaceSunk: '#F2EFEA',
  /** Ink: text and icons. */
  ink: '#141217',
  /** Dates, places, captions. */
  inkMuted: '#66616D',
  /** Hairlines and card borders. */
  line: '#E8E4DD',
  /** Borders of inputs and outline buttons (3:1 on paper). */
  lineStrong: '#8C8692',
  /** The primary button: solid ink. */
  brand: '#141217',
  onBrand: '#FFFFFF',
  brandHover: '#2B2830',
  /** A soft marigold wash: selected chips, tags, menu tiles, unread rows. */
  brandTint: '#FFF1CC',
  /** Links and selected labels: deep amber. */
  accentText: '#8A5300',
  /** Inverse: the selected filter chip. */
  deep: '#141217',
  onDeep: '#FFFFFF',
  /** Initials avatars: a lilac wash, the logo's colour. */
  avatar: '#EEE9FF',
  /** Labels laid over photos. */
  overlay: 'rgba(20,18,23,0.6)',
  /** Danger as text. "dangerFill" is for icons and fills only. */
  danger: '#C81E2A',
  focus: '#B86E00',

  /** Lilac Dusk: the logo's squircle, and lilac in celebrations. */
  coralBold: '#CDBEFF',
  /** Marigold: the accent fill. Progress, Quest done, story rings, the create button. Ink on it. */
  coral: '#FFB51F',
  /** XP gold. Ink on it. */
  xpGold: '#FFC233',
  /** Text-safe XP colour on paper. */
  xpText: '#8A5300',
  /** Epic rarity: deep lilac. Fill or icon colour. */
  epic: '#7C5CFF',
  epicTint: '#F1EDFF',
  goldTint: '#FFF2D3',
  /** Labels on sun and gold fills: always ink, in both themes. */
  onCoral: '#141217',
  /** Icon-safe marigold (3:1 on paper): Respect given, streak flames. */
  respect: '#B86E00',
  /** Labels and icons on the dusk gradient: ink. */
  onGradient: '#141217',
  /** The dusk gradient, lilac to marigold, from the logo: level badge, profile banner, celebration. */
  gradA: '#CDBEFF',
  gradB: '#FFD7B0',
  gradC: '#FFB51F',
  /** Stamp and category tints. */
  mint: '#D9F2DE',
  peach: '#FFE2D3',
  sky: '#D9ECFA',
  lilac: '#E9E3FF',
  sunny: '#FFF0C7',
  /** Category icon colours, on their tint. */
  mintInk: '#1D7A43',
  peachInk: '#B4440A',
  skyInk: '#1764A8',
  lilacInk: '#5B3FD9',
  sunnyInk: '#8A5A00',
  /** States: icons and fills only. */
  success: '#1FA35C',
  warning: '#FF9500',
  dangerFill: '#E5373F',
};

export type Colors = typeof light;

const dark: Colors = {
  surface: '#0F0E11',
  surfaceRaised: '#1A181D',
  surfaceSunk: '#252229',
  ink: '#F6F3EE',
  inkMuted: '#A39DAA',
  line: '#2E2B33',
  lineStrong: '#6F6976',
  brand: '#F6F3EE',
  onBrand: '#141217',
  brandHover: '#FFFFFF',
  brandTint: '#33270A',
  accentText: '#FFC75A',
  deep: '#F6F3EE',
  onDeep: '#141217',
  avatar: '#262038',
  overlay: 'rgba(0,0,0,0.6)',
  danger: '#FF7B7B',
  focus: '#FFC23D',

  coralBold: '#CDBEFF',
  coral: '#FFB51F',
  xpGold: '#FFC233',
  xpText: '#FFC233',
  epic: '#A78BFA',
  epicTint: '#241D3D',
  goldTint: '#2E2410',
  onCoral: '#141217',
  respect: '#FFC23D',
  onGradient: '#141217',
  gradA: '#CDBEFF',
  gradB: '#FFD7B0',
  gradC: '#FFB51F',
  mint: '#132A1B',
  peach: '#33190C',
  sky: '#0F2333',
  lilac: '#221C3D',
  sunny: '#2E240A',
  mintInk: '#5CD08A',
  peachInk: '#FF9A62',
  skyInk: '#6CB6F5',
  lilacInk: '#B3A2FF',
  sunnyInk: '#F2C23E',
  success: '#34C26E',
  warning: '#FF9F0A',
  dangerFill: '#FF453A',
};

export const colors = { light, dark };

/** 4-point steps. Screen side margin is space[4] (16). */
export const space = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 24, 6: 32, 7: 48, 8: 64 } as const;

/** sm: chips and icon tiles; md: list groups and inputs; lg: quest cards and sheets; pill: buttons and XP bars. */
export const radius = { sm: 8, md: 12, lg: 18, xl: 24, pill: 999 } as const;

// Font family names match the keys passed to useFonts() in src/app/_layout.tsx.
// Instrument Sans for everything (headings in bold with tight tracking), and Instrument Serif italic only
// for brand moments: greetings, the sign-in line, celebrations. Numbers are Instrument Sans, tabular.
export const fonts = {
  display900: 'InstrumentSans_700Bold',
  display800: 'InstrumentSans_700Bold',
  display700: 'InstrumentSans_600SemiBold',
  display600: 'InstrumentSans_600SemiBold',
  /** Instrument Serif italic: brand moments only. */
  serif: 'InstrumentSerif_400Regular_Italic',
  /** Numbers: streaks, XP, levels and counts. */
  dots: 'InstrumentSans_700Bold',
  dotsBold: 'InstrumentSans_600SemiBold',
  sans400: 'InstrumentSans_400Regular',
  sans500: 'InstrumentSans_500Medium',
  sans600: 'InstrumentSans_600SemiBold',
  sans700: 'InstrumentSans_700Bold',
} as const;

// letterSpacing is in points (em × size). Headings are tight; text stays at its natural tracking.
export const type = {
  /** Big XP and level numbers. */
  'xp-numeral': {
    fontFamily: fonts.display800,
    fontSize: 40,
    lineHeight: 44,
    letterSpacing: -1.4,
    fontVariant: ['tabular-nums'],
  },
  /** The brand voice: Instrument Serif italic, for greetings and celebrations. */
  'display-serif': { fontFamily: fonts.serif, fontSize: 38, lineHeight: 42, letterSpacing: -0.6 },
  'display-xl': { fontFamily: fonts.display800, fontSize: 32, lineHeight: 38, letterSpacing: -1.1 },
  'display-lg': { fontFamily: fonts.display800, fontSize: 28, lineHeight: 34, letterSpacing: -0.9 },
  'display-md': { fontFamily: fonts.display800, fontSize: 22, lineHeight: 28, letterSpacing: -0.5 },
  title: { fontFamily: fonts.display700, fontSize: 18, lineHeight: 24, letterSpacing: -0.3 },
  /** Small stats and counts, tabular. */
  dots: { fontFamily: fonts.dots, fontSize: 18, lineHeight: 22, letterSpacing: -0.3, fontVariant: ['tabular-nums'] },
  'body-strong': { fontFamily: fonts.sans600, fontSize: 16, lineHeight: 22 },
  body: { fontFamily: fonts.sans400, fontSize: 16, lineHeight: 23 },
  name: { fontFamily: fonts.sans600, fontSize: 15, lineHeight: 20 },
  'body-sm': { fontFamily: fonts.sans400, fontSize: 14, lineHeight: 20 },
  label: { fontFamily: fonts.sans600, fontSize: 13, lineHeight: 17 },
  caption: { fontFamily: fonts.sans500, fontSize: 12.5, lineHeight: 17 },
  micro: { fontFamily: fonts.sans600, fontSize: 11, lineHeight: 15, letterSpacing: 0.6, textTransform: 'uppercase' },
} as const;

export type TypeVariant = keyof typeof type;

// One shadow, "shadow-card", for cards in the light theme; dark separates with surface-card instead.
export const shadows = {
  light: {
    card: {
      shadowColor: '#141217',
      shadowOpacity: 0.06,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: 4 },
      elevation: 2,
    },
    sheet: {
      shadowColor: '#141217',
      shadowOpacity: 0.14,
      shadowRadius: 24,
      shadowOffset: { width: 0, height: -6 },
      elevation: 12,
    },
  },
  dark: {
    card: {
      shadowColor: '#000000',
      shadowOpacity: 0,
      shadowRadius: 0,
      shadowOffset: { width: 0, height: 0 },
      elevation: 0,
    },
    sheet: {
      shadowColor: '#000000',
      shadowOpacity: 0.5,
      shadowRadius: 24,
      shadowOffset: { width: 0, height: -6 },
      elevation: 12,
    },
  },
};

/** Springs and durations, so every screen moves the same way. */
export const motion = {
  pressMs: 120,
  pressScale: 0.96,
  /** Screen content rising in. */
  enterMs: 380,
  enterDistance: 14,
  /** Delay between items in a staggered list. */
  staggerMs: 55,
  /** A soft, bouncy spring for pops (badges, checks, the tab indicator). */
  spring: { damping: 14, stiffness: 180, mass: 1 },
} as const;

export type Category = 'outdoor' | 'food' | 'fitness' | 'culture' | 'chill';
export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

/** Category tile colour: a tint for the tile, and the matching icon colour for that tint. */
export const categoryColor: Record<Category, keyof Colors> = {
  outdoor: 'mint',
  food: 'peach',
  fitness: 'sky',
  culture: 'lilac',
  chill: 'sunny',
};
export const categoryInk: Record<Category, keyof Colors> = {
  outdoor: 'mintInk',
  food: 'peachInk',
  fitness: 'skyInk',
  culture: 'lilacInk',
  chill: 'sunnyInk',
};

export const categoryLabel: Record<Category, string> = {
  outdoor: 'Outdoor',
  food: 'Food',
  fitness: 'Fitness',
  culture: 'Culture',
  chill: 'Chill',
};

export const rarityLabel: Record<Rarity, string> = {
  common: 'Common',
  rare: 'Rare',
  epic: 'Epic',
  legendary: 'Legendary',
};
