// Fails if any text, border or focus colour in src/theme/tokens.ts drops below WCAG contrast.
//   npm run check:contrast
import { colors, type Colors } from '../src/theme/tokens.ts';

const channel = (v: number) => {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
function luminance(hex: string) {
  const n = parseInt(hex.slice(1, 7), 16);
  return 0.2126 * channel(n >> 16) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}
function ratio(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

type Pair = [fg: keyof Colors, bg: keyof Colors, min: number];
const TEXT = 4.5; // body text
const UI = 3; // borders, focus rings, large graphics

const pairs: Pair[] = [
  ['ink', 'surface', TEXT],
  ['ink', 'surfaceRaised', TEXT],
  ['ink', 'surfaceSunk', TEXT],
  ['ink', 'brandTint', TEXT],
  ['ink', 'avatar', TEXT],
  ['inkMuted', 'surface', TEXT],
  ['inkMuted', 'surfaceRaised', TEXT],
  ['inkMuted', 'surfaceSunk', TEXT],
  ['accentText', 'surface', TEXT],
  ['accentText', 'surfaceRaised', TEXT],
  ['accentText', 'brandTint', TEXT],
  ['onBrand', 'brand', TEXT],
  ['onDeep', 'deep', TEXT],
  ['danger', 'surface', TEXT],
  ['danger', 'surfaceRaised', TEXT],
  ['lineStrong', 'surface', UI],
  ['lineStrong', 'surfaceRaised', UI],
  ['focus', 'surface', UI],
  ['focus', 'surfaceRaised', UI],
  ['brand', 'surface', UI],
  ['brand', 'surfaceRaised', UI],
  // Brand fills carry ink labels, never white.
  ['onCoral', 'coral', TEXT],
  ['onCoral', 'xpGold', TEXT],
  ['ink', 'epicTint', TEXT],
  ['ink', 'goldTint', TEXT],
  ['xpText', 'goldTint', TEXT],
  ['epic', 'surface', UI],
  // Category tiles.
  ['ink', 'mint', TEXT],
  ['ink', 'peach', TEXT],
  ['ink', 'sky', TEXT],
  ['ink', 'lilac', TEXT],
  ['ink', 'sunny', TEXT],
  // XP numbers on surfaces.
  ['xpText', 'surface', TEXT],
  ['xpText', 'surfaceRaised', TEXT],
  ['accentText', 'surfaceSunk', TEXT],
  ['inkMuted', 'brandTint', TEXT],
  // Category icons on their tint (graphics).
  ['mintInk', 'mint', UI],
  ['peachInk', 'peach', UI],
  ['skyInk', 'sky', UI],
  ['lilacInk', 'lilac', UI],
  ['sunnyInk', 'sunny', UI],
  ['onGradient', 'gradC', TEXT],
  ['onGradient', 'gradA', TEXT],
  ['ink', 'brandTint', TEXT],
  ['accentText', 'brandTint', TEXT],
  ['respect', 'surface', UI],
  ['respect', 'surfaceRaised', UI],
  ['respect', 'goldTint', UI],
  ['respect', 'brandTint', UI],
];

let failures = 0;
for (const [theme, palette] of Object.entries(colors)) {
  for (const [fg, bg, min] of pairs) {
    const r = ratio(palette[fg], palette[bg]);
    if (r < min) {
      failures += 1;
      console.error(`FAIL ${theme}: ${fg} on ${bg} is ${r.toFixed(2)}:1, needs ${min}:1`);
    }
  }
}
if (failures) process.exit(1);
console.log(`Contrast OK: ${pairs.length} pairs in ${Object.keys(colors).length} themes.`);
