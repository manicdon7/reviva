// Builds every app icon from one drawing: the Reviva quest marker, a bold slanted "!" with a gold dot
// (from the Reviva design system: reviva-app-icon.svg, reviva-mark.svg).
// Run: node scripts/make-icons.mjs   (needs @resvg/resvg-js: npm i --no-save @resvg/resvg-js)
import { Resvg } from '@resvg/resvg-js';
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';

const CORAL_BOLD = '#FF5A36';
const SUNNY = '#FFE58A';
const GOLD = '#F5B400';
const SURFACE = '#FFF8F3';
const INK = '#1C1B22';

// The mark in its 64 box: the "!" bar (4 pt round-joined stroke of its own colour) and the dot.
const mark = ({ bar, dot }) => `
  <path d="M31 11H42L36 40H28Z" fill="${bar}" stroke="${bar}" stroke-width="4" stroke-linejoin="round"/>
  <circle cx="29.5" cy="51" r="6" fill="${dot}"/>`;

const svg = (body, size = 1024, viewBox = '0 0 64 64') =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${viewBox}">${body}</svg>`;
const white = mark({ bar: '#FFFFFF', dot: SUNNY });
// The app icon: white "!" and sunny dot on a coral-bold squircle.
const icon = svg(`<rect width="64" height="64" rx="14.3" fill="${CORAL_BOLD}"/>${white}`);
// Store icons and adaptive layers are square: the OS applies its own mask.
const square = svg(`<rect width="64" height="64" fill="${CORAL_BOLD}"/>${white}`);
// Android crops adaptive icons to a circle or squircle, so the mark must sit in the middle 66%.
const small = (inner) => `<g transform="translate(32 32) scale(0.62) translate(-32 -32)">${inner}</g>`;

const out = (name, markup, size = 1024) => {
  const png = new Resvg(markup, { fitTo: { mode: 'width', value: size } }).render().asPng();
  writeFileSync(`assets/${name}`, png);
};

mkdirSync('assets/brand', { recursive: true });
writeFileSync('assets/brand/logo.svg', icon);
writeFileSync(
  'assets/brand/mark.svg',
  `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="280" viewBox="14 4 36 56">${mark({ bar: CORAL_BOLD, dot: GOLD })}</svg>`,
);

out('icon.png', square);
out('android-icon-background.png', svg(`<rect width="64" height="64" fill="${CORAL_BOLD}"/>`));
out('android-icon-foreground.png', svg(small(white)));
out('android-icon-monochrome.png', svg(small(mark({ bar: '#FFFFFF', dot: '#FFFFFF' }))));
out('splash-icon.png', svg(small(white)));
out('favicon.png', icon, 96);
// The download page uses the same artwork, plus a 1200x630 card for link previews.
mkdirSync('server/public/assets', { recursive: true });
for (const f of ['icon.png', 'favicon.png']) copyFileSync(`assets/${f}`, `server/public/assets/${f}`);
copyFileSync('assets/brand/logo.svg', 'server/public/assets/logo.svg');
copyFileSync('assets/brand/mark.svg', 'server/public/assets/mark.svg');
const card = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="${SURFACE}"/>
  <circle cx="1100" cy="120" r="72" fill="${GOLD}"/>
  <rect x="790" y="96" width="290" height="380" rx="34" fill="${CORAL_BOLD}"/>
  <rect x="680" y="500" width="460" height="96" rx="34" fill="#A7E8C9"/>
  <g transform="translate(807 116) scale(4.3)">${white}</g>
  <text x="80" y="270" font-family="Archivo" font-weight="800" font-size="120" fill="${INK}">reviva</text>
  <text x="84" y="350" font-family="Archivo" font-weight="800" font-size="44" fill="${INK}">Go do the thing.</text>
  <text x="84" y="410" font-family="Archivo" font-weight="800" font-size="30" fill="#5E5B66">Set a goal. Finish it.</text>
  <text x="84" y="452" font-family="Archivo" font-weight="800" font-size="30" fill="#5E5B66">Meet the people doing the same.</text>
</svg>`;
const og = new Resvg(card, { font: { fontFiles: ['server/public/assets/archivo-800.ttf'], loadSystemFonts: false } })
  .render()
  .asPng();
writeFileSync('server/public/assets/og.png', og);
console.log('icons written');
