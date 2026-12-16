// Renders the PNG and ICO files from the logo SVGs with headless Chrome.
// Usage: node brand/render-assets.mjs   (after node brand/build-logo.mjs)
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const LOGO = join(ROOT, 'brand', 'logo');
const OUT = join(ROOT, 'brand', 'export');
const TMP = join(tmpdir(), 'fitloom-render');
mkdirSync(OUT, { recursive: true });
mkdirSync(TMP, { recursive: true });
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const FONT = join(ROOT, 'server', 'web', 'assets', 'sora-latin.woff2');

function shot(name, width, height, body, transparent = true) {
  const html = join(TMP, `${name}.html`);
  writeFileSync(html, `<!DOCTYPE html><html><head><style>@font-face{font-family:Sora;src:url(file://${FONT}) format("woff2");font-weight:100 800}
    html,body{margin:0;width:${width}px;height:${height}px;overflow:hidden;background:transparent}</style></head><body>${body}</body></html>`);
  execFileSync(CHROME, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', '--force-device-scale-factor=1',
    ...(transparent ? ['--default-background-color=00000000'] : []), '--virtual-time-budget=2500',
    `--window-size=${width},${height}`, `--screenshot=${join(OUT, name)}`, `file://${html}`,
  ], { stdio: 'ignore', timeout: 45000 });
}
const img = (file, w, h) => `<img src="file://${join(LOGO, file)}" style="display:block;width:${w}px;height:${h}px">`;

// Chrome stalls on very small windows, so the small icons are scaled down from the 512 px one.
shot('apple-touch-icon.png', 180, 180, img('fitloom-icon.svg', 180, 180), false);
shot('icon-512.png', 512, 512, img('fitloom-icon-rounded.svg', 512, 512));
for (const s of [16, 32]) execFileSync('sips', ['-z', String(s), String(s), join(OUT, 'icon-512.png'), '--out', join(OUT, `favicon-${s}.png`)], { stdio: 'ignore' });
shot('app-store-icon-1200.png', 1200, 1200, img('fitloom-icon.svg', 1200, 1200), false);
shot('fitloom-logo.png', 1290, 380, img('fitloom-logo.svg', 1290, 380));
shot('fitloom-logo-on-dark.png', 1290, 380, img('fitloom-logo-on-dark.svg', 1290, 380));

// Social preview, 1200 x 630.
const hero = join(ROOT, 'brand', 'directions', 'loom', 'hero.jpg');
shot('og.png', 1200, 630, `
  <div style="position:relative;width:1200px;height:630px;background:#16123A;font-family:Sora,sans-serif;color:#F6F5FF;overflow:hidden">
    <img src="file://${hero}" style="position:absolute;right:-40px;top:0;height:630px;width:760px;object-fit:cover">
    <div style="position:absolute;inset:0;background:linear-gradient(90deg,#16123A 38%,rgba(22,18,58,.85) 52%,rgba(22,18,58,0) 78%)"></div>
    <div style="position:absolute;left:72px;top:72px">${img('fitloom-logo-on-dark.svg', 278, 82)}</div>
    <div style="position:absolute;left:72px;top:218px;width:600px;font-size:58px;font-weight:700;line-height:1.08;letter-spacing:-1.5px">The AI fitting room for Shopify fashion stores</div>
    <div style="position:absolute;left:72px;top:460px;width:560px;font-size:25px;line-height:1.35;color:#C9C3FF;font-weight:600">A size with reasons, try-on on your own photo, and the whole outfit.</div>
    <div style="position:absolute;left:72px;bottom:56px;font-size:22px;font-weight:700;color:#8F82FF">fitloom.live</div>
  </div>`, false);

// favicon.ico with the 16 and 32 px images (an ICO file can hold PNG data directly).
const pngs = [16, 32].map((s) => readFileSync(join(OUT, `favicon-${s}.png`)));
const header = Buffer.alloc(6); header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(pngs.length, 4);
let offset = 6 + 16 * pngs.length;
const entries = pngs.map((png, i) => {
  const e = Buffer.alloc(16); const size = [16, 32][i];
  e.writeUInt8(size, 0); e.writeUInt8(size, 1); e.writeUInt8(0, 2); e.writeUInt8(0, 3);
  e.writeUInt16LE(1, 4); e.writeUInt16LE(32, 6); e.writeUInt32LE(png.length, 8); e.writeUInt32LE(offset, 12);
  offset += png.length; return e;
});
writeFileSync(join(OUT, 'favicon.ico'), Buffer.concat([header, ...entries, ...pngs]));
console.log('rendered to brand/export');
