// Seller pages: Home (setup guide, what is live, the week, a test chat), Insights, Conversations, Catalogue,
// Setup (connection, controls, comparison group) and Model calls.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './gemini.ts';

// Paths are relative to /app (signed in) or /admin (inside Shopify admin).
const NAV = [
  ['home', '', 'Home'],
  ['insights', '/insights', 'Insights'],
  ['conversations', '/conversations', 'Conversations'],
  ['catalogue', '/catalogue', 'Catalogue'],
  ['setup', '/setup', 'Setup'],
  ['calls', '/calls', 'Model calls'],
  ['team', '/team', 'Team'],
  ['account', '/account', 'Account'],
];
const STORE_PAGES = ['catalogue', 'setup', 'calls', 'survey'];
const escHtml = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);
type Me = { role: string; storeConnected: boolean; user: { name: string; email: string } | null; workspace: { id: number; name: string } | null; workspaces: { id: number; name: string }[] };

const CSS = `
  @font-face { font-family: "Sora"; src: url("/assets/sora-latin.woff2") format("woff2"); font-weight: 100 800; font-display: swap; }
  :root { color-scheme: light; --bg: #f3f2f9; --card: #fff; --ink: #16123a; --ink-2: #5c5873; --ink-3: #85828f; --line: #e3e1ef; --line-2: #efeef6;
    --violet: #5b47fb; --violet-ink: #4331d6; --violet-wash: #efecff; --coral: #e8553a;
    --good: #0f7a3d; --good-wash: #e2f3e7; --bad: #b42318; --bad-wash: #fdeceb; --warn: #6b4f00; --warn-wash: #fff5d9;
    --radius: 12px; --shadow: 0 0 0 1px rgba(23,20,31,.06), 0 1px 3px rgba(23,20,31,.07);
    --font: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Inter, Roboto, "Helvetica Neue", Arial, sans-serif; }
  * { box-sizing: border-box; }
  body { margin: 0; font: 14px/1.5 var(--font); color: var(--ink); background: var(--bg); -webkit-font-smoothing: antialiased; }
  a { color: var(--violet-ink); }
  nav { position: sticky; top: 0; z-index: 20; display: flex; gap: 2px; align-items: center; height: 58px; padding: 0 24px;
    background: rgba(255,255,255,.94); backdrop-filter: saturate(180%) blur(10px); border-bottom: 1px solid var(--line); }
  nav { overflow-x: auto; scrollbar-width: none; } nav::-webkit-scrollbar { display: none; }
  nav img.logo { height: 24px; margin-right: 20px; display: block; flex: none; }
  nav a { padding: 7px 12px; border-radius: 8px; color: var(--ink-2); font-weight: 560; font-size: 13.5px; text-decoration: none; white-space: nowrap; }
  nav a:hover { background: #f3f2f5; color: var(--ink); }
  nav a.on { background: var(--violet-wash); color: var(--violet-ink); }
  nav .who { margin-left: auto; display: flex; align-items: center; gap: 14px; font-size: 13px; color: var(--ink-2); white-space: nowrap; }
  nav .who select { padding: 6px 8px; } nav .who form { margin: 0; }
  main { max-width: 1180px; margin: 0 auto; padding: 28px 28px 72px; }
  body.embedded main { padding: 20px 20px 56px; }
  h1 { font-family: "Sora", var(--font); font-size: 24px; line-height: 1.2; letter-spacing: -0.02em; font-weight: 700; margin: 0 0 6px; }
  h1 + .muted { font-size: 14px; max-width: 760px; }
  h2 { font-size: 15px; line-height: 1.3; font-weight: 650; letter-spacing: -0.01em; margin: 0 0 4px; }
  h3 { font-size: 13px; font-weight: 650; margin: 0 0 8px; }
  .muted { color: var(--ink-2); } .small { font-size: 12.5px; }
  .sub { font-size: 12.5px; color: var(--ink-2); margin: 0 0 14px; max-width: 820px; }
  .card { background: var(--card); border-radius: var(--radius); box-shadow: var(--shadow); padding: 20px; min-width: 0; }
  .card + .card, .grid + .card, .card + .grid, .tiles + .card, .card + .tiles, .grid + .grid, .grid + .tiles { margin-top: 16px; }
  .grid { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); margin: 16px 0 0; }
  .tiles > .card, .grid > .card, .two > div { margin-top: 0; }
  .big { font-size: 28px; font-weight: 720; letter-spacing: -0.02em; margin: 4px 0 0; }
  table { width: 100%; border-collapse: collapse; font-size: 13.5px; }
  th, td { text-align: left; padding: 9px 10px; border-bottom: 1px solid var(--line-2); vertical-align: top; }
  th { color: var(--ink-3); font-weight: 600; font-size: 12px; border-bottom-color: var(--line); white-space: nowrap; }
  tr:last-child td { border-bottom: 0; }
  tr:hover td { background: #fafafb; }
  th.num, td.num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  tr:has(.prod) td { vertical-align: middle; }
  table.kv td { padding: 8px 0; } table.kv td:first-child { color: var(--ink-2); }
  .scroll { overflow-x: auto; }
  .pill { display: inline-flex; align-items: center; gap: 4px; padding: 2px 9px; border-radius: 999px; background: #efeef2; color: var(--ink-2); font-size: 12px; font-weight: 560; }
  .pill.ok { background: var(--good-wash); color: var(--good); } .pill.bad { background: var(--bad-wash); color: var(--bad); } .pill.draft { background: var(--warn-wash); color: var(--warn); }
  button, .button { display: inline-flex; align-items: center; gap: 6px; padding: 8px 14px; border-radius: 9px; border: 0; background: #1d1b22; color: #fff;
    font: 600 13px var(--font); cursor: pointer; text-decoration: none; box-shadow: inset 0 1px 0 rgba(255,255,255,.12), 0 1px 2px rgba(0,0,0,.2); }
  button:hover, .button:hover { background: #34313c; }
  button.ghost, .button.ghost { background: #fff; color: var(--ink); box-shadow: inset 0 0 0 1px var(--line), 0 1px 1px rgba(0,0,0,.04); }
  button.ghost:hover, .button.ghost:hover { background: #f7f6f9; }
  button:disabled { opacity: .5; cursor: default; }
  button.link { background: none; box-shadow: none; color: var(--ink-2); padding: 0; font: 600 13px var(--font); text-decoration: underline; }
  input[type=number], input[type=text], input[type=email], input[type=password], select { padding: 8px 10px; border: 1px solid #d6d4dc; border-radius: 8px;
    font: 14px var(--font); background: #fff; color: var(--ink); }
  input:focus-visible, select:focus-visible, button:focus-visible, a:focus-visible { outline: 2px solid var(--violet); outline-offset: 1px; }
  .sample, .banner, .note { display: flex; gap: 10px; align-items: flex-start; padding: 11px 14px; border-radius: 10px; margin: 16px 0 0; font-size: 13.5px; }
  .sample { background: var(--warn-wash); color: #5c4300; box-shadow: inset 0 0 0 1px #f0dea4; }
  .banner, .note { background: #f4f2ff; color: #2c2370; box-shadow: inset 0 0 0 1px #e0dbff; display: block; }
  .row-actions button { padding: 5px 10px; font-size: 12px; }
  .field { margin: 12px 0; } .field label { display: block; font-size: 12.5px; color: var(--ink-2); font-weight: 560; margin-bottom: 5px; }
  .filters { display: flex; flex-wrap: wrap; gap: 10px 20px; align-items: center; margin: 20px 0 0; }
  .filters .lab { font-size: 12.5px; color: var(--ink-3); font-weight: 600; margin-right: -12px; }
  .seg { display: inline-flex; padding: 3px; gap: 2px; background: #e6e5ea; border-radius: 10px; }
  .seg a, .seg button { padding: 5px 12px; border-radius: 7px; color: var(--ink-2); text-decoration: none; font: 560 13px var(--font); background: none; box-shadow: none; }
  .seg a:hover, .seg button:hover { color: var(--ink); background: rgba(255,255,255,.55); }
  .seg a.on, .seg button.on { background: #fff; color: var(--ink); box-shadow: 0 1px 2px rgba(0,0,0,.12), 0 0 0 .5px rgba(0,0,0,.04); }
  .toggle { margin: 16px 0 0; display: flex; align-items: center; gap: 10px; font-size: 12.5px; color: var(--ink-3); font-weight: 600; }
  .tiles { display: grid; gap: 16px; grid-template-columns: repeat(4, minmax(0, 1fr)); margin: 16px 0 0; }
  @media (max-width: 900px) { .tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  @media (max-width: 520px) { .tiles { grid-template-columns: 1fr; } }
  .tile { display: flex; flex-direction: column; }
  .tile .label { color: var(--ink-2); font-size: 13px; font-weight: 560; }
  .tile .value { font-size: 28px; font-weight: 720; letter-spacing: -0.02em; line-height: 1.15; margin-top: 8px; }
  .tile .vs { font-size: 13px; color: var(--ink-2); margin-top: 2px; }
  .tile .sub { font-size: 12.5px; color: var(--ink-3); margin-top: auto; padding-top: 10px; }
  .tile .spark { height: 36px; margin-top: 12px; }
  .badge { display: inline-flex; align-items: center; gap: 5px; padding: 3px 8px; border-radius: 6px; font-size: 12px; font-weight: 600;
    background: #efeef2; color: var(--ink-2); width: fit-content; margin-top: 10px; }
  .badge.good { background: var(--good-wash); color: var(--good); } .badge.bad { background: var(--bad-wash); color: var(--bad); }
  .badge i { font-style: normal; font-size: 10px; }
  .verdict { margin-top: 14px; padding: 12px 14px; border-radius: 10px; background: #f5f4f7; font-size: 13.5px; }
  .verdict.good { background: var(--good-wash); } .verdict.bad { background: var(--bad-wash); }
  .roi-grid { display: grid; grid-template-columns: minmax(250px, .9fr) minmax(300px, 1.1fr); gap: 36px; align-items: start; margin-top: 14px; }
  @media (max-width: 820px) { .roi-grid { grid-template-columns: 1fr; gap: 20px; } }
  .eyebrow { font-size: 12.5px; font-weight: 600; color: var(--ink-2); }
  .hero-num { font-size: 52px; font-weight: 760; letter-spacing: -0.035em; line-height: 1.05; margin: 10px 0 6px; }
  .hero-num.quiet { font-size: 30px; letter-spacing: -0.02em; }
  .range { font-size: 13px; color: var(--ink-2); margin: 0; }
  .bridge .r { display: grid; grid-template-columns: 1fr auto; gap: 2px 16px; padding: 9px 0; border-bottom: 1px solid var(--line-2); font-size: 13.5px; }
  .bridge .r .n { font-variant-numeric: tabular-nums; text-align: right; font-weight: 600; white-space: nowrap; }
  .bridge .r .h { grid-column: 1 / -1; font-size: 12px; color: var(--ink-3); }
  .bridge .r.total { border-bottom: 0; border-top: 1.5px solid var(--ink); margin-top: -1px; font-weight: 700; font-size: 14.5px; }
  .assume { display: flex; flex-wrap: wrap; gap: 12px 18px; align-items: flex-end; margin-top: 18px; padding-top: 16px; border-top: 1px solid var(--line-2); }
  .assume label { display: flex; flex-direction: column; gap: 5px; font-size: 12px; color: var(--ink-2); font-weight: 560; }
  .assume .inp { display: flex; align-items: center; gap: 6px; font-size: 13.5px; color: var(--ink); } .assume input { width: 92px; padding: 6px 8px; }
  .chead { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start; gap: 10px 16px; }
  .legend { display: flex; flex-wrap: wrap; gap: 6px 18px; font-size: 12.5px; color: var(--ink-2); margin: 4px 0 12px; }
  .legend .k { display: inline-block; width: 14px; height: 2px; border-radius: 2px; margin-right: 7px; vertical-align: middle; }
  .legend .k.box { width: 10px; height: 10px; border-radius: 3px; vertical-align: -1px; }
  .legend .k.band { height: 10px; border-radius: 3px; vertical-align: -1px; }
  .legend b { color: var(--ink); font-weight: 650; margin-left: 4px; }
  .chart { position: relative; min-height: 40px; } .chart svg { display: block; }
  .chart .hit { outline: none; cursor: crosshair; } .chart .hit:focus-visible { outline: 2px solid var(--violet); outline-offset: 2px; }
  .chart .empty { padding: 28px 0; color: var(--ink-3); font-size: 13px; text-align: center; }
  .tip { position: absolute; pointer-events: none; background: #fff; border-radius: 10px; padding: 9px 11px; font-size: 12.5px; line-height: 1.6;
    white-space: nowrap; z-index: 5; box-shadow: 0 0 0 1px rgba(23,20,31,.08), 0 8px 24px rgba(23,20,31,.14); }
  .tip .d { color: var(--ink-3); font-size: 12px; } .tip .k { display: inline-block; width: 12px; height: 2px; margin-right: 7px; vertical-align: middle; border-radius: 2px; }
  .tip b { font-weight: 650; margin-right: 4px; } .tip .r { color: var(--ink-3); }
  details.tv summary { cursor: pointer; color: var(--ink-2); font-size: 12.5px; margin-top: 12px; width: fit-content; }
  details.tv[open] summary { margin-bottom: 8px; }
  details.card > summary { cursor: pointer; list-style: none; } details.card > summary::-webkit-details-marker { display: none; }
  details.card > summary h2::after { content: " +"; color: var(--ink-3); font-weight: 500; } details.card[open] > summary h2::after { content: " -"; }
  .rows .r { display: grid; grid-template-columns: minmax(120px, 38%) 1fr; gap: 12px; align-items: center; padding: 4px 0; font-size: 13px; }
  .rows .track { display: flex; align-items: center; gap: 10px; } .rows .barbox { flex: 1; }
  .rows .fill { display: block; height: 12px; background: var(--violet); border-radius: 0 4px 4px 0; min-width: 2px; }
  .rows .num { min-width: 52px; text-align: right; font-variant-numeric: tabular-nums; font-weight: 560; }
  .two { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 22px; }
  .prod { display: flex; gap: 12px; align-items: center; } .prod > span { display: flex; flex-direction: column; }
  img.thumb { width: 40px; height: 52px; object-fit: cover; border-radius: 8px; background: #f3f2f6; display: block; }
  .visit { margin-top: 16px; } .ev { display: flex; gap: 12px; padding: 4px 0; font-size: 13px; } .ev .t { color: var(--ink-3); width: 76px; flex: none; font-variant-numeric: tabular-nums; }
  ol { margin: 0; padding-left: 20px; } li { margin: 3px 0; }
  .guide-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 16px; }
  .bar { height: 8px; border-radius: 99px; background: var(--line-2); overflow: hidden; margin: 10px 0 4px; }
  .bar > i { display: block; height: 100%; background: var(--violet); border-radius: 99px; }
  .steps { margin-top: 10px; }
  .step { display: grid; grid-template-columns: 30px 1fr; gap: 12px; padding: 14px 0; border-top: 1px solid var(--line-2); }
  .step .num { width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; font-weight: 700; font-size: 13px;
    background: var(--violet-wash); color: var(--violet-ink); }
  .step.done .num { background: var(--good-wash); color: var(--good); }
  .step .st { font-weight: 650; font-size: 14px; } .step.done .st { color: var(--ink-2); }
  .step .sact { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-top: 10px; }
  .tlog { display: flex; flex-direction: column; gap: 8px; margin: 12px 0; max-height: 360px; overflow-y: auto; }
  .tlog .m { max-width: 85%; padding: 8px 11px; border-radius: 12px; background: #f4f3f9; font-size: 13.5px; }
  .tlog .m.me { align-self: flex-end; background: var(--violet); color: #fff; }
  .tlog .m .act { display: block; margin-top: 4px; font-size: 12px; color: var(--ink-3); }
  textarea { width: 100%; padding: 8px 10px; border: 1px solid #d6d4dc; border-radius: 8px; font: 13px/1.45 ui-monospace, Menlo, monospace; color: var(--ink); }
  .checks { display: flex; flex-wrap: wrap; gap: 8px 16px; } .checks label { display: flex; align-items: center; gap: 6px; font-size: 13.5px; color: var(--ink); font-weight: 500; }
  .ctl { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 4px 28px; }
  .qa { padding: 10px 0; border-top: 1px solid var(--line-2); } .qa:first-child { border-top: 0; }
  .ev .fix { margin-left: 8px; }
  @media (max-width: 640px) {
    main { padding: 20px 14px 56px; } nav { padding: 0 12px; height: 52px; } nav img.logo { margin-right: 10px; }
    .card { padding: 16px; } h1 { font-size: 21px; } .hero-num { font-size: 40px; } .filters { gap: 8px 14px; }
    .grid { grid-template-columns: 1fr; } .rows .r { grid-template-columns: minmax(96px, 42%) 1fr; }
  }
`;

