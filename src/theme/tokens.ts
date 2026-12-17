// Reviva design tokens, from the Reviva design system (tokens.json and the brand book).
// Warm pastels for the brand and quest categories, iOS system colours for states, a warm cream
// surface instead of grey. Every value has a light and a dark version.
// Every text, border and focus pair is contrast-checked in CI (npm run check:contrast).

const light = {
  /** "surface": the app background, a warm cream. */
  surface: '#FFF8F3',
  /** "surface-card": cards, sheets, grouped list rows. */
  surfaceRaised: '#FFFFFF',
  /** Search fields, secondary fills, date tiles: a step darker than the cream. */
  surfaceSunk: '#F6EDE6',
  /** "ink": text and icons on every surface and category tile. */
  ink: '#1C1B22',
  /** "ink-muted": dates, places, captions. */
  inkMuted: '#5E5B66',
  /** "hairline": dividers and card borders. */
  line: '#ECE4DD',
  /** Borders of inputs and outline buttons (3:1 on the cream). */
  lineStrong: '#8E8790',
  /** "coral-deep": primary buttons and links. */
  brand: '#B8401C',
  /** "on-coral-deep". */
  onBrand: '#FFFFFF',
  brandHover: '#9A3414',
  /** A soft coral wash: tags and selected states. */
  brandTint: '#FFE7DC',
  accentText: '#B8401C',
  /** Inverse: the selected filter chip. */
  deep: '#1C1B22',
  onDeep: '#FFF8F3',
  avatar: '#ECE4DD',
  /** Labels laid over photos. */
  overlay: 'rgba(28,27,34,0.72)',
  /** Danger as text. The iOS red ("danger-fill") is for icons and fills only. */
  danger: '#C4281C',
  focus: '#B8401C',

  /** "coral-bold": the logo and app icon only, loud so the icon stands out. Never a UI fill. */
  coralBold: '#FF5A36',
  /** "coral": the colour people know Reviva by. Progress rings, the selected tab, highlights. Ink on it. */
  coral: '#FF8A65',
  /** "xp-gold": XP, levels, legendary quests, the logo's flag. Ink on it. */
  xpGold: '#F5B400',
  /** Text-safe gold for XP numbers on the cream surface. */
  xpText: '#8A5A00',
  /** "epic": epic rarity and streak badges. Fill or icon colour. */
  epic: '#8B6CF0',
  /** Soft washes behind epic and gold badges, so their labels can stay ink. */
  epicTint: '#EEE8FF',
  goldTint: '#FFF1C7',
  /** Labels on coral and xp-gold fills: always the dark ink, in both themes. */
  onCoral: '#1C1B22',
  /** Category tiles. */
  mint: '#A7E8C9',
  peach: '#FFD1BA',
  sky: '#A8D8FF',
  lilac: '#D2C2FF',
  sunny: '#FFE58A',
  /** States, iOS system colours: icons and fills only. */
  success: '#34C759',
  warning: '#FF9500',
  dangerFill: '#FF3B30',
};

export type Colors = typeof light;

const dark: Colors = {
  surface: '#16151A',
  surfaceRaised: '#222129',
  surfaceSunk: '#2B2A33',
  ink: '#F5F2EE',
  inkMuted: '#A8A4AE',
  line: '#34323C',
  lineStrong: '#76717F',
  brand: '#FFB199',
  onBrand: '#1C1B22',
  brandHover: '#FFC5B3',
  brandTint: '#3A2620',
  accentText: '#FFB199',
  deep: '#F5F2EE',
  onDeep: '#16151A',
  avatar: '#34323C',
  overlay: 'rgba(0,0,0,0.66)',
  danger: '#FF7B72',
  focus: '#FFB199',

  coralBold: '#FF6A48',
  coral: '#FF9A7A',
  xpGold: '#FFC93D',
  xpText: '#FFC93D',
  epic: '#A98EFF',
  epicTint: '#2E2650',
  goldTint: '#3A3016',
  onCoral: '#1C1B22',
  mint: '#2E6B52',
  peach: '#6B3A26',
  sky: '#24507A',
  lilac: '#4A3B80',
  sunny: '#6B5A16',
  success: '#30D158',
  warning: '#FF9F0A',
  dangerFill: '#FF453A',
};

export const colors = { light, dark };

/** 4-point steps. Screen side margin is space[4] (16). */
export const space = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 24, 6: 32, 7: 48, 8: 64 } as const;

/** sm: chips and icon tiles; md: list groups and inputs; lg: quest cards and sheets; pill: buttons and XP bars. */
export const radius = { sm: 8, md: 14, lg: 22, xl: 28, pill: 999 } as const;

// Font family names match the keys passed to useFonts() in src/app/_layout.tsx.
// Display: Nunito (the rounded face that stands in for SF Pro Rounded). Text: Inter.
export const fonts = {
  display900: 'Nunito_900Black',
  display800: 'Nunito_800ExtraBold',
  display700: 'Nunito_700Bold',
  sans400: 'Inter_400Regular',
  sans500: 'Inter_500Medium',
  sans600: 'Inter_600SemiBold',
  sans700: 'Inter_700Bold',
} as const;

// letterSpacing is in points (em × size). Display styles carry the playful tone; text styles stay calm.
export const type = {
  /** "xp-numeral": XP, levels and big stats, with tabular numbers. */
  'xp-numeral': {
    fontFamily: fonts.display800,
    fontSize: 40,
    lineHeight: 44,
    letterSpacing: -0.8,
    fontVariant: ['tabular-nums'],
  },
  /** "large-title". */
  'display-xl': { fontFamily: fonts.display800, fontSize: 34, lineHeight: 41, letterSpacing: -0.68 },
  /** "title-1". */
  'display-lg': { fontFamily: fonts.display800, fontSize: 28, lineHeight: 34, letterSpacing: -0.56 },
  /** "title-2". */
  'display-md': { fontFamily: fonts.display700, fontSize: 22, lineHeight: 28, letterSpacing: -0.22 },
  title: { fontFamily: fonts.display800, fontSize: 18, lineHeight: 23, letterSpacing: -0.18 },
  /** "headline". */
  'body-strong': { fontFamily: fonts.sans600, fontSize: 16, lineHeight: 21 },
  body: { fontFamily: fonts.sans400, fontSize: 16, lineHeight: 22 },
  name: { fontFamily: fonts.sans700, fontSize: 14, lineHeight: 18 },
  /** "subhead". */
  'body-sm': { fontFamily: fonts.sans400, fontSize: 14, lineHeight: 19 },
  label: { fontFamily: fonts.sans600, fontSize: 13, lineHeight: 16 },
  /** "caption". */
  caption: { fontFamily: fonts.sans500, fontSize: 12, lineHeight: 16 },
  micro: { fontFamily: fonts.sans600, fontSize: 11, lineHeight: 16, letterSpacing: 0.44, textTransform: 'uppercase' },
} as const;

export type TypeVariant = keyof typeof type;

// One shadow, "shadow-card", for cards in the light theme; dark separates with surface-card instead.
export const shadows = {
  light: {
    card: {
      shadowColor: '#1C1B22',
      shadowOpacity: 0.08,
      shadowRadius: 20,
      shadowOffset: { width: 0, height: 6 },
      elevation: 3,
    },
    sheet: {
      shadowColor: '#1C1B22',
      shadowOpacity: 0.16,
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

/** Category tile colour, per the brand book. Ink text always sits on these. */
export const categoryColor: Record<Category, keyof Colors> = {
  outdoor: 'mint',
  food: 'peach',
  fitness: 'sky',
  culture: 'lilac',
  chill: 'sunny',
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
