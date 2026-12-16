// Builds every app icon from one drawing: a sprout inside a progress ring ("revive" + "keep going").
// Run: node scripts/make-icons.mjs   (needs @resvg/resvg-js: npm i --no-save @resvg/resvg-js)
import { Resvg } from '@resvg/resvg-js';
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';

const GREEN = '#17705D';
const DEEP = '#0E4F42';

// The mark, drawn in a 1024 box. `ink` is its colour. The ring is open at the top and the sprout grows
// up toward the gap: progress that is not finished yet.
const mark = (ink) => `
  <circle cx="512" cy="512" r="318" fill="none" stroke="${ink}" stroke-width="58" stroke-linecap="round"
    stroke-dasharray="1610 388" transform="rotate(-55 512 512)"/>
  <g transform="translate(512 512) scale(0.95) translate(-512 -582)">
    <path d="M512 596 C 518 470 596 408 704 396 C 704 506 636 590 512 596 Z" fill="${ink}"/>
    <path d="M512 664 C 500 578 446 530 348 526 C 348 612 404 664 512 664 Z" fill="${ink}"/>
    <path d="M512 770 L 512 590" stroke="${ink}" stroke-width="40" stroke-linecap="round"/>
  </g>`;

const svg = (body, bg) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">${bg ?? ''}${body}</svg>`;
const gradient = `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${GREEN}"/><stop offset="1" stop-color="${DEEP}"/></linearGradient></defs>`;
const bgRect = `${gradient}<rect width="1024" height="1024" fill="url(#g)"/>`;
// Android crops adaptive icons to a circle or squircle, so the mark must sit in the middle 66%.
const small = (inner) => `<g transform="translate(512 512) scale(0.62) translate(-512 -512)">${inner}</g>`;

const out = (name, markup, size = 1024) => {
  const png = new Resvg(markup, { fitTo: { mode: 'width', value: size } }).render().asPng();
  writeFileSync(`assets/${name}`, png);
};

mkdirSync('assets/brand', { recursive: true });
const full = svg(mark('#FFFFFF'), bgRect);
writeFileSync('assets/brand/logo.svg', full);
writeFileSync('assets/brand/mark.svg', svg(mark(GREEN)));

out('icon.png', full);
out('android-icon-background.png', svg('', bgRect));
out('android-icon-foreground.png', svg(small(mark('#FFFFFF'))));
out('android-icon-monochrome.png', svg(small(mark('#FFFFFF'))));
out('splash-icon.png', svg(small(mark('#FFFFFF'))));
out('favicon.png', full, 96);
// The download page uses the same artwork, plus a 1200x630 card for link previews.
mkdirSync('server/public/assets', { recursive: true });
for (const f of ['icon.png', 'favicon.png']) copyFileSync(`assets/${f}`, `server/public/assets/${f}`);
copyFileSync('assets/brand/logo.svg', 'server/public/assets/logo.svg');
copyFileSync('assets/brand/mark.svg', 'server/public/assets/mark.svg');
const card = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  ${gradient}<rect width="1200" height="630" fill="url(#g)"/>
  <g transform="translate(70 115) scale(0.4)">${mark('#FFFFFF')}</g>
  <text x="560" y="285" font-family="Archivo" font-weight="800" font-size="92" fill="#fff">Reviva</text>
  <text x="560" y="365" font-family="Archivo" font-weight="800" font-size="34" fill="#CFE8E1">Set a goal. Finish it.</text>
  <text x="560" y="412" font-family="Archivo" font-weight="800" font-size="34" fill="#CFE8E1">Meet the people doing the same.</text>
</svg>`;
const og = new Resvg(card, { font: { fontFiles: ['server/public/assets/archivo-800.ttf'], loadSystemFonts: false } })
  .render()
  .asPng();
writeFileSync('server/public/assets/og.png', og);
console.log('icons written');