const HELPERS = `
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pct = (x) => (x == null ? '-' : (x * 100).toFixed(1) + '%');
  const gbp = (x) => new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' }).format(x || 0);
  const usd = (x) => (x == null ? '-' : '$' + Number(x).toFixed(4));
  const sample = new URLSearchParams(location.search).get('sample') === '1';
  // Inside Shopify admin, App Bridge gives a session token that proves who is asking.
  const api = async (path, body) => {
    const headers = body ? { 'content-type': 'application/json' } : {};
    if (window.shopify && window.shopify.idToken) {
      try { headers.authorization = 'Bearer ' + (await window.shopify.idToken()); } catch {}
    }
    const res = await fetch(path, body ? { method: 'POST', headers, body: JSON.stringify(body) } : { headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || res.statusText);
    return data;
  };
  // Inside Shopify admin, links keep the store's host and shop, so App Bridge stays connected.
  (() => {
    const q = new URLSearchParams(location.search);
    const keep = {};
    for (const k of ['embedded', 'host', 'shop', 'locale']) {
      const v = q.get(k) || sessionStorage.getItem('fitAgent:' + k);
      if (v) { keep[k] = v; sessionStorage.setItem('fitAgent:' + k, v); }
    }
    if (!keep.host) return;
    document.addEventListener('click', (e) => {
      const a = e.target.closest && e.target.closest('a[href]');
      if (!a || a.target || a.origin !== location.origin) return;
      const u = new URL(a.href);
      for (const [k, v] of Object.entries(keep)) if (!u.searchParams.has(k)) u.searchParams.set(k, v);
      a.href = u.toString();
    }, true);
  })();
  function toggle() {
    const yours = FITLOOM.storeConnected === false ? '<a aria-disabled="true" title="Connect your Shopify store first" style="opacity:.45;pointer-events:none">Your store</a>' : '<a href="?" class="' + (sample ? '' : 'on') + '">Your store</a>';
    return '<div class="toggle">Data <span class="seg">' + yours + '<a href="?sample=1" class="' + (sample ? 'on' : '') + '">Sample data</a></span></div>' +
      (sample ? '<div class="sample">Sample data: 30,000 made-up visits that show how this page reads at scale. None of these numbers are results. Switch to "Your store" for real visits.</div>' : '');
  }
`;

