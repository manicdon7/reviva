// Renders the README banner: the logo's loading animation (same timeline as src/components/Loader.tsx)
// beside the "reviva" wordmark, as assets/brand/reviva-loader.gif.
// Run: npm i --no-save @resvg/resvg-js gifenc && node scripts/make-loader-gif.mjs
import { Resvg } from '@resvg/resvg-js';
import gifenc from 'gifenc';
import { writeFileSync } from 'node:fs';

const { GIFEncoder, quantize, applyPalette } = gifenc;

const PAPER = '#FBF7F2';
const PLUM = '#2A2238';
const SUN = '#FF9F7A';
const LILAC = '#CDBEFF';
const W = 720;
const H = 280;
const FPS = 25;
const CYCLE = 2600;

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
const STAMP = stampPath(15, 13, 49, 51, 2.3, 5);

/** Piecewise-linear interpolation, like Animated's interpolate. */
const lerp = (t, ins, outs) => {
  if (t <= ins[0]) return outs[0];
  for (let i = 1; i < ins.length; i++) {
    if (t <= ins[i]) return outs[i - 1] + ((t - ins[i - 1]) / (ins[i] - ins[i - 1])) * (outs[i] - outs[i - 1]);
  }
  return outs[outs.length - 1];
};
const span = (t, a, b, from = 0, to = 1) => lerp(t, [a / CYCLE, b / CYCLE], [from, to]);

function frame(t) {
  const scale = lerp(t, [0, 0.08, 0.15, 0.2, 1], [1.35, 0.94, 1.03, 1, 1]);
  const opacity = lerp(t, [0, 0.06, 0.9, 1], [0, 1, 1, 0]);
  const rise = span(t, 450, 1050, 14, 0);
  const ray = (i) => span(t, 1050 + i * 130, 1200 + i * 130);
  const rays = [
    { x: 30.5, y: 19, r: 0, ox: 32, oy: 21.5, o: ray(1) },
    { x: 20.5, y: 23.5, r: -45, ox: 22, oy: 26, o: ray(0) },
    { x: 40.5, y: 23.5, r: 45, ox: 42, oy: 26, o: ray(2) },
  ]
    .map(
      (r) =>
        `<rect x="${r.x}" y="${r.y}" width="3" height="5" rx="1.5" fill="${SUN}" opacity="${r.o}" transform="rotate(${r.r} ${r.ox} ${r.oy})"/>`,
    )
    .join('');
  const icon = `
    <rect width="64" height="64" rx="14.3" fill="${LILAC}"/>
    <g opacity="${opacity}" transform="translate(32 32) scale(${scale}) rotate(-6) translate(-32 -32)">
      <path d="${STAMP}" fill="${PAPER}"/>
      <clipPath id="sky"><rect x="0" y="0" width="64" height="42.5"/></clipPath>
      <g clip-path="url(#sky)"><path d="M21 40A11 11 0 0 1 43 40Z" fill="${SUN}" transform="translate(0 ${rise})"/></g>
      ${rays}
      <rect x="19" y="42.5" width="26" height="3" rx="1.5" fill="${PLUM}"/>
    </g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    <rect width="${W}" height="${H}" fill="${PAPER}"/>
    <g transform="translate(88 60) scale(2.5)">${icon}</g>
    <text x="290" y="168" font-family="Bricolage Grotesque" font-weight="800" font-size="104" letter-spacing="-3.6" fill="${PLUM}">reviva</text>
  </svg>`;
}

const gif = GIFEncoder();
const n = Math.round((CYCLE / 1000) * FPS);
for (let i = 0; i < n; i++) {
  const t = i / n;
  const { pixels } = new Resvg(frame(t), {
    font: { fontFiles: ['server/public/assets/bricolage-800.ttf'], loadSystemFonts: false },
  }).render();
  const palette = quantize(pixels, 128);
  gif.writeFrame(applyPalette(pixels, palette), W, H, { palette, delay: 1000 / FPS });
}
gif.finish();
writeFileSync('assets/brand/reviva-loader.gif', gif.bytes());
console.log(`assets/brand/reviva-loader.gif: ${n} frames`);
