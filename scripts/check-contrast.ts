// Fails if any text, border or focus colour in src/theme/tokens.ts drops below WCAG contrast.
//   npm run check:contrast
import { colors, type Colors } from '../src/theme/tokens.ts';

const channel = (v: number) => {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
function luminance(hex: string) {
  const n = parseInt(hex.slice(1), 16);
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
  ['inkMuted', 'surface', TEXT],
  ['inkMuted', 'surfaceRaised', TEXT],
  ['inkMuted', 'surfaceSunk', TEXT],
  ['accentText', 'surface', TEXT],
  ['accentText', 'surfaceRaised', TEXT],
  ['accentText', 'brandTint', TEXT],
  ['onBrand', 'brand', TEXT],
  ['onDeep', 'deep', TEXT],
  ['onHot', 'hot', TEXT],
  ['inkOnBright', 'lime', TEXT],
  ['inkOnBright', 'cyan', TEXT],
  ['danger', 'surface', TEXT],
  ['danger', 'surfaceRaised', TEXT],
  ['lineStrong', 'surface', UI],
  ['lineStrong', 'surfaceRaised', UI],
  ['focus', 'surface', UI],
  ['focus', 'surfaceRaised', UI],
  ['brand', 'surface', UI],
  ['brand', 'surfaceRaised', UI],
  ['lime', 'deep', UI],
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