const PAGES: Record<string, { title: string; body: string; script: string; scriptFile?: string }> = {
  home: {
    title: 'Home',
    body: `<h1>Home</h1><div class="muted">Set Fitloom up, see what is live, and read the last 7 days.</div>
      <div id="guide"></div>
      <div class="grid"><div class="card" id="live">Loading...</div><div class="card" id="week">Loading...</div></div>
      <div class="card" id="testCard"><h2>Test the agent</h2><p class="sub">Ask what a shopper would ask, about any product. Staff tests are not counted in Insights. If an answer is wrong, correct it once and the agent uses your answer from then on.</p>
        <div class="field"><label for="tProduct">Product</label><select id="tProduct" style="min-width:300px;max-width:100%"><option>Loading...</option></select></div>
        <div class="tlog" id="tLog"></div>
        <form id="tForm" style="display:flex;gap:8px"><input type="text" id="tMsg" placeholder="Which size should I get? I usually wear a 12." style="flex:1;min-width:0"><button type="submit">Ask</button></form>
        <div id="tFix" style="margin-top:10px"></div></div>`,
    script: `
      const canEdit = ['owner', 'admin'].includes(FITLOOM.role);
      const step = (n, title, done, body, actions) => '<div class="step' + (done ? ' done' : '') + '"><div class="num">' + (done ? '&#10003;' : n) + '</div><div><div class="st">' + title + '</div><div class="small muted">' + body + '</div>' + (actions && canEdit ? '<div class="sact">' + actions + '</div>' : '') + '</div></div>';
      const post = async (path, body, btn) => { if (btn) btn.disabled = true; try { await api(path, body || {}); } catch (e) { alert(e.message); } load(); };
      let home = null;
      function guide(h) {
        const c = h.charts || { needed: 0, done: 0, noGuide: 0 };
        const steps = [
          [h.connection.connected, 'Connect your Shopify store', h.connection.connected ? 'Connected to <b>' + esc(h.connection.shop) + '</b>.' : 'Install Fitloom from your Shopify admin. The Shopify session is your login: no second sign-up.', ''],
          [!!(h.widget && h.widget.installed), 'Switch Fitloom on in your theme', h.widget && h.widget.installed ? 'On in theme <b>' + esc(h.widget.theme) + '</b>.' : 'Adds Fitloom to your store theme. The App Store version does this with one switch in the theme editor.', h.widget && h.widget.installed ? '' : '<button data-post="/api/admin/widget/install">Switch on</button>'],
          [h.products.total > 0 && h.products.approved >= h.products.total, 'Approve product details', h.products.approved + ' of ' + h.products.total + ' products approved. Fitloom reads each photo and description, and drafts the fit, stretch, fabric, cut and pairings. Approved details save to Shopify.',
            (h.products.details < h.products.total ? '<button data-post="/api/admin/enrich" data-body="{&quot;count&quot;:20}">Draft 20 more</button>' : '') + (h.products.details > h.products.approved ? '<button class="ghost" data-post="/api/admin/approve">Approve all drafts</button>' : '') + '<a class="button ghost" href="BASE/catalogue">Review in Catalogue</a>'],
          [h.chartsOnPages || (c.needed > 0 && c.done >= c.needed), 'Check size charts', h.chartsOnPages ? 'You said your product pages show their own size guides.' : c.done + ' of ' + c.needed + ' sections have a size chart in Fitloom. ' + (c.noGuide ? c.noGuide + ' product pages had no size guide when shoppers checked a size. ' : '') + 'Advice without a size guide is less sure.',
            '<a class="button" href="BASE/catalogue#charts">Add size charts</a>' + (h.chartsOnPages ? '' : '<button class="ghost" data-post="/api/admin/guide" data-body="{&quot;chartsOnPages&quot;:true}">My pages show size guides</button>')],
          [h.live, 'Preview, then launch', h.live ? 'Live for shoppers. ' + h.holdoutPercent + '% of visitors form the comparison group, so Insights can show the real lift.' : 'Only staff see Fitloom now. Preview it on a real product, then launch. At launch, 1 visitor in 10 forms the comparison group: their orders show what you earn without Fitloom.',
            (h.preview ? '<a class="button ghost" target="_blank" rel="noopener" href="' + esc(h.preview.url) + '">Preview on ' + esc(h.preview.title) + '</a>' : '') + (h.live ? '<button class="ghost" data-post="/api/admin/launch" data-body="{&quot;live&quot;:false}">Pause for shoppers</button>' : '<button data-post="/api/admin/launch" data-body="{&quot;live&quot;:true}">Launch</button>')],
        ];
        const done = steps.filter((x) => x[0]).length;
        if (h.guideDismissed) return '<p class="small muted" style="margin:16px 0 0">Setup guide hidden (' + done + ' of 5 done). <button class="link" data-post="/api/admin/guide" data-body="{&quot;dismissed&quot;:false}">Show it</button></p>';
        return '<div class="card" style="margin-top:16px"><div class="guide-head"><h2 style="margin:0">' + (done === 5 ? 'Setup is done' : 'Set up Fitloom in 5 steps') + '</h2><span class="small muted">' + done + ' of 5 done</span></div>' +
          '<div class="bar"><i style="width:' + (done * 20) + '%"></i></div><div class="steps">' + steps.map((x, i) => step(i + 1, x[1], x[0], x[2], x[3])).join('') + '</div>' +
          '<p class="small" style="margin:12px 0 0"><button class="link" data-post="/api/admin/guide" data-body="{&quot;dismissed&quot;:true}">Hide the guide</button></p></div>';
      }
      function live(h) {
        const on = h.widget && h.widget.installed;
        return '<h2>What is live</h2><table class="kv">' +
          '<tr><td>Fitloom on the store</td><td>' + (on ? '<span class="pill ok">On</span>' : '<span class="pill">Off</span>') + '</td></tr>' +
          '<tr><td>Shoppers</td><td>' + (h.live ? 'Everyone, with ' + h.holdoutPercent + '% in the comparison group' : 'Staff preview only') + '</td></tr>' +
          '<tr><td>Try-ons this month</td><td>' + h.tryonsThisMonth.toLocaleString('en-GB') + (h.tryonCap ? ' of ' + h.tryonCap.toLocaleString('en-GB') + ' (your cap)' : ' (no cap set)') + '</td></tr>' +
          '<tr><td>Answers you corrected</td><td>' + h.corrections + '</td></tr>' +
          '<tr><td>Products approved</td><td>' + h.products.approved + ' of ' + h.products.total + '</td></tr></table>' +
          '<p style="margin:12px 0 0"><a href="BASE/setup">Controls and settings</a></p>';
      }
      function week(h) {
        const w = h.week;
        const li = (rows, f) => rows.length ? '<ol>' + rows.map(f).join('') + '</ol>' : '<div class="small muted">None.</div>';
        return '<h2>The last 7 days</h2><p class="sub">The summary Fitloom will email each Monday. Email delivery is not built yet.</p><table class="kv">' +
          '<tr><td>Visitors who used Fitloom</td><td>' + w.usedVisitors + ' of ' + w.visitors + '</td></tr>' +
          '<tr><td>Size checks</td><td>' + w.checks + '</td></tr><tr><td>Try-ons</td><td>' + w.tryons + '</td></tr>' +
          '<tr><td>Orders after using Fitloom</td><td>' + w.ordersAfterUse + '</td></tr></table>' +
          '<h3 style="margin-top:14px">Sizes shoppers needed that were sold out</h3>' + li(w.soldOut, (x) => '<li>' + esc(x.title) + ', ' + esc(x.size) + ' <span class="muted">(' + x.n + ')</span></li>') +
          '<h3 style="margin-top:12px">Pages with no size guide</h3>' + li(w.noGuide, (x) => '<li>' + esc(x.title) + ' <span class="muted">(' + x.n + ')</span></li>') +
          '<h3 style="margin-top:12px">Questions passed to your team</h3>' + li(w.passedOn, (x) => '<li>' + esc(x.text) + ' <span class="muted">(' + x.n + ')</span></li>') +
          '<p style="margin:12px 0 0"><a href="BASE/insights">All of Insights</a></p>';
      }
      async function load() {
        try {
          home = await api('/api/admin/home');
        } catch (e) {
          // No store yet: what connecting gives, and the sample reports.
          document.getElementById('guide').innerHTML = '<div class="card" style="margin-top:16px"><h2>Set up Fitloom in 5 steps</h2><div class="bar"><i style="width:0"></i></div><div class="steps">' +
            step(1, 'Connect your Shopify store', false, 'Store connections open with the Shopify App Store release. Fitloom is in beta: we connect your store with you.', '') +
            step(2, 'Switch Fitloom on in your theme', false, 'One switch in the theme editor.', '') +
            step(3, 'Approve product details', false, 'Fitloom drafts fit, stretch, fabric and pairings for your products. You approve them.', '') +
            step(4, 'Check size charts', false, 'Add a chart for any section whose pages have none.', '') +
            step(5, 'Preview, then launch', false, 'Staff see it first. At launch, 1 visitor in 10 forms the comparison group.', '') +
            '</div><p style="margin:12px 0 0"><a class="button" href="BASE/insights?sample=1">See sample Insights</a></p></div>';
          document.getElementById('live').innerHTML = '<h2>What is live</h2><p class="muted">Nothing yet: no store is connected.</p>';
          document.getElementById('week').innerHTML = '<h2>The last 7 days</h2><p class="muted">Your weekly summary starts when the store is live.</p>';
          document.getElementById('testCard').style.display = 'none';
          return;
        }
        document.getElementById('guide').innerHTML = guide(home);
        document.getElementById('live').innerHTML = live(home);
        document.getElementById('week').innerHTML = week(home);
      }
      document.addEventListener('click', (e) => {
        const b = e.target.closest('[data-post]');
        if (!b) return;
        e.preventDefault();
        post(b.dataset.post, b.dataset.body ? JSON.parse(b.dataset.body) : {}, b);
      });
      // Test chat, with a correction form for a wrong answer.
      const tLog = document.getElementById('tLog');
      let tHistory = [];
      api('/api/admin/products').then((ps) => {
        document.getElementById('tProduct').innerHTML = ps.map((p) => '<option value="' + esc(p.handle) + '">' + esc(p.title) + '</option>').join('');
      }).catch(() => {});
      document.getElementById('tProduct').addEventListener('change', () => { tHistory = []; tLog.innerHTML = ''; });
      document.getElementById('tForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const input = document.getElementById('tMsg');
        const text = input.value.trim();
        if (!text) return;
        input.value = '';
        tHistory.push({ role: 'user', text });
        tLog.insertAdjacentHTML('beforeend', '<div class="m me">' + esc(text) + '</div>');
        const wait = document.createElement('div'); wait.className = 'm'; wait.textContent = '...'; tLog.appendChild(wait);
        try {
          const r = await api('/api/admin/test-chat', { handle: document.getElementById('tProduct').value, messages: tHistory });
          tHistory.push({ role: 'agent', text: r.reply });
          wait.innerHTML = esc(r.reply) + (r.action && r.action.type ? '<span class="act">The panel would start: ' + esc(r.action.type) + '</span>' : '') +
            (canEdit ? '<span class="act"><button class="link" data-fixq="' + esc(text) + '">Correct this answer</button></span>' : '');
        } catch (err) { wait.textContent = err.message; }
        tLog.scrollTop = tLog.scrollHeight;
      });
      document.addEventListener('click', (e) => {
        const q = e.target.dataset && e.target.dataset.fixq;
        if (!q) return;
        document.getElementById('tFix').innerHTML = '<div class="banner"><b>Correct the answer</b><div class="field"><label>Question</label><input type="text" id="fixQ" style="width:100%" value="' + esc(q) + '"></div>' +
          '<div class="field"><label>The right answer</label><textarea id="fixA" rows="3" style="font-family:inherit"></textarea></div><button id="fixSave">Save the answer</button> <span id="fixMsg" class="small muted"></span></div>';
        document.getElementById('fixSave').onclick = async () => {
          try { await api('/api/admin/correction', { q: document.getElementById('fixQ').value, a: document.getElementById('fixA').value }); document.getElementById('fixMsg').textContent = 'Saved. The agent uses it from now on.'; load(); }
          catch (err) { document.getElementById('fixMsg').textContent = err.message; }
        };
      });
      load();`,
  },
  connect: {
    title: 'Connect your store',
    body: `<h1>Connect your Shopify store</h1><div class="muted">Your workspace shows sample data until a store is connected.</div>
      <div class="grid"><div class="card"><h2>What happens when you connect</h2><ol>
        <li>You install Fitloom from your Shopify admin.</li>
        <li>Fitloom reads your products, sizes and photos, and adds details you approve: fit, fabric, cut and pairings.</li>
        <li>You switch the fitting room on. One visitor in ten forms the comparison group, so you can see the real lift.</li></ol></div>
      <div class="card"><h2>Store connections open soon</h2><p class="muted">Fitloom is in beta. Store connections open with the Shopify App Store release. Meanwhile, every report works with the sample data.</p>
        <p><a class="button" href="BASE/insights?sample=1">See sample Insights</a> <a class="button" style="background:#fff;color:#111" href="BASE/conversations?sample=1">See sample conversations</a></p></div></div>`,
    script: '',
  },
  team: {
    title: 'Team',
    body: `<h1>Team</h1><div class="muted">People who can see this workspace. Viewers see the reports. Admins also change settings and the catalogue. Owners also manage the team.</div>
      <div class="card" style="margin-top:16px"><h2>Members</h2><div id="members">Loading...</div></div>
      <div class="card" style="margin-top:14px" id="inviteCard"><h2>Invite someone</h2>
        <div class="field"><label for="invEmail">Email</label><input type="email" id="invEmail" placeholder="name@brand.com" style="width:280px"></div>
        <div class="field"><label for="invRole">Role</label><select id="invRole"><option value="viewer">Viewer</option><option value="admin">Admin</option><option value="owner">Owner</option></select></div>
        <button id="invite">Create invite link</button> <span id="invMsg" class="muted small"></span>
        <div id="invOut" style="margin-top:10px"></div></div>
      <div class="card" style="margin-top:14px"><h2>Invites waiting</h2><div id="invites">Loading...</div></div>`,
    script: `
      const roleSelect = (id, role, disabled) => '<select data-user="' + id + '"' + (disabled ? ' disabled' : '') + '>' + ['owner', 'admin', 'viewer'].map((r) => '<option value="' + r + '"' + (r === role ? ' selected' : '') + '>' + r + '</option>').join('') + '</select>';
      const when = (t) => (t ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '-');
      async function load() {
        try {
          const t = await api('/api/team');
          const owner = t.role === 'owner';
          document.getElementById('inviteCard').style.display = t.role === 'viewer' ? 'none' : '';
          if (!owner) document.querySelector('#invRole option[value=owner]').remove();
          document.getElementById('members').innerHTML = '<table><tr><th>Name</th><th>Email</th><th>Role</th><th>Last login</th><th></th></tr>' + t.members.map((m) =>
            '<tr><td>' + esc(m.name) + (m.id === t.you ? ' <span class="pill">you</span>' : '') + '</td><td>' + esc(m.email) + '</td><td>' + roleSelect(m.id, m.role, !owner) + '</td><td>' + when(m.last_login) + '</td><td class="row-actions">' +
            (owner || m.id === t.you ? '<button class="ghost" data-remove="' + m.id + '">' + (m.id === t.you ? 'Leave' : 'Remove') + '</button>' : '') + '</td></tr>').join('') + '</table>';
          document.getElementById('invites').innerHTML = t.invites.length ? '<table><tr><th>Email</th><th>Role</th><th>Ends</th><th></th></tr>' + t.invites.map((i) =>
            '<tr><td>' + esc(i.email) + '</td><td>' + esc(i.role) + '</td><td>' + when(i.expires) + '</td><td class="row-actions">' + (t.role !== 'viewer' ? '<button class="ghost" data-revoke="' + esc(i.id) + '">Cancel</button>' : '') + '</td></tr>').join('') + '</table>' : '<span class="muted">None.</span>';
        } catch (e) { document.getElementById('members').textContent = e.message; document.getElementById('invites').textContent = ''; }
      }
      document.addEventListener('change', async (e) => {
        const id = e.target.dataset && e.target.dataset.user;
        if (!id) return;
        try { await api('/api/team/role', { userId: Number(id), role: e.target.value }); } catch (err) { alert(err.message); }
        load();
      });
      document.addEventListener('click', async (e) => {
        const remove = e.target.dataset && e.target.dataset.remove, revoke = e.target.dataset && e.target.dataset.revoke;
        if (remove && confirm('Remove this person from the workspace?')) { try { await api('/api/team/remove', { userId: Number(remove) }); } catch (err) { alert(err.message); } load(); }
        if (revoke) { await api('/api/team/revoke', { id: revoke }); load(); }
      });
      document.getElementById('invite').onclick = async () => {
        const msg = document.getElementById('invMsg'), out = document.getElementById('invOut');
        msg.textContent = ''; out.innerHTML = '';
        try {
          const r = await api('/api/team/invite', { email: document.getElementById('invEmail').value, role: document.getElementById('invRole').value });
          out.innerHTML = '<div class="banner">Send this link to your teammate. It works once, for ' + r.expiresDays + ' days, for that email only.<br><input type="text" readonly style="width:100%;margin-top:8px" value="' + esc(r.link) + '" onclick="this.select()"></div>';
          document.getElementById('invEmail').value = '';
          load();
        } catch (e) { msg.textContent = e.message; }
      };
      load();`,
  },
  account: {
    title: 'Account',
    body: `<h1>Account</h1><div class="muted">Your profile, your password and this workspace.</div>
      <div class="grid"><div class="card"><h2>Profile</h2>
        <div class="field"><label for="name">Name</label><input type="text" id="name" style="width:260px"></div>
        <div class="field"><label>Email</label><span id="email"></span></div>
        <button id="saveName">Save</button> <span id="nameMsg" class="muted small"></span></div>
      <div class="card"><h2>Password</h2>
        <div class="field"><label for="current">Current password</label><input type="password" id="current" autocomplete="current-password" style="width:260px"></div>
        <div class="field"><label for="next">New password (at least 10 characters)</label><input type="password" id="next" autocomplete="new-password" style="width:260px"></div>
        <button id="savePw">Change password</button> <span id="pwMsg" class="muted small"></span></div></div>
      <div class="card"><h2>Workspace</h2><div id="ws">Loading...</div></div>`,
    script: `
      api('/api/me').then((m) => {
        document.getElementById('name').value = m.user ? m.user.name : '';
        document.getElementById('email').textContent = m.user ? m.user.email : '-';
        document.getElementById('ws').innerHTML = '<p><b>' + esc(m.workspace ? m.workspace.name : '-') + '</b> · your role: ' + esc(m.role) + '</p><p class="muted">' +
          (m.storeConnected ? 'Connected to your Shopify store.' : 'No store connected yet. Reports show sample data.') + '</p>';
      }).catch((e) => (document.getElementById('ws').textContent = e.message));
      document.getElementById('saveName').onclick = async () => {
        const msg = document.getElementById('nameMsg');
        try { await api('/api/account/name', { name: document.getElementById('name').value }); msg.textContent = 'Saved.'; } catch (e) { msg.textContent = e.message; }
      };
      document.getElementById('savePw').onclick = async () => {
        const msg = document.getElementById('pwMsg');
        try {
          await api('/api/account/password', { current: document.getElementById('current').value, next: document.getElementById('next').value });
          msg.textContent = 'Changed. Other devices are signed out.';
          document.getElementById('current').value = ''; document.getElementById('next').value = '';
        } catch (e) { msg.textContent = e.message; }
      };`,
  },
  insights: {
    title: 'Insights',
    body: '<h1>Insights</h1><div class="muted">How shoppers use Fitloom, what it changes, and what it costs.</div><div class="filters" id="filters"></div><div id="out">Loading...</div>',
    script: '',
    scriptFile: 'insights.js',
  },
  conversations: {
    title: 'Conversations',
    body: '<h1>Conversations</h1><div class="muted">Each visit where a shopper used the agent: what they did, what the agent called, and what it cost. Correct a wrong answer once, and the agent uses your answer from then on.</div><div id="t"></div><div class="card" id="answers" style="margin-top:16px">Loading...</div><div id="out">Loading...</div>',
    script: `
      document.getElementById('t').innerHTML = toggle();
      const when = (t) => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ', ' + new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
      const describe = (e) => {
        const p = e.props || {};
        switch (e.event) {
          case 'page_view': return 'Viewed ' + (p.handle ? 'product ' + p.handle : e.page) + (p.aiSource ? ' (from ' + p.aiSource + ')' : '');
          case 'badge_shown': return 'Saw the fit badge: size ' + p.size + ', colour ' + p.colour + '/5, shape ' + p.shape + '/5';
          case 'panel_open': return 'Opened the assistant';
          case 'advice_shown': return 'Got size ' + p.size + ' (' + p.confidence + ' confidence), colour ' + p.colour + '/5, shape ' + p.shape + '/5' + (p.inStock ? '' : ', size sold out');
          case 'tryon_start': return 'Started a ' + p.kind + ' try-on: ' + (p.titles || []).join(', ');
          case 'tryon_done': return 'Try-on ready in ' + (p.ms / 1000).toFixed(1) + 's' + (p.cached ? ' (saved image)' : '');
          case 'tryon_fail': return 'Try-on failed: ' + p.error;
          case 'match_request': return 'Asked for ' + (p.mode === 'similar' ? 'similar items' : 'items that go with it') + (p.want ? ': ' + p.want : '');
          case 'match_shown': return 'Saw ' + (p.handles || []).length + ' suggestions';
          case 'match_click': return 'Clicked ' + p.action + ' on ' + p.handle;
          case 'add_to_cart': return 'Added ' + p.handle + ' size ' + p.size + ' to bag (from ' + p.source + ')';
          case 'outfit_build': return 'Built an outfit of ' + p.count + ' items';
          case 'question': return 'Asked: "' + p.text + '"';
          case 'answer': return (p.text ? 'Agent: "' + p.text + '"' : 'Agent answered') + (p.action ? ' and started ' + p.action : '') + (p.handedOff ? ' (passed to the team)' : '');
          case 'size_quick': return 'Gave a usual size in one tap';
          case 'hint_shown': return 'Saw the fit hint' + (p.sizing ? ': ' + p.sizing : '');
          case 'nudge_shown': return 'Got a size nudge (' + p.reason + ')';
          case 'look_add': return 'Added a whole look to the bag (' + p.count + ' pieces)';
          case 'look_share': return 'Shared a look';
          case 'offer_apply': return 'Applied the look offer ' + p.code;
          case 'order_lookup': return p.found ? 'Checked an order' : 'Order check found nothing';
          case 'handoff': return 'Passed to the team (' + p.via + ')';
          case 'fit_feedback': return 'Said ' + p.handle + ' in size ' + p.size + ' was ' + ({ small: 'too small', right: 'just right', large: 'too big' }[p.verdict] || p.verdict);
          case 'exchange_start': return 'Said it does not fit: ' + p.from + ' to ' + p.to;
          case 'exchange_book': return 'Booked a swap to ' + p.size + ' (demo)';
          case 'profile_saved': return 'Saved a fit profile';
          case 'order': return 'Ordered ' + gbp(p.value) + (p.name ? ' (' + p.name + ')' : '');
          case 'model_cost': return 'Model call: ' + (p.feature || 'other') + ' (' + usd(p.usd) + ')';
          default: return e.event;
        }
      };
      const canEdit = ['owner', 'admin'].includes(FITLOOM.role);
      async function loadAnswers() {
        const box = document.getElementById('answers');
        try {
          const list = await api('/api/admin/corrections');
          box.innerHTML = '<h2>Your answers (' + list.length + ')</h2><p class="sub">The agent gives these answers when a shopper asks the same thing.</p>' +
            (list.length ? list.map((c) => '<div class="qa"><div><b>' + esc(c.q) + '</b></div><div>' + esc(c.a) + '</div>' + (canEdit ? '<button class="link small" data-del="' + esc(c.id) + '">Remove</button>' : '') + '</div>').join('') : '<div class="small muted">None yet. Use "Correct" next to an answer below, or the test chat on Home.</div>');
        } catch (e) { box.innerHTML = '<h2>Your answers</h2><div class="small muted">' + esc(e.message) + '</div>'; }
      }
      document.addEventListener('click', async (e) => {
        const del = e.target.dataset && e.target.dataset.del;
        if (del) { await api('/api/admin/correction/delete', { id: del }); return loadAnswers(); }
        const q = e.target.dataset && e.target.dataset.q;
        if (!q) return;
        const a = prompt('The right answer to: "' + q + '"');
        if (!a) return;
        try { await api('/api/admin/correction', { q, a }); loadAnswers(); } catch (err) { alert(err.message); }
      });
      loadAnswers();
      api('/api/sessions?sample=' + (sample ? 1 : 0)).then((visits) => {
        if (!visits.length) return (document.getElementById('out').innerHTML = '<div class="card muted">No visits with the agent yet.</div>');
        document.getElementById('out').innerHTML = visits.map((v) => {
          const cost = v.calls.reduce((a, c) => a + c.costUsd, 0);
          return '<div class="card visit"><div><b>' + when(v.start) + '</b> <span class="pill">' + esc(v.source || 'store') + '</span> <span class="pill">' + (v.grp === 'holdout' ? 'no agent' : 'agent') + '</span> <span class="muted small">' + esc(v.shop) + '</span></div>' +
            v.events.map((e, n) => {
              // A wrong answer: the merchant writes the right one, tied to the shopper's question just before it.
              const q = e.event === 'answer' && e.props && e.props.text && !sample ? (v.events.slice(0, n).reverse().find((x) => x.event === 'question') || {}).props : null;
              const fix = q && q.text && canEdit ? '<button class="link fix" data-q="' + esc(q.text) + '">Correct</button>' : '';
              return '<div class="ev"><span class="t">' + new Date(e.ts).toLocaleTimeString('en-GB') + '</span><span>' + esc(describe(e)) + fix + '</span></div>';
            }).join('') +
            (v.calls.length ? '<div class="small muted" style="margin-top:6px">Model calls: ' + v.calls.map((c) => esc(c.feature) + ' (' + esc(c.model) + ', ' + (c.ms / 1000).toFixed(1) + 's)').join(' · ') + '. Total ' + usd(cost) + '</div>' : '') + '</div>';
        }).join('');
      }).catch((e) => (document.getElementById('out').textContent = e.message));`,
  },
  catalogue: {
    title: 'Catalogue',
    body: `<h1>Catalogue</h1><div class="muted">The AI reads each product's photo and text and adds the details the agent needs. You check them, then approve. Approved details save to the product in Shopify.</div>
      <div style="margin:14px 0"><button id="enrich">Add details to 20 more products</button> <button class="ghost" id="approve">Approve all drafts</button> <span id="msg" class="muted"></span></div>
      <div class="card" id="charts"><h2>Size charts</h2><p class="sub">One chart per section and category. Fitloom uses it on product pages that show no size guide of their own. Paste the chart, or read it from a photo or screenshot, then check it and save.</p><div id="chartList">Loading...</div></div>
      <div id="out" class="card" style="margin-top:16px">Loading...</div>`,
    script: `
      let products = [];
      const cell = (d) => !d ? '<span class="muted">Not yet</span>' :
        '<div><b>' + esc(d.category) + '</b> · ' + esc(d.cut || 'cut not set') + ' · ' + esc(d.fit) + ' fit · stretch ' + esc(d.stretch) + ' · ' + esc(d.fabric) + '</div><div class="small">' + esc(d.colourFamily) + ', ' + esc(d.pattern) + ' · ' + esc((d.occasion || []).join(', ')) + '</div>' +
        '<div class="small muted">Goes with: ' + esc((d.pairsWith || []).join(', ')) + '</div><div class="small muted">' + esc(d.fitNotes || '') + '</div>';
      async function load() {
        try {
          products = await api('/api/admin/products');
          const done = products.filter((p) => p.details).length, ok = products.filter((p) => p.details?.status === 'approved').length;
          document.getElementById('msg').textContent = products.length + ' products, ' + done + ' with details, ' + ok + ' approved.';
          document.getElementById('out').innerHTML = '<table><tr><th></th><th>Product</th><th>Stock</th><th>Details from the AI</th><th>Status</th></tr>' +
            products.map((p) => '<tr><td>' + (p.image ? '<img class="thumb" src="' + esc(p.image) + '&width=120">' : '') + '</td><td><b>' + esc(p.title) + '</b><div class="small muted">' + esc(p.type) + '</div></td><td>' + (p.stock ?? '-') + '</td><td>' + cell(p.details) + '</td><td>' +
              (p.details ? '<span class="pill ' + (p.details.status === 'approved' ? 'ok' : 'draft') + '">' + p.details.status + '</span>' : '') + '</td></tr>').join('') + '</table>';
        } catch (e) { document.getElementById('out').innerHTML = '<span class="pill bad">Not connected</span> ' + esc(e.message) + ' <a href="/admin/setup">Open Setup</a>'; }
      }
      async function loadCharts() {
        const box = document.getElementById('chartList');
        try {
          const v = await api('/api/admin/size-charts');
          box.innerHTML = (v.sections.length ? '<table><tr><th>Section</th><th class="num">Products</th><th>Chart</th><th></th></tr>' + v.sections.map((x) =>
            '<tr><td><b>' + esc(x.label) + '</b></td><td class="num">' + x.count + '</td><td>' + (x.hasChart ? '<span class="pill ok">Added</span>' : '<span class="pill">None</span>') + '</td><td class="row-actions"><button class="ghost" data-chart="' + esc(x.key) + '">' + (x.hasChart ? 'Edit' : 'Add') + '</button></td></tr>' +
            '<tr data-editor="' + esc(x.key) + '" hidden><td colspan="4"><textarea rows="7" placeholder="Size, Bust (cm), Waist (cm), Hips (cm)&#10;8, 84, 66, 92&#10;10, 89, 71, 97">' + esc(x.chart) + '</textarea>' +
            '<div class="row-actions" style="display:flex;gap:8px;align-items:center;margin-top:8px"><button data-save="' + esc(x.key) + '">Save chart</button><label class="button ghost" style="cursor:pointer">Read from an image<input type="file" accept="image/png,image/jpeg,image/webp" data-read="' + esc(x.key) + '" hidden></label><span class="small muted" data-note="' + esc(x.key) + '"></span></div></td></tr>').join('') + '</table>'
            : '<div class="muted small">Approve product details first: the sections come from them.</div>') +
            (v.noGuide.length ? '<h3 style="margin-top:16px">Product pages with no size guide, last 90 days</h3><ol>' + v.noGuide.map((x) => '<li>' + esc(x.title) + ' <span class="muted">(' + x.n + ' size checks)</span></li>').join('') + '</ol>' : '');
        } catch (e) { box.textContent = e.message; }
      }
      document.addEventListener('click', async (e) => {
        const open = e.target.dataset && e.target.dataset.chart;
        if (open) { const row = document.querySelector('[data-editor="' + open + '"]'); row.hidden = !row.hidden; return; }
        const save = e.target.dataset && e.target.dataset.save;
        if (!save) return;
        const note = document.querySelector('[data-note="' + save + '"]');
        try { await api('/api/admin/size-chart', { key: save, chart: document.querySelector('[data-editor="' + save + '"] textarea').value }); note.textContent = 'Saved.'; loadCharts(); }
        catch (err) { note.textContent = err.message; }
      });
      document.addEventListener('change', async (e) => {
        const key = e.target.dataset && e.target.dataset.read;
        if (!key || !e.target.files[0]) return;
        const note = document.querySelector('[data-note="' + key + '"]');
        note.textContent = 'Reading the chart...';
        const image = await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(e.target.files[0]); });
        try {
          const out = await api('/api/admin/size-chart/read', { image });
          document.querySelector('[data-editor="' + key + '"] textarea').value = out.table;
          note.textContent = 'Read it (' + out.unit + '). Check every number, then save.';
        } catch (err) { note.textContent = err.message; }
      });
      loadCharts();
      if (location.hash === '#charts') setTimeout(() => document.getElementById('charts').scrollIntoView(), 300);
      document.getElementById('enrich').onclick = async (e) => {
        e.target.disabled = true; document.getElementById('msg').textContent = 'Adding details...';
        try { const r = await api('/api/admin/enrich', {}); document.getElementById('msg').textContent = r.done + ' products updated.'; } catch (err) { document.getElementById('msg').textContent = err.message; }
        e.target.disabled = false; load();
      };
      document.getElementById('approve').onclick = async () => {
        try { const r = await api('/api/admin/approve', {}); document.getElementById('msg').textContent = r.approved + ' approved and saved to Shopify.'; } catch (err) { document.getElementById('msg').textContent = err.message; }
        load();
      };
      load();`,
  },
  setup: {
    title: 'Setup',
    body: `<h1>Setup</h1><div class="muted">Connect the store, switch the agent on, and set the comparison group.</div>
      <div class="grid"><div class="card" id="conn">Checking the store...</div><div class="card" id="widget">Checking the theme...</div></div>
      <div class="grid"><div class="card"><h2>Comparison group</h2><div class="muted small">Share of visitors who never see the agent. Their orders show what the store earns without it.</div>
        <p><input type="number" id="holdout" min="0" max="50" style="width:70px"> % <button class="ghost" id="save">Save</button> <span id="saved" class="muted"></span></p></div>
        <div class="card"><h2>Orders</h2><div class="muted small">Reads recent orders and links them to visits through the cart tags.</div><p><button class="ghost" id="sync">Read orders now</button> <span id="synced" class="muted"></span></p></div></div>
      <div class="card" id="controls"><h2>Controls</h2><p class="sub">What shoppers see and where. Changes reach the store within 5 minutes.</p><div id="ctl">Loading...</div></div>
      <div class="card"><h2>What the merchant never has to touch</h2><div class="muted">Model choice, prompts, try-on image settings and cost controls. The agent stores no shopper photos, measurements or skin tones: they stay in the shopper's browser.</div></div>`,
    script: `
      async function load() {
        const s = await api('/api/admin/status');
        document.getElementById('conn').innerHTML = '<h2>Store connection</h2>' + (s.connection.connected
          ? '<span class="pill ok">Connected</span> <b>' + esc(s.connection.shop.name) + '</b> (' + esc(s.connection.shop.myshopifyDomain) + ')<div class="small muted">Access through ' + esc(s.connection.method) + '.</div>'
          : '<span class="pill bad">Not connected</span><div class="small" style="margin:8px 0">' + esc(s.connection.error) + '</div>' +
            (s.canSignIn ? '<a class="button" href="/auth/start">Connect with Shopify sign-in</a><div class="small muted" style="margin-top:6px">Use this if the store is not in the same Dev Dashboard organization as the app.</div>' : ''));
        document.getElementById('widget').innerHTML = '<h2>Agent on the store</h2>' + (s.widget
          ? (s.widget.installed ? '<span class="pill ok">On</span> in theme <b>' + esc(s.widget.theme) + '</b><div class="small muted">Loads from ' + esc(s.widget.serverInSnippet) + '</div><p><button class="ghost" id="remove">Switch off</button></p>'
            : '<span class="pill">Off</span><div class="small muted">Adds one line to the theme that loads the agent from ' + esc(s.publicUrl) + '.</div><p><button id="install">Switch on</button></p>')
          : '<span class="muted">Connect the store first.</span>');
        document.getElementById('holdout').value = s.settings.holdoutPercent;
        const act = (id, path) => { const b = document.getElementById(id); if (b) b.onclick = async () => { b.disabled = true; try { await api(path, {}); } catch (e) { alert(e.message); } load(); }; };
        act('install', '/api/admin/widget/install'); act('remove', '/api/admin/widget/remove');
      }
      document.getElementById('save').onclick = async () => { await api('/api/admin/settings', { holdoutPercent: Number(document.getElementById('holdout').value) }); document.getElementById('saved').textContent = 'Saved.'; };
      document.getElementById('sync').onclick = async () => { try { const r = await api('/api/admin/sync-orders', {}); document.getElementById('synced').textContent = r.checked + ' orders read, ' + r.added + ' new linked to visits.'; } catch (e) { document.getElementById('synced').textContent = e.message; } };
      load().catch((e) => (document.getElementById('conn').textContent = e.message));
      // Controls: button text and a text test, position, try-on by group and product, the monthly cap,
      // collection buttons, the look offer, Klaviyo events and the hand-off link.
      async function loadControls() {
        const box = document.getElementById('ctl');
        try {
          const { controls: c, groups, tryonsThisMonth } = await api('/api/admin/controls');
          const groupName = { tops: 'Tops', bottoms: 'Trousers, jeans, skirts, shorts', dresses: 'Dresses and jumpsuits', outerwear: 'Jackets and coats', shoes: 'Shoes', accessories: 'Accessories' };
          box.innerHTML = '<div class="ctl">' +
            '<div><div class="field"><label for="cText">Button text on product pages</label><input type="text" id="cText" maxlength="28" value="' + esc(c.launcherText) + '" style="width:100%"></div>' +
            '<div class="field"><label for="cTextB">Test a second text (optional)</label><input type="text" id="cTextB" maxlength="28" placeholder="For example: Try it on" value="' + esc(c.copyTestB) + '" style="width:100%"><div class="small muted" style="margin-top:4px">Half of the shoppers see each text. Insights shows which one opens Fitloom more.</div></div>' +
            '<div class="field"><label for="cPos">Button position</label><select id="cPos"><option value="right"' + (c.position === 'right' ? ' selected' : '') + '>Bottom right</option><option value="left"' + (c.position === 'left' ? ' selected' : '') + '>Bottom left</option></select></div>' +
            '<div class="field"><label><input type="checkbox" id="cCards"' + (c.collectionButtons ? ' checked' : '') + '> "Try on" buttons on collection pages</label></div></div>' +
            '<div><div class="field"><label>Try-on is on for</label><div class="checks">' + groups.map((g) => '<label><input type="checkbox" data-group="' + g + '"' + (c.tryonOff.includes(g) ? '' : ' checked') + '> ' + esc(groupName[g] || g) + '</label>').join('') + '</div>' +
            '<div class="small muted" style="margin-top:4px">Underwear, shapewear and swimwear never have try-on. Size advice stays on for every group.</div></div>' +
            '<div class="field"><label for="cHidden">No try-on for these products (one handle per line)</label><textarea id="cHidden" rows="3">' + esc(c.hidden.join('\\n')) + '</textarea><div class="small muted">Or add the tag fitloom-no-tryon to a product in Shopify.</div></div>' +
            '<div class="field"><label for="cCap">Monthly try-on cap (0 = no cap)</label><input type="number" id="cCap" min="0" value="' + c.tryonCap + '" style="width:120px"> <span class="small muted">' + tryonsThisMonth.toLocaleString('en-GB') + ' try-ons this month. At the cap, size advice and matches go on.</span></div></div>' +
            '<div><div class="field"><label for="cCode">Offer after a look try-on: discount code</label><input type="text" id="cCode" maxlength="40" placeholder="LOOK10" value="' + esc(c.offerCode) + '" style="width:160px"> <div class="small muted" style="margin-top:4px">Make the code in Shopify Discounts first. Shoppers see it after they try on two or more pieces together.</div></div>' +
            '<div class="field"><label for="cOffer">Offer text</label><input type="text" id="cOffer" maxlength="80" placeholder="10% off when you buy the whole look" value="' + esc(c.offerText) + '" style="width:100%"></div>' +
            '<div class="field"><label><input type="checkbox" id="cKlaviyo"' + (c.klaviyo ? ' checked' : '') + '> Send Fitloom events to Klaviyo, when your store runs it</label><div class="small muted">Fitloom Tried On, Size Checked, Added Look and Shared Look. Use them in your Klaviyo flows.</div></div>' +
            '<div class="field"><label for="cContact">"Talk to the team" goes to</label><input type="text" id="cContact" value="' + esc(c.contactUrl) + '" style="width:100%"><div class="small muted">If your store runs Shopify Inbox, Gorgias, Zendesk, Intercom, Tidio or Crisp, Fitloom opens that chat instead.</div></div></div>' +
            '</div><p style="margin:6px 0 0"><button id="saveCtl">Save controls</button> <span id="ctlMsg" class="small muted"></span></p>';
          document.getElementById('saveCtl').onclick = async () => {
            const msg = document.getElementById('ctlMsg');
            try {
              await api('/api/admin/controls', {
                launcherText: document.getElementById('cText').value, copyTestB: document.getElementById('cTextB').value,
                position: document.getElementById('cPos').value, collectionButtons: document.getElementById('cCards').checked,
                tryonOff: [...document.querySelectorAll('[data-group]')].filter((x) => !x.checked).map((x) => x.dataset.group),
                hidden: document.getElementById('cHidden').value, tryonCap: Number(document.getElementById('cCap').value),
                offerCode: document.getElementById('cCode').value, offerText: document.getElementById('cOffer').value,
                klaviyo: document.getElementById('cKlaviyo').checked, contactUrl: document.getElementById('cContact').value,
              });
              await loadControls();
              document.getElementById('ctlMsg').textContent = 'Saved. The store shows the change within 5 minutes.';
            } catch (e) { msg.textContent = e.message; }
          };
        } catch (e) { box.textContent = e.message; }
      }
      loadControls();`,
  },
  survey: {
    title: 'Shopper research',
    body: `<h1>Shopper research</h1><div class="muted">Answers to the questionnaire at <a href="/survey" target="_blank" rel="noopener">/survey</a>. Anonymous unless the shopper left an email.</div>
      <p style="margin:14px 0"><button class="ghost" id="csv">Download CSV</button> <span id="count" class="muted small"></span></p><div id="out">Loading...</div>`,
    script: `
      const QUESTIONS = {
        q1: '1. How often do you buy clothes online?',
        q2: '2. The last item you sent back, and why',
        q3: '3. How you choose your size',
        q4: '4. What made you sure of a size',
        q5: '5. Tried clothes on online before',
        q6: '6. Adding a full-length photo to a store: feelings and trust',
        q7: '7. Used an AI assistant to shop for clothes',
        q8: '8. Tells the store how a delivery went',
      };
      const CLOSED = ['q1', 'q3', 'q5', 'q7', 'q8'];
      let rows = [];
      const when = (t) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + ' ' + new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
      function tally(key) {
        const counts = {};
        for (const r of rows) for (const v of [].concat(r[key] || [])) if (v) counts[v] = (counts[v] || 0) + 1;
        const list = Object.entries(counts).sort((a, b) => b[1] - a[1]);
        return list.length ? '<table>' + list.map(([v, n]) => '<tr><td>' + esc(v) + '</td><td class="num">' + n + '</td></tr>').join('') + '</table>' : '<div class="small muted">No answers yet.</div>';
      }
      function openAnswers(key, extra) {
        const items = rows.filter((r) => r[key] || (extra && r[extra])).map((r) => '<div class="qa"><div class="small muted">' + when(r.ts) + (r[extra] ? ' · ' + esc(r[extra]) : '') + '</div><div>' + esc(r[key] || '') + '</div></div>');
        return items.length ? items.join('') : '<div class="small muted">No answers yet.</div>';
      }
      async function load() {
        try {
          rows = await api('/api/admin/survey');
          document.getElementById('count').textContent = rows.length + (rows.length === 1 ? ' response' : ' responses');
          const extra = (key, title) => (rows.some((r) => r[key]) ? '<h3 style="margin-top:12px">' + title + '</h3>' + openAnswers(key) : '');
          const closed = CLOSED.map((k) => '<div class="card"><h2>' + esc(QUESTIONS[k]) + '</h2>' + tally(k) + (k === 'q3' ? extra('q3other', 'Other ways') : '') + (k === 'q7' ? extra('q7text', 'What they asked, and what happened') : '') + '</div>').join('');
          const open = ['q2', 'q4', 'q6'].map((k) => '<div class="card"><h2>' + esc(QUESTIONS[k]) + '</h2>' + openAnswers(k) + '</div>').join('');
          const emails = rows.filter((r) => r.email).map((r) => '<li>' + esc(r.email) + ' <span class="muted small">' + when(r.ts) + '</span></li>');
          document.getElementById('out').innerHTML = '<div class="grid">' + open + '</div><div class="grid">' + closed + '</div>' +
            '<div class="card"><h2>Open to a demo call</h2>' + (emails.length ? '<ul>' + emails.join('') + '</ul>' : '<div class="small muted">Nobody yet.</div>') + '</div>';
        } catch (e) { document.getElementById('out').textContent = e.message; }
      }
      document.getElementById('csv').onclick = () => {
        const keys = ['ts', 'q1', 'q2', 'q3', 'q3other', 'q4', 'q5', 'q6', 'q7', 'q7text', 'q8', 'email'];
        const cell = (v) => '"' + String(Array.isArray(v) ? v.join('; ') : v ?? '').replace(/"/g, '""') + '"';
        const csv = [keys.join(',')].concat(rows.map((r) => keys.map((k) => cell(k === 'ts' ? new Date(r.ts).toISOString() : r[k])).join(','))).join('\\n');
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
        a.download = 'shopper-survey.csv';
        a.click();
      };
      load();`,
  },
  calls: {
    title: 'Model calls',
    body: `<h1>Model calls</h1><div class="muted">Choose the models, and see every call the agent makes: feature, model, tokens, estimated cost and time. Photos are never stored.</div>
      <div class="card" style="margin-top:20px"><h2>Models</h2><p class="sub">One model writes the text answers (size advice, matches, chat, catalogue details). One model makes the try-on images. A model needs its provider's key in the server's .env file. If a model fails, the agent falls back to Gemini.</p><div id="models">Loading...</div></div>
      <div class="tiles"><div class="card tile"><div class="label">Calls</div><div class="value" id="count">0</div></div><div class="card tile"><div class="label">Estimated spend</div><div class="value" id="spend">$0</div></div><div class="card tile" style="grid-column: span 2"><div class="label">Models in use</div><div id="inuse" class="small" style="margin-top:10px"></div></div></div>
      <div class="card"><h2>Recent calls</h2><div class="scroll"><table><thead><tr><th>Time</th><th>Feature</th><th>Model</th><th class="num">Tokens in</th><th class="num">Tokens out</th><th class="num">Images</th><th class="num">Est. cost</th><th class="num">Time</th><th>Result</th></tr></thead><tbody id="rows"></tbody></table></div></div>`,
    script: `
      const canEdit = ['owner', 'admin'].includes(FITLOOM.role);
      const per = (x, k) => x == null ? '-' : '$' + (x < 0.001 ? x.toFixed(5) : x < 0.1 ? x.toFixed(4) : x.toFixed(3)) + ' per ' + k + ', $' + (x * 1000).toFixed(x * 1000 < 10 ? 2 : 0) + ' per 1,000';
      let view = null;
      function picker(kind) {
        const list = view.models.filter((m) => m.kind === kind);
        const current = view.current[kind];
        const known = list.some((m) => m.id === current);
        const groups = {};
        for (const m of list) (groups[m.providerName] ||= []).push(m);
        const options = (known ? '' : '<option value="' + esc(current) + '" selected>' + esc(current) + ' (set in .env)</option>') +
          Object.entries(groups).map(([name, ms]) => '<optgroup label="' + esc(name) + '">' + ms.map((m) => '<option value="' + esc(m.id) + '"' + (m.id === current ? ' selected' : '') + (m.hasKey ? '' : ' disabled') + '>' + esc(m.label) + (m.hasKey ? '' : ' (needs a key)') + '</option>').join('') + '</optgroup>').join('');
        return '<div class="field"><label for="pick-' + kind + '">' + (kind === 'text' ? 'Text answers' : 'Try-on images') + '</label><select id="pick-' + kind + '" data-kind="' + kind + '" style="min-width:300px"' + (canEdit ? '' : ' disabled') + '>' + options + '</select>' +
          (kind === 'text' && canEdit ? ' <button class="ghost" type="button" id="testText">Test</button>' : '') + '<div class="small muted" id="note-' + kind + '" style="margin-top:6px"></div></div>';
      }
      function notes() {
        for (const kind of ['text', 'image']) {
          const id = document.getElementById('pick-' + kind).value;
          const m = view.models.find((x) => x.id === id);
          document.getElementById('note-' + kind).textContent = m ? per(m.estimateUsd, kind === 'text' ? 'answer' : 'try-on') + ' (list price, our average size).' + (m.note ? ' ' + m.note : '') : 'A model set in the .env file.';
        }
      }
      async function loadModels() {
        try {
          view = await api('/api/admin/models');
          const keys = view.providers.map((p) => '<span class="pill ' + (p.hasKey ? 'ok' : '') + '">' + esc(p.name) + (p.hasKey ? ': key set' : ': no key') + '</span>').join(' ');
          document.getElementById('models').innerHTML = '<div class="grid" style="margin-top:0">' + '<div>' + picker('text') + '</div><div>' + picker('image') + '</div></div>' +
            '<div style="margin-top:6px">' + keys + '</div>' + (canEdit ? '<p style="margin:14px 0 0"><button id="saveModels">Save</button> <span id="modelMsg" class="small muted"></span></p>' : '');
          notes();
          document.getElementById('models').addEventListener('change', notes);
          const save = document.getElementById('saveModels');
          if (save) save.onclick = async () => {
            const msg = document.getElementById('modelMsg');
            save.disabled = true;
            try { view = await api('/api/admin/models', { text: document.getElementById('pick-text').value, image: document.getElementById('pick-image').value }); msg.textContent = 'Saved. New calls use these models.'; load(); }
            catch (e) { msg.textContent = e.message; }
            save.disabled = false;
          };
          const test = document.getElementById('testText');
          if (test) test.onclick = async () => {
            const note = document.getElementById('note-text');
            test.disabled = true; note.textContent = 'Testing...';
            try { const r = await api('/api/admin/models/test', { id: document.getElementById('pick-text').value }); note.textContent = r.ok ? 'It answers: ' + r.reply + ' (' + (r.ms / 1000).toFixed(1) + ' s, $' + r.costUsd.toFixed(6) + ').' : 'Failed: ' + r.error; }
            catch (e) { note.textContent = e.message; }
            test.disabled = false;
          };
        } catch (e) { document.getElementById('models').textContent = e.message; }
      }
      async function load() {
        const [log, health] = await Promise.all([api('/api/log'), api('/health')]);
        document.getElementById('count').textContent = log.count.toLocaleString('en-GB');
        document.getElementById('spend').textContent = '$' + log.totalUsd.toFixed(3);
        document.getElementById('inuse').innerHTML = 'Text: <b>' + esc(health.models.text) + '</b><br>Try-on: <b>' + esc(health.models.image) + '</b>';
        document.getElementById('rows').innerHTML = log.calls.map((c) => '<tr><td>' + new Date(c.time).toLocaleTimeString('en-GB') + '</td><td>' + esc(c.feature) + '</td><td>' + esc(c.model) + '</td><td class="num">' + c.inputTokens + '</td><td class="num">' + c.outputTokens + '</td><td class="num">' + c.images + '</td><td class="num">$' + c.costUsd.toFixed(4) + '</td><td class="num">' + (c.ms / 1000).toFixed(1) + 's</td><td>' + (c.ok ? esc(c.note || 'ok') : '<span class="pill bad">' + esc(c.note || 'error') + '</span>') + '</td></tr>').join('');
      }
      loadModels(); load(); setInterval(load, 5000);`,
  },
};

