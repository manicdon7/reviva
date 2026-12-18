// Builds every app icon from one drawing: the Reviva passport stamp, a perforated paper stamp with a
// marigold sunrise on an ink tile (Ink & Marigold; same art as src/components/Logo.tsx).
// Run: node scripts/make-icons.mjs   (needs @resvg/resvg-js: npm i --no-save @resvg/resvg-js)
import { Resvg } from '@resvg/resvg-js';
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';

const INK = '#141217';
const MARIGOLD = '#FFB51F';
const PEACH = '#FFC9B5';
const BUTTER = '#FFE7A3';
const SKY = '#BFE3F5';
const MATCHA = '#CFE8C3';
const PAPER = '#FBF7F2';
const PLUM = '#2A2238';

/** Same perforated outline as stampPath() in src/components/Stamp.tsx. */
function stampPath(x0, y0, x1, y1, r, n) {
  const sw = (x1 - x0) / n;
  const sh = (y1 - y0) / n;
  const f = (v) => Number(v.toFixed(2));
  let d = `M${x0} ${y0}`;
  for (let i = 0; i < n; i++) {
    const cx = x0 + sw * (i + 0.5);
    d += `L${f(cx - r)} ${y0}A${r} ${r} 0 0 0 ${f(cx + r)} ${y0}`;
  }
  d += `L${x1} ${y0}`;
  for (let i = 0; i < n; i++) {
    const cy = y0 + sh * (i + 0.5);
    d += `L${x1} ${f(cy - r)}A${r} ${r} 0 0 0 ${x1} ${f(cy + r)}`;
  }
  d += `L${x1} ${y1}`;
  for (let i = 0; i < n; i++) {
    const cx = x1 - sw * (i + 0.5);
    d += `L${f(cx + r)} ${y1}A${r} ${r} 0 0 0 ${f(cx - r)} ${y1}`;
  }
  d += `L${x0} ${y1}`;
  for (let i = 0; i < n; i++) {
    const cy = y1 - sh * (i + 0.5);
    d += `L${x0} ${f(cy + r)}A${r} ${r} 0 0 0 ${x0} ${f(cy - r)}`;
  }
  return d + 'Z';
}

const STAMP = stampPath(13, 12, 51, 52, 3, 4);
const rays = (sun) =>
  [-50, 0, 50]
    .map(
      (r) => `<rect x="30.2" y="21.5" width="3.6" height="5" rx="1.8" fill="${sun}" transform="rotate(${r} 32 40)"/>`,
    )
    .join('');
const art = ({ paper, sun, ink }) => `
  <path d="${STAMP}" fill="${paper}"/>
  ${rays(sun)}
  <path d="M21 40A11 11 0 0 1 43 40Z" fill="${sun}"/>
  <rect x="17" y="40" width="30" height="5" rx="1" fill="${ink}"/>`;

const svg = (body, size = 1024, viewBox = '0 0 64 64') =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${viewBox}">${body}</svg>`;
const colour = art({ paper: '#FBFAF7', sun: MARIGOLD, ink: INK });
const icon = svg(`<rect width="64" height="64" rx="14.3" fill="${INK}"/>${colour}`);
// Store icons and adaptive layers are square: the OS applies its own mask.
const square = svg(`<rect width="64" height="64" fill="${INK}"/>${colour}`);
// Android crops adaptive icons to a circle or squircle, so the mark must sit in the middle 66%.
const small = (inner) => `<g transform="translate(32 32) scale(0.66) translate(-32 -32)">${inner}</g>`;
// Monochrome: the stamp is the shape, sun and horizon are cut out of it.
const mono = `<defs><mask id="m"><rect width="64" height="64" fill="#fff"/>${art({ paper: '#fff', sun: '#000', ink: '#000' })}</mask></defs>
  <g mask="url(#m)"><path d="${STAMP}" fill="#fff"/></g>`;

const out = (name, markup, size = 1024) => {
  const png = new Resvg(markup, { fitTo: { mode: 'width', value: size } }).render().asPng();
  writeFileSync(`assets/${name}`, png);
};

mkdirSync('assets/brand', { recursive: true });
writeFileSync('assets/brand/logo.svg', icon);
writeFileSync(
  'assets/brand/mark.svg',
  svg(
    colour.replace('fill="#FBFAF7"', `fill="#FFFFFF" stroke="${INK}" stroke-width="2" stroke-linejoin="round"`),
    240,
    '10 9 44 46',
  ),
);

out('icon.png', square);
out('android-icon-background.png', svg(`<rect width="64" height="64" fill="${INK}"/>`));
out('android-icon-foreground.png', svg(small(colour)));
out('android-icon-monochrome.png', svg(small(mono)));
out('splash-icon.png', svg(small(colour)));
out('favicon.png', icon, 96);

// The download page uses the same artwork, plus a 1200x630 card for link previews.
mkdirSync('server/public/assets', { recursive: true });
for (const f of ['icon.png', 'favicon.png']) copyFileSync(`assets/${f}`, `server/public/assets/${f}`);
copyFileSync('assets/brand/logo.svg', 'server/public/assets/logo.svg');
copyFileSync('assets/brand/mark.svg', 'server/public/assets/mark.svg');
const stamp = (x, y, s, rot, fill) =>
  `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s}) translate(-32 -32)"><path d="${stampPath(3, 3, 61, 61, 2.4, 7)}" fill="#fff"/><rect x="8" y="8" width="48" height="48" rx="3" fill="${fill}"/></g>`;
const card = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="${PAPER}"/>
  <circle cx="960" cy="640" r="330" fill="${PEACH}" opacity="0.55"/>
  ${stamp(860, 170, 2.4, -8, MATCHA)}
  ${stamp(1060, 240, 2.1, 6, SKY)}
  ${stamp(900, 400, 2.2, 4, BUTTER)}
  <g transform="translate(1040 440) scale(3.4) translate(-32 -32)"><rect width="64" height="64" rx="14.3" fill="${INK}"/>${colour}</g>
  <text x="80" y="270" font-family="Bricolage Grotesque" font-weight="800" font-size="128" letter-spacing="-4" fill="${PLUM}">reviva</text>
  <text x="84" y="350" font-family="Bricolage Grotesque" font-weight="800" font-size="46" fill="${PLUM}">Go do the thing.</text>
  <text x="84" y="412" font-family="Bricolage Grotesque" font-weight="800" font-size="30" fill="#6B6476">Finish a quest. Earn the stamp.</text>
  <text x="84" y="454" font-family="Bricolage Grotesque" font-weight="800" font-size="30" fill="#6B6476">Fill your passport with people doing the same.</text>
</svg>`;
const og = new Resvg(card, { font: { fontFiles: ['server/public/assets/bricolage-800.ttf'], loadSystemFonts: false } })
  .render()
  .asPng();
writeFileSync('server/public/assets/og.png', og);
console.log('icons written');
