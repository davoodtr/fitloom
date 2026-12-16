// Builds the Fitloom "Loom" logo files from code, so they stay sharp at any size.
// The mark is one thread that forms an f. Where the thread crosses itself, the upper pass
// leaves a small see-through gap in the lower pass, so the weave reads on any background.
// Usage: node brand/build-logo.mjs   (writes brand/logo/*.svg)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const OUT = join(ROOT, 'brand', 'logo');
mkdirSync(OUT, { recursive: true });

export const COLOURS = { midnight: '#16123A', cloud: '#F6F5FF', violet: '#5B47FB', violetLight: '#8F82FF', coral: '#FF6A4D', mint: '#2BC4A0', white: '#FFFFFF' };

// The thread, in a 100 x 120 box: a start point, then cubic segments [c1, c2, end].
const START = [22, 60];
const SEGMENTS = [
  [[6, 61], [1, 44], [16, 37]], // the small hook on the left
  [[26, 32], [38, 36], [46, 35.5]], // the upper crossbar
  [[60, 35], [74, 31], [86, 26]],
  [[100, 20], [100, 2], [84, 2]], // the upper loop
  [[66, 2], [50, 14], [47, 30]],
  [[45, 48], [44, 62], [43.5, 74]], // the stem
  [[43, 84], [40, 98], [32, 108]],
  [[24, 118], [6, 116], [7, 104]], // the lower loop
  [[8, 92], [26, 80], [43.5, 75]],
  [[52, 72.5], [62, 70], [69, 68]], // the lower crossbar, ending before the knot
];
const DOT = { cx: 82, cy: 63, r: 5.8 };
const W = 9.6; // thread width
const GAP = 2.6; // see-through gap on each side of an upper pass

const f = (n) => Number(n.toFixed(2));
const cubic = (p0, p1, p2, p3, t) => {
  const u = 1 - t;
  return [0, 1].map((i) => u * u * u * p0[i] + 3 * u * u * t * p1[i] + 3 * u * t * t * p2[i] + t * t * t * p3[i]);
};

// Dense samples along the whole thread, with their running length.
const samples = [];
let prev = START;
let length = 0;
SEGMENTS.forEach(([c1, c2, end], s) => {
  const from = prev;
  for (let k = s === 0 ? 0 : 1; k <= 400; k++) {
    const p = cubic(from, c1, c2, end, k / 400);
    if (samples.length) length += Math.hypot(p[0] - samples.at(-1).p[0], p[1] - samples.at(-1).p[1]);
    samples.push({ p, len: length, seg: s });
  }
  prev = end;
});

// Crossings: two points far apart along the thread but close in space. The later pass goes over.
const crossings = [];
for (let i = 0; i < samples.length; i += 2) {
  for (let j = i + 60; j < samples.length; j += 2) {
    const d = Math.hypot(samples[i].p[0] - samples[j].p[0], samples[i].p[1] - samples[j].p[1]);
    if (d < 0.6 && samples[j].len - samples[i].len > W * 3 && !crossings.some((c) => Math.abs(c.j - j) < 40)) crossings.push({ i, j });
  }
}

const threadPath = `M${START.join(' ')} ` + SEGMENTS.map(([a, b, c]) => `C${[...a, ...b, ...c].map(f).join(' ')}`).join(' ');
// The gap band is a little shorter than the redrawn upper pass, so no seam shows at its ends.
const piece = (j, reach) => 'M' + samples.filter((s) => Math.abs(s.len - samples[j].len) <= reach).map((s) => `${f(s.p[0])} ${f(s.p[1])}`).join(' L');
const gapBands = crossings.map(({ j }) => piece(j, W / 2 + GAP + 2));
const overPieces = crossings.map(({ j }) => piece(j, W / 2 + GAP + 3.5));

function markGroup({ thread, dot, id }) {
  return [
    `<defs><mask id="${id}" maskUnits="userSpaceOnUse" x="-10" y="-10" width="120" height="140">`,
    `<rect x="-10" y="-10" width="120" height="140" fill="#fff"/>`,
    ...gapBands.map((d) => `<path d="${d}" fill="none" stroke="#000" stroke-width="${W + GAP * 2}" stroke-linejoin="round"/>`),
    `</mask></defs>`,
    `<path d="${threadPath}" fill="none" stroke="${thread}" stroke-width="${W}" stroke-linecap="round" stroke-linejoin="round" mask="url(#${id})"/>`,
    ...overPieces.map((d) => `<path d="${d}" fill="none" stroke="${thread}" stroke-width="${W}" stroke-linejoin="round"/>`),
    `<circle cx="${DOT.cx}" cy="${DOT.cy}" r="${DOT.r}" fill="${dot}"/>`,
  ].join('');
}

// The mark alone, centred in a square with a little room for the round line ends.
const markSvg = (thread, dot, bg) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-14 -6 128 128" role="img" aria-label="Fitloom">` +
  (bg ? `<rect x="-14" y="-6" width="128" height="128" fill="${bg}"/>` : '') +
  markGroup({ thread, dot, id: 'gap' }) + `</svg>\n`;

// App icon: the mark on a full violet square (the App Store rounds the corners itself).
const iconSvg = (rounded) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="Fitloom">` +
  `<rect width="512" height="512" ${rounded ? 'rx="112"' : ''} fill="${COLOURS.violet}"/>` +
  `<g transform="translate(96 66) scale(3.15)">${markGroup({ thread: COLOURS.white, dot: COLOURS.coral, id: 'gapIcon' })}</g></svg>\n`;

// The full logo: the mark and the word "fitloom" in Sora Bold. The font travels inside the file,
// so the word looks the same wherever the file is opened in a browser.
const font = readFileSync(join(ROOT, 'server', 'web', 'assets', 'sora-latin.woff2')).toString('base64');
const WORD_WIDTH = 307.1; // "fitloom" in Sora Bold at 84 px with -1.8 letter spacing, measured in Chrome
const logoSvg = (thread, dot, word) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -4 ${f(6 + 114 + WORD_WIDTH + 6)} 128" role="img" aria-label="Fitloom">` +
  `<defs><style>@font-face{font-family:"Sora Logo";src:url(data:font/woff2;base64,${font}) format("woff2");font-weight:100 800}</style></defs>` +
  markGroup({ thread, dot, id: 'gapLogo' }) +
  `<text x="114" y="84" font-family="'Sora Logo', Sora, ui-sans-serif, sans-serif" font-weight="700" font-size="84" letter-spacing="-1.8" fill="${word}">fitloom</text></svg>\n`;

const files = {
  'fitloom-mark.svg': markSvg(COLOURS.violet, COLOURS.coral),
  'fitloom-mark-on-dark.svg': markSvg(COLOURS.violetLight, COLOURS.coral),
  'fitloom-icon.svg': iconSvg(false),
  'fitloom-icon-rounded.svg': iconSvg(true),
  'fitloom-logo.svg': logoSvg(COLOURS.violet, COLOURS.coral, COLOURS.midnight),
  'fitloom-logo-on-dark.svg': logoSvg(COLOURS.violetLight, COLOURS.coral, COLOURS.cloud),
};
for (const [name, svg] of Object.entries(files)) writeFileSync(join(OUT, name), svg);
console.log(JSON.stringify({ crossings: crossings.length, overPieces: overPieces.length, files: Object.keys(files) }));