// Embedded in Shopify admin: App Bridge loads first, and Shopify's own sidebar shows the page links.
// Standalone (/app): a top bar with the workspace, the signed-in person and Log out.
export function renderPage(name: string, opts: { embedded?: boolean; apiKey?: string; base?: string; me?: Me } = {}) {
  if (!PAGES[name] || name === 'connect') return null;
  const embedded = !!(opts.embedded && opts.apiKey);
  const base = embedded ? '/admin' : opts.base || '/app';
  const me = opts.me;
  // A workspace without a store sees what connecting gives, in place of the store pages.
  const shown = me && !me.storeConnected && STORE_PAGES.includes(name) ? 'connect' : name;
  const page = PAGES[shown];
  const items = NAV.filter(([key]) => !(embedded && (key === 'team' || key === 'account')));
  const bridge = embedded ? `<meta name="shopify-api-key" content="${opts.apiKey}"><script src="https://cdn.shopify.com/shopifycloud/app-bridge.js"></script>` : '';
  let nav: string;
  if (embedded) {
    nav = `<ui-nav-menu>${items.map(([key, href, label]) => `<a href="${base}${href}"${key === 'home' ? ' rel="home"' : ''}>${label}</a>`).join('')}</ui-nav-menu>`;
  } else {
    const spaces = me?.workspaces || [];
    const workspace = spaces.length > 1
      ? `<select id="wsPick" aria-label="Workspace">${spaces.map((w) => `<option value="${w.id}"${w.id === me?.workspace?.id ? ' selected' : ''}>${escHtml(w.name)}</option>`).join('')}</select>`
      : `<span>${escHtml(me?.workspace?.name || '')}</span>`;
    const who = me?.user
      ? `<span class="who">${workspace}<span>${escHtml(me.user.name)}</span><form method="post" action="/logout"><button class="link" type="submit">Log out</button></form></span>`
      : '';
    nav = `<nav><a href="/" title="Fitloom home"><img class="logo" src="/assets/logo.svg?v=loom" alt="Fitloom"></a>${items
      .map(([key, href, label]) => `<a href="${base}${href}" class="${key === name ? 'on' : ''}">${label}</a>`)
      .join('')}${who}</nav>`;
  }
  // A long page script lives in server/admin/ and is read on each request.
  const script = (page.scriptFile ? readFileSync(join(ROOT, 'server', 'admin', page.scriptFile), 'utf8') : page.script)
    .replaceAll('/admin/setup', `${base}/setup`)
    .replaceAll('href="BASE', `href="${base}`);
  const body = page.body.replaceAll('href="BASE', `href="${base}`).replaceAll('href="/admin', `href="${base}`);
  const boot = `window.FITLOOM = ${JSON.stringify(me || { storeConnected: true, role: 'admin' }).replace(/</g, '\\u003c')};
  document.addEventListener('change', async (e) => { if (e.target.id !== 'wsPick') return; await api('/api/account/workspace', { id: Number(e.target.value) }); location.href = '${base}'; });`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${bridge}<title>${page.title} · Fitloom</title><link rel="icon" href="/assets/favicon.ico?v=loom" sizes="any"><meta name="robots" content="noindex"><style>${CSS}</style></head>
<body${embedded ? ' class="embedded"' : ''}>${nav}<main>${body}</main><script>${HELPERS}${boot}${script}</script></body></html>`;
}
