// Builds the website's ROI page (server/web/roi.html) from the commercial kit's calculator
// (commercial/roi-calculator.html), so the two never drift apart.
// Usage: node tools/build-roi-page.mjs   (then deploy; the server reads site pages at start-up)
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const kit = readFileSync(join(ROOT, 'commercial', 'roi-calculator.html'), 'utf8');
const brand = readFileSync(join(ROOT, 'commercial', 'brand.css'), 'utf8')
  .replace(/@font-face[^\n]*\n/g, '') // legal.css declares the font for the site
  .replace(/\.brandbar[^\n]*\n/g, '')
  .replace(/\.wrap \{[^\n]*\n/g, '')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .trim();

function swap(text, from, to) {
  if (!(typeof from === 'string' ? text.includes(from) : from.test(text))) throw new Error(`Not found in the kit calculator: ${String(from).slice(0, 80)}`);
  return text.replace(from, to);
}

// The same header and footer as the home page (styles in server/web/assets/legal.css).
const NAV = [['/#how', 'How it works'], ['/#shoppers', 'For shoppers'], ['/#brands', 'For brands'], ['/#privacy', 'Privacy'], ['/#faq', 'FAQ'], ['/pricing', 'Pricing']]
  .map(([href, text]) => `<a href="${href}"${href === '/pricing' ? ' aria-current="page"' : ''}>${text}</a>`).join(''); // the calculator belongs to Pricing
const SITE_HEADER =
  '<header class="nav"><div class="wrap"><a href="/" aria-label="Fitloom home"><img class="logo" src="/assets/logo.svg?v=loom" alt="Fitloom" width="101" height="30"></a>' +
  `<nav aria-label="Main">${NAV}</nav>` +
  '<div class="right"><a class="login" href="/login">Log in</a><a class="start" href="/signup">Start free</a></div></div></header>\n<main><div class="wrap">\n';
const SITE_FOOTER =
  '<footer><div class="wrap"><img src="/assets/logo.svg?v=loom" alt="Fitloom" height="22" style="height:22px;width:auto"><span>© 2026 Fitloom</span>' +
  '<div class="links"><a href="/pricing">Pricing</a><a href="/roi">ROI calculator</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/login">Log in</a></div></div></footer>\n';

let page = kit;
page = swap(page,
  '<title>Fitloom ROI calculator</title>\n<link rel="icon" href="assets/favicon-32.png">\n<link rel="stylesheet" href="brand.css">\n<style>\n',
  '<title>ROI calculator · Fitloom</title>\n' +
  '<meta name="description" content="Put in your store\'s numbers and see what Fitloom could add, what it costs, and when it pays for itself.">\n' +
  '<link rel="canonical" href="https://www.fitloom.live/roi">\n' +
  '<link rel="icon" href="/assets/favicon.ico?v=loom" sizes="any"><link rel="icon" href="/assets/logo-mark.svg?v=loom" type="image/svg+xml">\n' +
  '<meta property="og:title" content="Fitloom ROI calculator"><meta property="og:image" content="https://www.fitloom.live/assets/og.png?v=loom">\n' +
  `<link rel="stylesheet" href="/assets/legal.css?v=nav3">\n<style>\n${brand}\n  .wrap { max-width: 1080px; }\n  main { padding-top: 36px; }\n`);
page = swap(page, /<div class="wrap">\n  <header class="brandbar">[\s\S]*?<\/header>\n/, SITE_HEADER);
page = swap(page, '<h1>What Fitloom could be worth to your store</h1>',
  '<h1>What Fitloom could be worth to your store</h1>\n  <p class="muted" style="margin:0 0 6px;font-size:14px">Prices in US dollars, converted at European Central Bank rates of Dec 15. Fitloom is free during the beta; see <a href="/pricing">pricing</a>.</p>');
page = swap(page, '</div>\n<div class="tip" id="tip" role="tooltip"></div>', `</div></main>\n${SITE_FOOTER}<div class="tip" id="tip" role="tooltip"></div>`);
page = page.replace('Plan prices from the Fitloom pricing draft, Dec 15.', 'Plan prices from the <a href="/pricing">Fitloom pricing page</a>.');
page = page.replace(/src="assets\//g, 'src="/assets/');
page = page.replace(/https:\/\/www\.fitloom\.live\/pricing/g, '/pricing');

writeFileSync(join(ROOT, 'server', 'web', 'roi.html'), page);
console.log(`server/web/roi.html written (${page.length} bytes)`);
