// Reviva design tokens: the "Golden Hour" palette from the Reviva brand concept (the Quest Passport).
// Paper and plum ink carry the UI; pastels appear only on stamps, categories and moments. Every value
// has a light and a dark version, and every text, border and focus pair is contrast-checked in CI
// (npm run check:contrast).

const light = {
  /** "paper": the app background, warm off-white like a passport page. */
  surface: '#FBF7F2',
  /** Cards, sheets, grouped list rows. */
  surfaceRaised: '#FFFFFF',
  /** Search fields, secondary fills, segmented controls: a step darker than paper. */
  surfaceSunk: '#F3ECE5',
  /** "plum ink": text and icons on every surface and pastel. */
  ink: '#2A2238',
  /** Dates, places, captions. */
  inkMuted: '#6B6476',
  /** Hairlines and card borders. */
  line: '#EFE7E0',
  /** Borders of inputs and outline buttons (3:1 on paper). */
  lineStrong: '#8E8597',
  /** Primary buttons: plum, the "+" and every main action. */
  brand: '#2A2238',
  onBrand: '#FBF7F2',
  brandHover: '#3D3350',
  /** A soft lilac wash: the selected tab, tags and selected states. */
  brandTint: '#EEE8FF',
  /** Links and selected labels: deep lilac. */
  accentText: '#5B43C4',
  /** Inverse: the selected filter chip. */
  deep: '#2A2238',
  onDeep: '#FBF7F2',
  avatar: '#EEE8FF',
  /** Labels laid over photos. */
  overlay: 'rgba(42,34,56,0.72)',
  /** Danger as text. The iOS red ("dangerFill") is for icons and fills only. */
  danger: '#C4281C',
  focus: '#5B43C4',

  /** "lilac dusk": the brand pastel. App icon, passport accents. Kept for the logo. */
  coralBold: '#CDBEFF',
  /** "sun": progress rings, highlights, the sun in the logo. Ink on it. */
  coral: '#FF9F7A',
  /** "butter": XP, streaks and legendary quests. Ink on it. */
  xpGold: '#FFD66B',
  /** Text-safe sun for XP numbers on paper. */
  xpText: '#A8471F',
  /** Epic rarity and level badges. Fill or icon colour. */
  epic: '#8B6CF0',
  /** Soft washes behind epic and gold badges, so their labels can stay ink. */
  epicTint: '#EEE8FF',
  goldTint: '#FFF3D1',
  /** Labels on sun and butter fills: always plum ink, in both themes. */
  onCoral: '#2A2238',
  /** Stamp and category pastels. */
  mint: '#CFE8C3',
  peach: '#FFC9B5',
  sky: '#BFE3F5',
  lilac: '#CDBEFF',
  sunny: '#FFE7A3',
  /** States, iOS system colours: icons and fills only. */
  success: '#34C759',
  warning: '#FF9500',
  dangerFill: '#FF3B30',
};

export type Colors = typeof light;

const dark: Colors = {
  surface: '#17141D',
  surfaceRaised: '#221E2A',
  surfaceSunk: '#2C2736',
  ink: '#F6F1EA',
  inkMuted: '#ABA3B6',
  line: '#352F40',
  lineStrong: '#7A7187',
  brand: '#CDBEFF',
  onBrand: '#2A2238',
  brandHover: '#DCD1FF',
  brandTint: '#2E2747',
  accentText: '#CDBEFF',
  deep: '#F6F1EA',
  onDeep: '#17141D',
  avatar: '#2E2747',
  overlay: 'rgba(0,0,0,0.66)',
  danger: '#FF7B72',
  focus: '#CDBEFF',

  coralBold: '#CDBEFF',
  coral: '#FFB08F',
  xpGold: '#FFD66B',
  xpText: '#FFB591',
  epic: '#A98EFF',
  epicTint: '#2E2650',
  goldTint: '#3A3016',
  onCoral: '#2A2238',
  mint: '#3E5A37',
  peach: '#6B3F31',
  sky: '#24506A',
  lilac: '#4B3F80',
  sunny: '#6B5A1E',
  success: '#30D158',
  warning: '#FF9F0A',
  dangerFill: '#FF453A',
};

export const colors = { light, dark };

/** 4-point steps. Screen side margin is space[4] (16). */
export const space = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 24, 6: 32, 7: 48, 8: 64 } as const;

/** sm: chips and icon tiles; md: list groups and inputs; lg: quest cards and sheets; pill: buttons and XP bars. */
export const radius = { sm: 8, md: 14, lg: 22, xl: 28, pill: 999 } as const;

/** The floating tab bar's height, so scrolling screens can leave room under their content. */

// Font family names match the keys passed to useFonts() in src/app/_layout.tsx.
// Display: Bricolage Grotesque (titles and quest names). Text: Inter. Numbers: Doto, a dot-matrix face.
export const fonts = {
  display900: 'BricolageGrotesque_800ExtraBold',
  display800: 'BricolageGrotesque_800ExtraBold',
  display700: 'BricolageGrotesque_700Bold',
  display600: 'BricolageGrotesque_600SemiBold',
  /** Dot-matrix numerals: streaks, XP, levels and stamp counts only. */
  dots: 'Doto_900Black',
  dotsBold: 'Doto_700Bold',
  sans400: 'Inter_400Regular',
  sans500: 'Inter_500Medium',
  sans600: 'Inter_600SemiBold',
  sans700: 'Inter_700Bold',
} as const;

// letterSpacing is in points (em × size). Display styles carry the playful tone; text styles stay calm.
export const type = {
  /** "xp-numeral": XP, levels and big stats, with tabular numbers. */
  'xp-numeral': {
    fontFamily: fonts.dots,
    fontSize: 40,
    lineHeight: 44,
    letterSpacing: 0,
    fontVariant: ['tabular-nums'],
  },
  /** "large-title". */
  'display-xl': { fontFamily: fonts.display800, fontSize: 34, lineHeight: 40, letterSpacing: -0.9 },
  /** "title-1". */
  'display-lg': { fontFamily: fonts.display800, fontSize: 30, lineHeight: 36, letterSpacing: -0.8 },
  /** "title-2". */
  'display-md': { fontFamily: fonts.display700, fontSize: 22, lineHeight: 28, letterSpacing: -0.3 },
  title: { fontFamily: fonts.display700, fontSize: 19, lineHeight: 24, letterSpacing: -0.2 },
  /** Dot-matrix numerals for small stats and XP chips. */
  dots: { fontFamily: fonts.dots, fontSize: 18, lineHeight: 20, fontVariant: ['tabular-nums'] },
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
      shadowColor: '#2A2238',
      shadowOpacity: 0.08,
      shadowRadius: 20,
      shadowOffset: { width: 0, height: 6 },
      elevation: 3,
    },
    sheet: {
      shadowColor: '#2A2238',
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
