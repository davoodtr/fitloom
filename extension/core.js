// Fit and Try-On Agent: the shared widget. It runs on Shopify storefronts in two ways:
// loaded by the store itself (widget.js from the agent server, with env-storefront.js), or inside
// the Chrome extension (with env.js). The environment object gives storage, server calls and tracking.
(() => {
  const env = window.FitAgentEnv;
  if (!env || window.__fitAgent) return;
  window.__fitAgent = true;

  const isShopify = !!document.querySelector(
    'link[href*="cdn.shopify.com"],script[src*="cdn.shopify.com"],link[href*="/cdn/shop/"],script[src*="/cdn/shop/"]'
  );
  if (!isShopify) return;

  const handle = (location.pathname.match(/\/products\/([^/?#]+)/) || [])[1] || null;
  const onCart = /\/cart\/?$/.test(location.pathname);
  const pageKind = handle ? 'product' : onCart ? 'cart' : 'other';

  // Every visit is counted and tagged, including the 10% of shoppers who never see the agent.
  env.track('page_view', { kind: pageKind, handle, aiSource: arrivalSource() });
  tagCart({});
  // Adds made with the store's own button count too, in both groups, so add-to-bag rates compare fairly.
  document.addEventListener(
    'submit',
    (event) => {
      const form = event.target;
      if (!(form instanceof HTMLFormElement) || !/\/cart\/add/.test(form.getAttribute('action') || '')) return;
      env.track('add_to_cart', { handle, variant: form.querySelector('[name="id"]')?.value || '', source: 'store page' });
    },
    true
  );
  if (env.group === 'holdout') return;

  // ---------- small helpers ----------
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const abs = (u) => (!u ? '' : u.startsWith('//') ? `https:${u}` : u);
  const sized = (u, w) => (u ? `${abs(u)}${u.includes('?') ? '&' : '?'}width=${w}` : '');
  const plain = (html) => {
    const d = document.createElement('div');
    d.innerHTML = html || '';
    return (d.textContent || '').replace(/\s+/g, ' ').trim();
  };
  const slim = (profile) => {
    if (!profile) return null;
    const { photo, ...rest } = profile;
    return rest;
  };
  const shortName = (title) => String(title || '').split(/ - | in /)[0].split(' ').slice(0, 3).join(' ');
  function hash(value) {
    const s = String(value || '');
    let h = 2166136261;
    const step = Math.max(1, Math.floor(s.length / 4000));
    for (let i = 0; i < s.length; i += step) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36) + s.length.toString(36);
  }
  let currencyCode = document.querySelector('meta[property="og:price:currency"],meta[itemprop="priceCurrency"]')?.content || '';
  const money = (amount) => {
    try {
      return new Intl.NumberFormat(undefined, { style: 'currency', currency: currencyCode || 'GBP' }).format(amount);
    } catch {
      return String(amount);
    }
  };

  // Items the agent never puts in an outfit, and items it never shows on a person.
  const NOT_WEARABLE = /gift card|voucher|event|ticket|candle|mug|poster|book|sticker|patch|badge|insurance|protection|gift wrap/i;
  const NO_TRYON = /\bbra\b|bralette|thong|brief|knicker|panty|panties|underwear|shapewear|shaping|shaper|swim|bikini/i;
  const GROUPS = {
    dresses: /dress|jumpsuit|dungaree|playsuit|romper|overall/i,
    bottoms: /trouser|pant|jean|legging|jogger|short(?!\s*-?\s*sleeve)|skirt|culotte|chino/i,
    outerwear: /jacket|coat|blazer|gilet|parka|overshirt|fleece/i,
    tops: /top|tee|t-shirt|shirt|blouse|sweat|jumper|knit|cardigan|hoodie|vest|tank|cami/i,
    shoes: /shoe|trainer|sneaker|boot|sandal|mule|heel|loafer|clog/i,
    accessories: /bag|scarf|hat|belt|sock|earring|necklace|jewel|cap|beanie|glove/i,
  };
  const groupOf = (s) => Object.keys(GROUPS).find((g) => GROUPS[g].test(s)) || 'other';
  // The product type is the store's own label, so it decides first; the title helps when the type is vague.
  const groupOfItem = (type, title) => {
    const g = groupOf(type || '');
    return g !== 'other' ? g : groupOf(title || '');
  };
  // One catalogue can hold men's and women's items. Outfits are for the shopper's own body.
  const MENS = /\bmen'?s\b|\bmenswear\b/i;
  const isMens = (c) => MENS.test(`${c.type || ''} ${c.title || ''} ${(c.tags || []).join(' ')}`);
  const sameSize = (a, b) => {
    a = String(a || '').toLowerCase().trim();
    b = String(b || '').toLowerCase().trim();
    return !!a && !!b && (a === b || a.split(' ')[0] === b.split(' ')[0]);
  };
  const TONES = [
    ['very light', '#f6e1d3'],
    ['light', '#e9c3a6'],
    ['medium', '#d1a07a'],
    ['tan', '#b67f57'],
    ['brown', '#8d5a3b'],
    ['deep', '#5a3a28'],
  ];

  // ---------- attribution: tag the cart so the order shows the agent's part ----------
  async function tagCart(extra) {
    if (env.kind !== 'storefront') return;
    const key = `fitAgentCartTag:${env.sessionId}:${Object.keys(extra).join(',')}`;
    if (sessionStorage.getItem(key)) return;
    try {
      await fetch('/cart/update.js', {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ attributes: { _fit_agent_session: env.sessionId, _fit_agent_visitor: env.visitorId || '', _fit_agent_group: env.group, ...extra } }),
      });
      sessionStorage.setItem(key, '1');
    } catch {}
  }
  const engaged = () => tagCart({ _fit_agent_used: 'yes' });

  // ---------- store data (Shopify's public storefront endpoints) ----------
  let productCache = null;
  async function getProduct() {
    if (!handle) return null;
    if (!productCache) {
      const res = await fetch(`/products/${handle}.js`, { headers: { accept: 'application/json' } });
      if (!res.ok) throw new Error('I could not read this product.');
      productCache = await res.json();
    }
    return productCache;
  }
  const fetchProduct = async (h) => (await fetch(`/products/${h}.js`, { headers: { accept: 'application/json' } })).json();
  const optionNames = (p) => (p.options || []).map((o) => (typeof o === 'string' ? o : o.name));
  const optionIndex = (p, re) => optionNames(p).findIndex((n) => re.test(n));
  function selectedVariant(p) {
    const formId = document.querySelector('form[action*="/cart/add"] [name="id"]')?.value;
    const urlId = new URLSearchParams(location.search).get('variant');
    const id = Number(formId || urlId);
    return p.variants.find((v) => v.id === id) || p.variants.find((v) => v.available) || p.variants[0];
  }
  function describe(p) {
    const v = selectedVariant(p);
    const ci = optionIndex(p, /colou?r|shade|wash/i);
    const si = optionIndex(p, /size/i);
    const colour = ci >= 0 ? v[`option${ci + 1}`] : '';
    const size = si >= 0 ? v[`option${si + 1}`] : '';
    const sameColour = (x) => ci < 0 || x[`option${ci + 1}`] === colour;
    const sizes = si >= 0 ? [...new Set(p.variants.filter(sameColour).map((x) => x[`option${si + 1}`]))] : [];
    const inStock = si >= 0 ? [...new Set(p.variants.filter((x) => sameColour(x) && x.available).map((x) => x[`option${si + 1}`]))] : [];
    const colours = ci >= 0 ? [...new Set(p.variants.map((x) => x[`option${ci + 1}`]))] : [];
    const image = abs(v.featured_image?.src || p.featured_image || p.images?.[0]);
    return { v, ci, si, colour, size, sizes, inStock, colours, image };
  }
  function variantFor(p, d, size) {
    if (d.si < 0 || !size) return d.v;
    const count = optionNames(p).length;
    return (
      p.variants.find(
        (x) =>
          sameSize(x[`option${d.si + 1}`], size) &&
          [...Array(count).keys()].every((j) => j === d.si || x[`option${j + 1}`] === d.v[`option${j + 1}`])
      ) || null
    );
  }
  function productSummary(p) {
    const d = describe(p);
    return {
      handle: p.handle,
      title: p.title,
      type: p.type,
      vendor: p.vendor,
      tags: (Array.isArray(p.tags) ? p.tags : String(p.tags || '').split(',')).slice(0, 12),
      price: money(p.price / 100),
      colour: d.colour,
      colours: d.colours.slice(0, 12),
      sizes: d.sizes,
      sizesInStock: d.inStock,
      options: optionNames(p),
      description: plain(p.description).slice(0, 1200),
      image: d.image,
    };
  }
  function sizeGuide() {
    const tables = [...document.querySelectorAll('table')].filter((t) => /waist|hip|bust|chest|inseam|inside leg|length/i.test(t.textContent));
    return tables
      .slice(0, 2)
      .map((t) => [...t.rows].map((r) => [...r.cells].map((c) => c.textContent.trim()).join(' | ')).join('\n'))
      .join('\n\n')
      .slice(0, 3000);
  }
  async function getCart() {
    const res = await fetch('/cart.js', { headers: { accept: 'application/json' } });
    const cart = await res.json();
    if (!currencyCode && cart.currency) currencyCode = cart.currency;
    return cart;
  }
  async function addToCart(variantId, quantity = 1) {
    const res = await fetch('/cart/add.js', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ items: [{ id: variantId, quantity }] }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.description || data.message || 'I could not add it to the bag.');
    document.dispatchEvent(new CustomEvent('cart:refresh', { bubbles: true }));
    return data;
  }
  async function getCatalog() {
    const key = `fitAgentCatalog:${location.host}`;
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) || 'null');
      if (saved && Date.now() - saved.at < 30 * 60 * 1000) return saved.items;
    } catch {}
    const items = [];
    for (let page = 1; page <= 4; page++) {
      const res = await fetch(`/products.json?limit=250&page=${page}`, { headers: { accept: 'application/json' } });
      if (!res.ok) break;
      const { products = [] } = await res.json();
      for (const p of products) {
        const ci = (p.options || []).findIndex((o) => /colou?r|shade|wash/i.test(o.name));
        items.push({
          handle: p.handle,
          title: p.title,
          type: p.product_type || '',
          tags: (Array.isArray(p.tags) ? p.tags : String(p.tags || '').split(',')).slice(0, 3),
          price: Math.min(...p.variants.map((v) => Number(v.price) || 0)),
          image: p.images?.[0]?.src || '',
          available: p.variants.some((v) => v.available),
          colours: ci >= 0 ? (p.options[ci].values || []).slice(0, 5) : [],
        });
      }
      if (products.length < 250) break;
    }
    try {
      sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), items }));
    } catch {}
    return items;
  }
  function candidatesFor(anchor, mode, want, catalog, gender) {
    const label = (c) => `${c.type} ${c.title}`;
    const anchorGroup = groupOfItem(anchor.type, anchor.title);
    let pool = catalog.filter((c) => c.handle !== anchor.handle && c.available && !NOT_WEARABLE.test(label(c)));
    if (anchor.excludeGroups) {
      pool = pool.filter((c) => !anchor.excludeGroups.includes(groupOfItem(c.type, c.title)));
    } else if (mode === 'similar') {
      const sameType = pool.filter((c) => c.type && c.type === anchor.type);
      pool = sameType.length >= 6 ? sameType : pool.filter((c) => groupOfItem(c.type, c.title) === anchorGroup);
    } else if (want) {
      const wantGroup = groupOf(want);
      if (wantGroup !== 'other') pool = pool.filter((c) => groupOfItem(c.type, c.title) === wantGroup);
    } else {
      pool = pool.filter((c) => groupOfItem(c.type, c.title) !== anchorGroup);
    }
    if (gender === 'man' || gender === 'woman') {
      const mine = (c) => (gender === 'man' ? isMens(c) : !isMens(c));
      pool = [...pool.filter(mine), ...pool.filter((c) => !mine(c))];
    }
    return pool.slice(0, 40).map(({ handle: h, title, type, price, colours, tags }) => ({ handle: h, title, type, price, colours, tags }));
  }

  // ---------- brand styling: the panel takes the store's font and button colour ----------
  function brand() {
    const font = getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';
    const button = document.querySelector(
      'form[action*="/cart/add"] [type="submit"], button[name="add"], .product-form__submit, button[name="checkout"], .btn--primary, .button--primary'
    );
    let accent = button ? getComputedStyle(button).backgroundColor : '';
    if (!accent || accent === 'transparent' || /rgba\(0, 0, 0, 0\)/.test(accent)) accent = '#1a1a1a';
    const rgb = (accent.match(/\d+/g) || [26, 26, 26]).map(Number);
    const light = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255 > 0.6;
    if (light) accent = '#1a1a1a';
    return { font, accent, accentText: '#ffffff' };
  }
  const look = brand();

  const CSS = `
    :host { --font: ${look.font}; --accent: ${look.accent}; --accent-text: ${look.accentText}; }
    * { box-sizing: border-box; }
    .launch { position: fixed; right: 20px; bottom: 88px; z-index: 2147483646; display: flex; align-items: center; gap: 8px;
      padding: 13px 18px; border: none; border-radius: 999px; background: var(--accent); color: var(--accent-text);
      font: 600 14px/1 var(--font); box-shadow: 0 8px 24px rgba(0,0,0,.2); cursor: pointer; }
    .nudge { position: fixed; right: 20px; bottom: 144px; z-index: 2147483646; max-width: 260px; padding: 10px 12px;
      background: #fff; color: #1a1a1a; border-radius: 12px; font: 13px/1.4 var(--font); box-shadow: 0 6px 20px rgba(0,0,0,.18); }
    .panel { position: fixed; top: 0; right: 0; height: 100vh; width: 400px; max-width: 100vw; z-index: 2147483647; display: flex;
      flex-direction: column; background: #fff; color: #1a1a1a; font: 14px/1.45 var(--font); box-shadow: -8px 0 32px rgba(0,0,0,.18); }
    .panel[hidden], .nudge[hidden] { display: none; }
    header { display: flex; align-items: center; justify-content: space-between; padding: 14px 16px; border-bottom: 1px solid #eee; }
    header .t { font-weight: 700; font-size: 15px; } header .s { font-size: 12px; color: #777; }
    .x { background: none; border: none; font-size: 24px; line-height: 1; cursor: pointer; color: #555; }
    .stream { flex: 1; overflow-y: auto; padding: 14px 16px; display: flex; flex-direction: column; gap: 10px; background: #f7f7f7; }
    .msg { max-width: 94%; padding: 10px 12px; border-radius: 14px; background: #fff; border: 1px solid #ececec; }
    .msg.user { align-self: flex-end; background: var(--accent); color: var(--accent-text); border-color: transparent; }
    .msg.agent { align-self: flex-start; }
    .msg.wide { width: 100%; max-width: 100%; }
    .chips { display: flex; flex-wrap: wrap; gap: 6px; padding: 10px 16px 4px; background: #fff; border-top: 1px solid #eee; }
    .chip { border: 1px solid #ddd; background: #fff; color: #1a1a1a; border-radius: 999px; padding: 7px 11px; font: 13px var(--font); cursor: pointer; }
    .chip:hover { border-color: var(--accent); }
    .composer { display: flex; gap: 8px; padding: 8px 16px 14px; background: #fff; }
    .composer input { flex: 1; min-width: 0; border: 1px solid #ddd; border-radius: 10px; padding: 10px 12px; font: 14px var(--font); }
    .btn { display: inline-block; border: none; border-radius: 10px; padding: 9px 12px; background: var(--accent); color: var(--accent-text);
      font: 600 13px var(--font); cursor: pointer; text-decoration: none; }
    .btn.ghost { background: #fff; color: #1a1a1a; border: 1px solid #ddd; }
    .btn.small { padding: 6px 9px; font-size: 12px; }
    .row { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; align-items: center; }
    .label { font-size: 12px; color: #777; }
    .size { font-size: 22px; font-weight: 700; margin: 2px 0; }
    .badge { display: inline-block; padding: 2px 7px; border-radius: 6px; background: #f1f1f1; color: #555; font-size: 11px; font-weight: 600; vertical-align: middle; }
    ul.reasons { margin: 6px 0 0; padding-left: 18px; }
    .rating { margin-top: 10px; }
    .rating .name { font-weight: 600; margin-right: 6px; }
    .dots { color: var(--accent); letter-spacing: 1px; }
    .sum { margin: 10px 0 0; color: #444; }
    .tryon img { width: 100%; display: block; border-radius: 12px; }
    .skeleton { width: 100%; aspect-ratio: 3 / 4; border-radius: 12px; background: linear-gradient(90deg, #eee, #f8f8f8, #eee);
      background-size: 200% 100%; animation: shine 1.2s infinite linear; }
    @keyframes shine { to { background-position: -200% 0; } }
    .picks { display: grid; gap: 8px; margin-top: 6px; }
    .pick { display: flex; gap: 10px; padding: 8px; background: #fff; border: 1px solid #eee; border-radius: 12px; }
    .pick img { width: 64px; height: 80px; object-fit: cover; border-radius: 8px; flex: none; }
    .pick .ti { font-weight: 600; font-size: 13px; } .pick .why { font-size: 12px; color: #555; margin-top: 2px; }
    .items label { display: flex; gap: 10px; align-items: center; padding: 6px 0; cursor: pointer; }
    .items img { width: 44px; height: 56px; object-fit: cover; border-radius: 6px; flex: none; }
    .items .off { opacity: .45; cursor: default; }
    .warn { color: #b00020; font-size: 12px; margin-top: 6px; }
    .err { color: #b00020; }
    .think { color: #666; font-size: 13px; }
    .think span { display: inline-block; width: 6px; height: 6px; margin-right: 3px; border-radius: 50%; background: #999; animation: blink 1s infinite; }
    .think span:nth-child(2) { animation-delay: .2s; } .think span:nth-child(3) { animation-delay: .4s; }
    @keyframes blink { 50% { opacity: .2; } }
    .pf .h { font-weight: 700; font-size: 13px; margin: 16px 0 6px; }
    .pf .h .opt { font-weight: 400; font-size: 12px; color: #888; margin-left: 4px; }
    .pf .hint { font-size: 12px; color: #777; margin-top: 5px; }
    .pf .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 10px; margin-top: 8px; }
    .pf .f { display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: #555; margin-top: 8px; }
    .pf input[type="number"], .pf select, .pf textarea { width: 100%; padding: 11px 12px; border: 1px solid #ccc; border-radius: 10px;
      background: #fff; color: #1a1a1a; font: 15px/1.35 var(--font); }
    .pf textarea { min-height: 84px; resize: vertical; }
    .pf input:focus, .pf select:focus, .pf textarea:focus { outline: 2px solid var(--accent); outline-offset: 1px; border-color: transparent; }
    .pf .drop { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; min-height: 150px; padding: 16px;
      border: 2px dashed #c8c8c8; border-radius: 14px; background: #fafafa; text-align: center; color: #555; cursor: pointer; }
    .pf .drop:hover, .pf .drop:focus-visible, .pf .drop.over { border-color: var(--accent); background: #f2f2f2; outline: none; }
    .pf .drop.over { border-style: solid; }
    .pf .drop .dz { display: flex; flex-direction: column; gap: 2px; font-size: 13px; }
    .pf .drop .dz b { font-size: 14px; color: #1a1a1a; }
    .pf .drop .ic { font-size: 26px; line-height: 1; }
    .pf .drop.has .ic { display: none; }
    .pf .prev { display: block; max-height: 240px; max-width: 100%; border-radius: 10px; }
    .pf .prev[hidden] { display: none; }
    .pf .pills { display: flex; flex-wrap: wrap; gap: 6px; }
    .pf .pill { position: relative; }
    .pf .pill input { position: absolute; opacity: 0; width: 1px; height: 1px; }
    .pf .pill span { display: inline-block; min-width: 40px; padding: 8px 12px; border: 1px solid #ccc; border-radius: 999px; background: #fff;
      color: #1a1a1a; font: 13px/1.2 var(--font); text-align: center; cursor: pointer; }
    .pf .pill input:checked + span { background: var(--accent); border-color: var(--accent); color: var(--accent-text); font-weight: 600; }
    .pf .pill input:focus-visible + span { outline: 2px solid var(--accent); outline-offset: 2px; }
    .pf .tones { display: flex; gap: 8px; margin: 2px 0 10px; }
    .pf .tone { width: 30px; height: 30px; border-radius: 50%; border: 2px solid #fff; box-shadow: 0 0 0 1px #ccc; cursor: pointer; }
    .pf .tone.on { box-shadow: 0 0 0 3px var(--accent); }
    .pf .ck { display: flex; gap: 6px; align-items: center; font-size: 13px; margin-top: 10px; }
    .pf .actions { margin-top: 16px; }
    @media (max-width: 480px) { .panel { width: 100vw; } }
  `;

  // ---------- panel ----------
  const host = document.createElement('div');
  host.id = 'fit-agent';
  host.style.cssText = 'all: initial;';
  const root = host.attachShadow({ mode: 'open' });
  document.documentElement.appendChild(host);
  const launchLabel = onCart ? 'Build the outfit' : handle ? 'See it on me' : 'Fit assistant';
  root.innerHTML = `<style>${CSS}</style>
    <div class="nudge" hidden></div>
    <button class="launch" data-act="toggle">&#10022; <span>${launchLabel}</span></button>
    <aside class="panel" hidden>
      <header><div><div class="t">Your fit assistant</div><div class="s">${esc(location.host.replace(/^www\./, ''))}</div></div>
        <button class="x" data-act="toggle" title="Close">&times;</button></header>
      <div class="stream"></div>
      <div class="chips"></div>
      <form class="composer"><input placeholder="Ask about size, colour or what goes with it" aria-label="Message"><button class="btn" type="submit">Send</button></form>
    </aside>`;
  const $ = (s) => root.querySelector(s);
  const stream = $('.stream');

  function say(role, html, wide = false) {
    const el = document.createElement('div');
    el.className = `msg ${role}${wide ? ' wide' : ''}`;
    el.innerHTML = html;
    stream.appendChild(el);
    stream.scrollTop = stream.scrollHeight;
    return el;
  }
  const thinking = (label) => say('agent', `<div class="think"><span></span><span></span><span></span> ${esc(label)}</div>`);
  const fail = (el, message) => {
    el.classList.remove('wide');
    el.innerHTML = `<div class="err">${esc(message)}</div>`;
  };
  const dots = (n) => {
    const k = Math.max(0, Math.min(5, Math.round(Number(n) || 0)));
    return '&#9679;'.repeat(k) + '&#9675;'.repeat(5 - k);
  };

  let opened = false;
  async function openPanel() {
    $('.panel').hidden = false;
    $('.nudge').hidden = true;
    if (opened) return;
    opened = true;
    env.track('panel_open', { kind: pageKind, handle });
    engaged();
    renderChips();
    const source = arrivalSource();
    const profile = await env.get('profile');
    if (source && handle) say('agent', `Welcome from ${esc(source)}. I can check your size and show this on you before you decide.`);
    else if (onCart) say('agent', 'Pick items from your bag and I will show the outfit on you.');
    else if (handle) say('agent', 'I can check your size and colour, show this on you, and find what goes with it.');
    else say('agent', 'Open a product to see it on you, or build an outfit from your bag.');
    if (!profile?.photo) profileCard('Add your photo and sizes once. They stay on this device.');
  }
  function togglePanel() {
    if ($('.panel').hidden) openPanel();
    else $('.panel').hidden = true;
  }
  function renderChips() {
    const chips = handle
      ? [['advise', 'Size and colour check'], ['tryon', 'See it on me'], ['goes', 'Goes with this'], ['similar', 'Similar to this'], ['build', 'Build the outfit'], ['nofit', "It doesn't fit"]]
      : [['build', 'Build the outfit']];
    $('.chips').innerHTML =
      chips.map(([act, label]) => `<button class="chip" data-act="${act}">${esc(label)}</button>`).join('') +
      '<button class="chip" data-act="profile">My fit profile</button>';
  }
  function profileCard(text) {
    say('agent', `<div>${esc(text)}</div><div class="row"><button class="btn" data-act="profile">Set up my fit profile</button></div>`);
  }
  // A size check needs the shopper's gender (any answer, "prefer not to say" included) and one size.
  const hasSizes = (p) => !!(p && (p.size || p.ukSize || p.heightCm || p.chestCm || p.usualSizes));
  const readyForAdvice = (p) => hasSizes(p) && !!p.gender;
  async function needProfile(needs) {
    const profile = await env.get('profile');
    const missing = [];
    if (needs.includes('photo') && !profile?.photo) missing.push('your photo');
    if (needs.includes('measure') && !profile?.gender) missing.push('your gender');
    if (needs.includes('measure') && !hasSizes(profile)) missing.push('your usual size');
    if (!missing.length) return profile;
    profileCard(`I need ${missing.join(' and ')} first. Your profile stays on this device.`);
    return null;
  }

  // ---------- fit profile, inside the panel ----------
  function shrink(file) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 1024 / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(img.src);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => reject(new Error('This file is not an image.'));
      img.src = URL.createObjectURL(file);
    });
  }
  const GENDERS = [['man', 'Man'], ['woman', 'Woman'], ['non-binary', 'Non-binary'], ['prefer not to say', 'Prefer not to say']];
  const LETTER_SIZES = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'];
  const steps = (from, to, step) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, n) => from + n * step);
  const WOMEN_UK = steps(4, 26, 2).map((n) => [`UK ${n} (women's)`, `UK ${n}`]);
  const MEN_UK = steps(34, 50, 2).map((n) => [`Chest ${n} in (men's)`, `Chest ${n} in`]);
  const SHOE_UK = steps(2, 14, 0.5).map((n) => `UK ${n}`);
  const pills = (name, options, current) =>
    options
      .map((o) => {
        const [value, label] = Array.isArray(o) ? o : [o, o];
        return `<label class="pill"><input type="radio" name="${name}" value="${esc(value)}" ${current === value ? 'checked' : ''}><span>${esc(label)}</span></label>`;
      })
      .join('');
  const optionList = (list, current) => list.map(([value, label]) => `<option value="${esc(value)}" ${current === value ? 'selected' : ''}>${esc(label)}</option>`).join('');
  // The size system the shopper is most likely to know comes first; both stay available.
  function ukOptions(gender, current) {
    const women = `<optgroup label="Women's dress size">${optionList(WOMEN_UK, current)}</optgroup>`;
    const men = `<optgroup label="Men's chest size">${optionList(MEN_UK, current)}</optgroup>`;
    return `<option value="">Choose</option>${gender === 'man' ? men + women : women + men}`;
  }

  async function profileForm() {
    const p = (await env.get('profile')) || {};
    let photo = p.photo || '';
    let skinTone = p.skinTone || '';
    const measure = (name, label, example) =>
      `<label class="f">${label}<input name="${name}" type="number" inputmode="decimal" min="1" max="250" step="0.5" placeholder="e.g. ${example}" value="${esc(p[name] ?? '')}"></label>`;
    const el = say(
      'agent',
      `<form class="pf"><div class="label">Your fit profile. It stays on this device, and the agent uses it only for what you ask.</div>
        <div class="h">Your photo</div>
        <div class="drop${photo ? ' has' : ''}" tabindex="0" role="button" aria-label="Add your photo. Drop it here, or press Enter to choose a file.">
          <div class="ic">&#8682;</div>
          <img class="prev" alt="Your photo" ${photo ? `src="${photo}"` : 'hidden'}>
          <div class="dz"><b>${photo ? 'Drop a new photo here' : 'Drop your photo here'}</b><span>or click to choose a file</span></div>
        </div>
        <input class="file" type="file" accept="image/*" hidden>
        <div class="hint">Full body from head to feet, a plain wall, good light and close-fitting clothes.</div>
        <div class="h">Gender</div>
        <div class="pills">${pills('gender', GENDERS, p.gender)}</div>
        <div class="hint">Men's and women's cuts fit differently. This helps me read sizes and cuts for you.</div>
        <div class="h">Your usual size</div>
        <div class="pills">${pills('size', LETTER_SIZES, p.size)}</div>
        <div class="grid">
          <label class="f">UK clothing size<select name="ukSize">${ukOptions(p.gender, p.ukSize)}</select></label>
          <label class="f">UK shoe size<select name="shoeSize"><option value="">Choose</option>${optionList(SHOE_UK.map((s) => [s, s]), p.shoeSize)}</select></label>
        </div>
        <div class="h">Your measurements <span class="opt">optional, for a closer fit</span></div>
        <div class="grid">${measure('heightCm', 'Height (cm)', 178)}${measure('chestCm', 'Chest or bust (cm)', 100)}${measure('waistCm', 'Waist (cm)', 84)}${measure('hipsCm', 'Hips (cm)', 98)}${measure('insideLegCm', 'Inside leg (cm)', 81)}</div>
        <label class="f">Sizes you wear in other brands<textarea name="usualSizes" rows="3" placeholder="For example: M at Zara, 32/32 jeans at Levi's, UK 9 at Nike">${esc(p.usualSizes || '')}</textarea></label>
        <div class="h">Fit you like</div>
        <div class="pills">${pills('fit', [['fitted', 'Fitted'], ['regular', 'Regular'], ['relaxed', 'Relaxed']], p.fit || 'regular')}</div>
        <div class="h">Skin tone <span class="opt">for colour advice only</span></div>
        <div class="tones">${TONES.map(([v, c]) => `<button type="button" class="tone${skinTone === v ? ' on' : ''}" data-tone="${v}" title="${v}" aria-label="${v}" style="background:${c}"></button>`).join('')}</div>
        <div class="pills">${pills('undertone', [['warm', 'Warm undertone'], ['cool', 'Cool'], ['neutral', 'Neutral'], ['not sure', 'Not sure']], p.undertone || 'not sure')}</div>
        <label class="ck"><input type="checkbox" name="consent"> Suggest my tone from my photo</label>
        <div class="row actions"><button class="btn" type="submit">Save</button><button class="btn ghost" type="button" data-act="profile-delete">Delete everything</button></div>
        <div class="label note"></div></form>`,
      true
    );
    const form = el.querySelector('form');
    const note = el.querySelector('.note');
    const zone = form.querySelector('.drop');
    const fileInput = form.querySelector('.file');
    const markTone = () => form.querySelectorAll('.tone').forEach((b) => b.classList.toggle('on', b.dataset.tone === skinTone));
    async function takeFile(file) {
      if (!file) return;
      if (!/^image\//.test(file.type)) return (note.textContent = 'That file is not a photo. Use a JPG or PNG.');
      note.textContent = 'Reading your photo...';
      try {
        photo = await shrink(file);
      } catch {
        return (note.textContent = 'I could not read this photo. Use a JPG or PNG.');
      }
      const prev = form.querySelector('.prev');
      prev.src = photo;
      prev.hidden = false;
      zone.classList.add('has');
      zone.querySelector('.dz b').textContent = 'Drop a new photo here';
      note.textContent = 'Photo added. Press Save to keep it.';
    }
    zone.addEventListener('click', () => fileInput.click());
    zone.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      fileInput.click();
    });
    zone.addEventListener('fit-file', (e) => takeFile(e.detail));
    fileInput.addEventListener('change', () => takeFile(fileInput.files[0]));
    form.querySelectorAll('[name="gender"]').forEach((radio) =>
      radio.addEventListener('change', () => {
        const select = form.querySelector('[name="ukSize"]');
        select.innerHTML = ukOptions(radio.value, select.value);
      })
    );
    form.querySelectorAll('.tone').forEach((b) =>
      b.addEventListener('click', () => {
        skinTone = b.dataset.tone;
        markTone();
      })
    );
    form.querySelector('[name="consent"]').addEventListener('change', async (e) => {
      if (!e.target.checked) return;
      if (!photo) return (note.textContent = 'Add a photo first.');
      note.textContent = 'Looking at your photo...';
      const reply = await env.api('tone', { photo, consent: true });
      if (!reply.ok) return (note.textContent = reply.error);
      skinTone = reply.data.skinTone;
      markTone();
      const radio = form.querySelector(`[name="undertone"][value="${reply.data.undertone}"]`);
      if (radio) radio.checked = true;
      note.textContent = `Suggested: ${reply.data.skinTone}, ${reply.data.undertone} undertone. Change it if it looks wrong.`;
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const data = new FormData(form);
      const text = (k) => String(data.get(k) || '').trim();
      const num = (k) => (data.get(k) ? Number(data.get(k)) : null);
      const next = {
        photo,
        gender: text('gender'),
        size: text('size'),
        ukSize: text('ukSize'),
        shoeSize: text('shoeSize'),
        heightCm: num('heightCm'),
        chestCm: num('chestCm'),
        waistCm: num('waistCm'),
        hipsCm: num('hipsCm'),
        insideLegCm: num('insideLegCm'),
        usualSizes: text('usualSizes'),
        fit: text('fit') || 'regular',
        skinTone,
        undertone: text('undertone') || 'not sure',
      };
      await env.set({ profile: next });
      env.track('profile_saved', {
        photo: !!photo,
        gender: !!next.gender,
        size: !!(next.size || next.ukSize),
        shoe: !!next.shoeSize,
        measurements: !!next.heightCm,
        tone: !!skinTone,
      });
      const gaps = [!photo && 'your photo', !next.gender && 'your gender', !hasSizes(next) && 'your usual size'].filter(Boolean);
      note.textContent = gaps.length ? `Saved. Add ${gaps.join(' and ')} to use every feature.` : 'Saved.';
      renderBadge();
    });
  }

  // A photo dropped anywhere on the panel goes to the profile form, and never opens in the tab.
  const latestDropZone = () => [...stream.querySelectorAll('.pf .drop')].pop();
  let dragDepth = 0;
  const panelEl = $('.panel');
  panelEl.addEventListener('dragenter', (e) => {
    e.preventDefault();
    dragDepth++;
    latestDropZone()?.classList.add('over');
  });
  panelEl.addEventListener('dragover', (e) => e.preventDefault());
  panelEl.addEventListener('dragleave', () => {
    if (--dragDepth > 0) return;
    dragDepth = 0;
    latestDropZone()?.classList.remove('over');
  });
  panelEl.addEventListener('drop', async (e) => {
    e.preventDefault();
    dragDepth = 0;
    latestDropZone()?.classList.remove('over');
    const file = e.dataTransfer?.files?.[0];
    if (!file) return;
    if (!latestDropZone()) await profileForm();
    latestDropZone()?.dispatchEvent(new CustomEvent('fit-file', { detail: file }));
  });

  // ---------- size advice, colour match and shape match ----------
  async function getAdvice(p, profile) {
    const d = describe(p);
    const key = `advice:${p.handle}:${d.v.id}:${hash(JSON.stringify(slim(profile)))}`;
    const saved = await env.get(key);
    if (saved) return saved;
    const reply = await env.api('advise', { product: productSummary(p), sizeGuide: sizeGuide(), profile: slim(profile) });
    if (!reply.ok) throw new Error(reply.error);
    await env.set({ [key]: reply.data });
    return reply.data;
  }
  function adviceCard(a, p) {
    const d = describe(p);
    const size = a.size?.recommended || d.size || '';
    const inStock = d.si < 0 || d.inStock.some((s) => sameSize(s, size));
    const lowColour = Number(a.colour?.score) < 3;
    const better = a.colour?.betterColour && d.colours.some((c) => c.toLowerCase() === String(a.colour.betterColour).toLowerCase()) ? a.colour.betterColour : '';
    return `<div class="label">For you</div>
      <div class="size">Size ${esc(size)} <span class="badge">${esc(a.size?.confidence || '')} confidence</span></div>
      ${!inStock ? `<div class="warn">${esc(size)} is sold out in this colour.</div>` : ''}
      <ul class="reasons">${(a.size?.reasons || []).map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
      <div class="rating"><span class="name">Colour match</span><span class="dots">${dots(a.colour?.score)}</span> ${esc(a.colour?.score)}/5<div>${esc(a.colour?.reason)}</div></div>
      <div class="rating"><span class="name">Shape match</span><span class="dots">${dots(a.shape?.score)}</span> ${esc(a.shape?.score)}/5<div>${esc(a.shape?.reason)}</div></div>
      ${a.summary ? `<p class="sum">${esc(a.summary)}</p>` : ''}
      <div class="row">
        <button class="btn" data-act="tryon" data-size="${esc(size)}">See it on me</button>
        ${inStock && size ? `<button class="btn ghost" data-act="add-size" data-size="${esc(size)}" data-source="advice">Add ${esc(size)} to bag</button>` : ''}
        ${!inStock ? `<button class="btn ghost" data-act="similar" data-want="${esc(`in stock in size ${size}`)}">Similar in my size</button>` : ''}
        ${better ? `<button class="btn ghost" data-act="tryon-colour" data-colour="${esc(better)}">See ${esc(better)} on me</button>` : ''}
        ${lowColour && !better ? `<button class="btn ghost" data-act="similar" data-want="in a colour that suits my skin tone">Find a better colour</button>` : ''}
      </div>`;
  }
  async function runAdvise() {
    const p = await getProduct();
    if (!p) return say('agent', 'Open a product page and I will check it for you.');
    const profile = await needProfile(['measure']);
    if (!profile) return;
    const el = thinking('Checking the sizes, the colour and the cut...');
    try {
      const a = await getAdvice(p, profile);
      const d = describe(p);
      env.track('advice_shown', {
        handle: p.handle,
        size: a.size?.recommended,
        confidence: a.size?.confidence,
        colour: a.colour?.score,
        shape: a.shape?.score,
        inStock: d.inStock.some((s) => sameSize(s, a.size?.recommended)),
      });
      el.classList.add('wide');
      el.innerHTML = adviceCard(a, p);
      stream.scrollTop = stream.scrollHeight;
    } catch (e) {
      fail(el, e.message);
    }
  }

  // ---------- try-on ----------
  async function showTryOn(items, profile, caption, extra = {}) {
    const key = `tryon:${hash(profile.photo)}:${hash(items.map((i) => `${i.image}|${i.size || ''}`).join('~'))}`;
    const kind = extra.kind || (items.length > 1 ? 'outfit' : 'single');
    env.track('tryon_start', { kind, count: items.length, titles: items.map((i) => shortName(i.title)), handles: items.map((i) => i.handle).filter(Boolean) });
    const el = say('agent', '<div class="tryon"><div class="skeleton"></div><div class="label">Putting it on you. This takes about 10 to 30 seconds.</div></div>', true);
    const started = Date.now();
    let image = await env.get(key);
    const cached = !!image;
    if (!image) {
      const reply = await env.api('tryon', { photo: profile.photo, items, note: extra.note });
      if (!reply.ok) {
        env.track('tryon_fail', { kind, error: String(reply.error).slice(0, 120) });
        return fail(el, reply.error);
      }
      image = reply.data.image;
      try {
        await env.set({ [key]: image });
      } catch {}
    }
    env.track('tryon_done', { kind, cached, ms: Date.now() - started });
    const id = `img${Math.random().toString(36).slice(2)}`;
    el.innerHTML = `<div class="tryon"><img id="${id}" src="${image}" alt="${esc(caption)}">
      <div class="label">${esc(caption)}. AI image, for guidance only.</div>
      <div class="row">${extra.size ? `<button class="btn" data-act="add-size" data-size="${esc(extra.size)}" data-source="tryon">Add ${esc(extra.size)} to bag</button>` : ''}
        ${extra.actions || ''}<button class="btn ghost small" data-act="save" data-img="${id}">Save image</button></div></div>`;
    stream.scrollTop = stream.scrollHeight;
  }
  async function runTryOn(opts = {}) {
    const p = await getProduct();
    if (!p) return say('agent', 'Open a product page first.');
    if (NO_TRYON.test(`${p.type} ${p.title}`)) return say('agent', 'Try-on is off for underwear, shapewear and swimwear. I can still check your size.');
    const profile = await needProfile(['photo']);
    if (!profile) return;
    const d = describe(p);
    let image = d.image;
    let colour = d.colour;
    if (opts.colour && d.ci >= 0) {
      const v = p.variants.find((x) => String(x[`option${d.ci + 1}`]).toLowerCase() === String(opts.colour).toLowerCase());
      if (v?.featured_image?.src) {
        image = abs(v.featured_image.src);
        colour = opts.colour;
      }
    }
    const size = opts.size || d.size;
    await showTryOn([{ handle: p.handle, title: p.title, image, colour, size }], profile, `${shortName(p.title)}${colour ? ` in ${colour}` : ''}${size ? `, size ${size}` : ''}`, {
      size,
      note: opts.note,
      actions: '<button class="btn ghost small" data-act="goes">Goes with this</button>',
    });
  }

  // ---------- find a match ----------
  async function runMatch(mode, want = '', anchorOverride = null) {
    let anchor = anchorOverride;
    if (!anchor) {
      const p = await getProduct();
      if (!p) return say('agent', 'Open a product page first.');
      anchor = productSummary(p);
    }
    env.track('match_request', { mode, want, anchor: anchor.handle || 'outfit' });
    const el = thinking(mode === 'similar' ? 'Looking for similar pieces...' : `Looking for ${want || 'pieces'} that go with it...`);
    let catalog;
    try {
      catalog = await getCatalog();
    } catch {
      return fail(el, "I could not read this store's catalogue.");
    }
    const profile = await env.get('profile');
    const candidates = candidatesFor(anchor, mode, want, catalog, profile?.gender);
    if (!candidates.length) return fail(el, 'I found nothing in stock that fits. Try another kind of item.');
    const reply = await env.api('match', { anchor, mode, want, candidates, profile: slim(profile) });
    if (!reply.ok) return fail(el, reply.error);
    const byHandle = new Map(catalog.map((c) => [c.handle, c]));
    const picks = reply.data.picks.map((p) => ({ ...byHandle.get(p.handle), reason: p.reason })).filter((p) => p.handle);
    if (!picks.length) return fail(el, 'No good match this time. Name the item you want, for example "a skirt".');
    env.track('match_shown', { mode, handles: picks.map((p) => p.handle) });
    const title = mode === 'similar' ? 'Similar to this' : `Goes with ${esc(shortName(anchor.title))}${want && !anchor.excludeGroups ? `: ${esc(want)}` : ''}`;
    el.classList.add('wide');
    el.innerHTML = `<div class="label">${title}</div><div class="picks">${picks
      .map(
        (p) => `<div class="pick"><img src="${esc(sized(p.image, 200))}" alt="">
        <div><div class="ti">${esc(p.title)}</div><div class="label">${esc(money(p.price))}</div><div class="why">${esc(p.reason)}</div>
        <div class="row">${
          anchor.excludeGroups || !handle || mode === 'similar'
            ? `<button class="btn small" data-act="tryon-handle" data-handle="${esc(p.handle)}">See it on me</button>`
            : `<button class="btn small" data-act="pair" data-handle="${esc(p.handle)}">See together on me</button>`
        }<a class="btn ghost small" href="/products/${encodeURIComponent(p.handle)}" data-act="view" data-handle="${esc(p.handle)}">View</a></div></div></div>`
      )
      .join('')}</div>`;
    stream.scrollTop = stream.scrollHeight;
  }
  async function askWhatGoes() {
    const p = productCache;
    const profile = await env.get('profile');
    const group = p ? groupOfItem(p.type, p.title) : 'other';
    const options =
      group === 'bottoms' ? ['A top', 'A jacket', 'Shoes']
      : group === 'tops' ? (profile?.gender === 'man' ? ['Trousers', 'Jeans', 'A jacket'] : ['Trousers', 'A skirt', 'Jeans', 'A jacket'])
      : group === 'outerwear' ? ['A top', 'Trousers', 'Jeans']
      : ['A top', 'Trousers', 'A jacket'];
    say('agent', `<div>What are you looking for?</div><div class="row">${options
      .map((o) => `<button class="chip" data-act="goes-want" data-want="${esc(o.toLowerCase())}">${esc(o)}</button>`)
      .join('')}<button class="chip" data-act="goes-want" data-want="">Surprise me</button></div>`);
  }
  async function runPair(otherHandle) {
    const p = await getProduct();
    const profile = await needProfile(['photo']);
    if (!p || !profile) return;
    env.track('match_click', { handle: otherHandle, action: 'pair' });
    const other = await fetchProduct(otherHandle);
    const d = describe(p);
    const items = [
      { handle: p.handle, title: p.title, image: d.image, colour: d.colour },
      { handle: otherHandle, title: other.title, image: abs(other.featured_image || other.images?.[0]) },
    ];
    await showTryOn(items, profile, `${shortName(p.title)} with ${shortName(other.title)}`, {
      kind: 'pair',
      actions: `<a class="btn ghost small" href="/products/${encodeURIComponent(otherHandle)}">View ${esc(shortName(other.title))}</a>`,
    });
  }
  async function runTryOnHandle(otherHandle) {
    const profile = await needProfile(['photo']);
    if (!profile) return;
    env.track('match_click', { handle: otherHandle, action: 'tryon' });
    const other = await fetchProduct(otherHandle);
    if (NO_TRYON.test(`${other.type} ${other.title}`)) return say('agent', 'Try-on is off for underwear, shapewear and swimwear.');
    await showTryOn([{ handle: otherHandle, title: other.title, image: abs(other.featured_image || other.images?.[0]) }], profile, shortName(other.title), {
      actions: `<a class="btn ghost small" href="/products/${encodeURIComponent(otherHandle)}">View it</a>`,
    });
  }

  // ---------- add to bag ----------
  async function addSize(size, source = 'panel') {
    const p = await getProduct();
    if (!p) return;
    const d = describe(p);
    const v = variantFor(p, d, size);
    if (!v) return say('agent', `I could not find size ${esc(size)} in this colour.`);
    if (!v.available) return say('agent', `Size ${esc(size)} is sold out. <button class="btn ghost small" data-act="similar" data-want="${esc(`in stock in size ${size}`)}">Similar in my size</button>`);
    try {
      await addToCart(v.id, 1);
      engaged();
      env.track('add_to_cart', { handle: p.handle, size, source, price: v.price / 100 });
      say('agent', `Added ${esc(shortName(p.title))}${size ? `, size ${esc(size)}` : ''} to your bag. <a href="/cart">View bag</a>`);
    } catch (e) {
      say('agent', `<span class="err">${esc(e.message)}</span>`);
    }
  }

  // ---------- build the outfit (cart) ----------
  let lastCart = null;
  let lastOutfit = [];
  async function runBuild() {
    const el = thinking('Reading your bag...');
    let cart;
    try {
      cart = await getCart();
    } catch {
      return fail(el, 'I could not read your bag.');
    }
    lastCart = cart;
    if (!cart.items?.length) return fail(el, 'Your bag is empty. Add a few pieces, then build the outfit.');
    let ticked = 0;
    const rows = cart.items
      .map((it, i) => {
        const text = `${it.product_type} ${it.product_title}`;
        const blocked = NOT_WEARABLE.test(text) || NO_TRYON.test(text);
        const on = !blocked && ticked < 4 ? (ticked++, true) : false;
        return `<label class="${blocked ? 'off' : ''}"><input type="checkbox" data-i="${i}" ${on ? 'checked' : ''} ${blocked ? 'disabled' : ''}>
          <img src="${esc(sized(it.image, 120))}" alt=""><span>${esc(it.product_title)}${it.variant_title ? `<br><span class="label">${esc(it.variant_title)}</span>` : ''}
          ${blocked ? '<br><span class="label">Not part of an outfit</span>' : ''}</span></label>`;
      })
      .join('');
    el.classList.add('wide');
    el.innerHTML = `<div class="label">Build the outfit</div><div>Pick up to 4 items, then press Build.</div>
      <div class="items">${rows}</div><div class="warn"></div><div class="row"><button class="btn" data-act="build-go">Build</button></div>`;
    stream.scrollTop = stream.scrollHeight;
  }
  async function runOutfit(button) {
    const card = button.closest('.msg');
    const warn = card.querySelector('.warn');
    const chosen = [...card.querySelectorAll('.items input:checked')].map((box) => lastCart.items[Number(box.dataset.i)]);
    if (!chosen.length) return (warn.textContent = 'Pick at least one item.');
    const groups = chosen.map((it) => groupOfItem(it.product_type, it.product_title));
    const clash = ['bottoms', 'shoes', 'dresses'].find((g) => groups.filter((x) => x === g).length > 1);
    if (clash) return (warn.textContent = `Two ${clash === 'dresses' ? 'dresses or jumpsuits' : clash} can't be worn together. Untick one.`);
    warn.textContent = '';
    const profile = await needProfile(['photo']);
    if (!profile) return;
    lastOutfit = chosen;
    env.track('outfit_build', { count: chosen.length, handles: chosen.map((c) => c.handle) });
    say('user', esc(`Build: ${chosen.map((c) => shortName(c.product_title)).join(', ')}`));
    const items = chosen.map((it) => ({ handle: it.handle, title: it.product_title, image: abs(it.image), size: it.variant_title }));
    await showTryOn(items, profile, 'Your outfit', {
      kind: 'outfit',
      actions: `${chosen
        .map((it, i) => `<button class="btn ghost small" data-act="swap" data-i="${i}">Swap ${esc(shortName(it.product_title))}</button>`)
        .join('')}<button class="btn ghost small" data-act="missing">Add what's missing</button>
        <button class="btn ghost small" data-act="build">Change items</button>`,
    });
  }
  const cartAnchor = (it) => ({ handle: it.handle, title: it.product_title, type: it.product_type, image: abs(it.image) });

  // ---------- "it doesn't fit" (demo scenario with sample order data) ----------
  async function runExchange(sizeWanted) {
    const p = await getProduct();
    if (!p) return say('agent', 'Open the product you bought, and I will help with the exchange.');
    const d = describe(p);
    const current = d.size || d.sizes[0] || '';
    const i = d.sizes.indexOf(current);
    const next = sizeWanted || d.sizes[i + 1] || d.sizes[i - 1] || current;
    const nextInStock = d.inStock.some((s) => sameSize(s, next));
    env.track('exchange_start', { handle: p.handle, from: current, to: next });
    say(
      'agent',
      `<span class="badge">Demo order, sample data</span>
      <div style="margin-top:6px"><b>${esc(shortName(p.title))}</b>, size ${esc(current)}, delivered 12 days ago.</div>
      <div>Sorry it doesn't fit. ${nextInStock ? `Size ${esc(next)} is in stock.` : `Size ${esc(next)} is sold out right now.`}</div>
      <div class="row"><button class="btn" data-act="tryon" data-size="${esc(next)}" data-note="${esc(`Show the fit of size ${next}.`)}">See ${esc(next)} on me</button>
      ${nextInStock ? `<button class="btn ghost" data-act="book" data-size="${esc(next)}">Swap for ${esc(next)}</button>` : `<button class="btn ghost" data-act="similar" data-want="${esc(`in stock in size ${next}`)}">Similar in ${esc(next)}</button>`}</div>`,
      true
    );
  }

  // ---------- chat ----------
  const history = [];
  async function sendChat(message) {
    say('user', esc(message));
    history.push({ role: 'user', text: message });
    env.track('question', { text: message.slice(0, 300), kind: pageKind, handle });
    const el = thinking('Thinking...');
    const page = { kind: pageKind, store: location.host };
    try {
      if (handle) page.product = productSummary(await getProduct());
      else if (onCart) page.cart = (await getCart()).items.map((i) => i.product_title);
    } catch {}
    const reply = await env.api('chat', { messages: history, page, profile: slim(await env.get('profile')) });
    if (!reply.ok) return fail(el, reply.error);
    el.textContent = reply.data.reply;
    history.push({ role: 'agent', text: reply.data.reply });
    const action = reply.data.action;
    env.track('answer', {
      action: action?.type || null,
      handedOff: /pass (it|this|that|your question)? ?(on )?to the store|store's team|our team will/i.test(reply.data.reply),
    });
    if (!action?.type) return;
    if (action.type === 'advise') runAdvise();
    else if (action.type === 'tryon') runTryOn({ size: action.size });
    else if (action.type === 'goes_with') runMatch('goes', action.want || '');
    else if (action.type === 'similar') runMatch('similar', action.want || '');
    else if (action.type === 'add_to_cart') addSize(action.size || '', 'chat');
    else if (action.type === 'build_outfit') runBuild();
    else if (action.type === 'exchange') runExchange(action.size);
  }

  // ---------- clicks ----------
  root.addEventListener('click', async (event) => {
    const target = event.target.closest('[data-act]');
    if (!target) return;
    const { act, size, colour, handle: otherHandle, want, img, i, note, source } = target.dataset;
    if (act === 'toggle') return togglePanel();
    if (act === 'view') return env.track('match_click', { handle: otherHandle, action: 'view' });
    await openPanel();
    if (act === 'profile') profileForm();
    else if (act === 'profile-delete') {
      await env.clear();
      env.track('profile_deleted', {});
      say('agent', 'Deleted your photo, sizes, skin tone and saved images from this device.');
      renderBadge();
    } else if (act === 'advise') runAdvise();
    else if (act === 'tryon') runTryOn({ size, note });
    else if (act === 'tryon-colour') runTryOn({ colour });
    else if (act === 'goes') askWhatGoes();
    else if (act === 'goes-want') runMatch('goes', want || '');
    else if (act === 'similar') runMatch('similar', want || '');
    else if (act === 'pair') runPair(otherHandle);
    else if (act === 'tryon-handle') runTryOnHandle(otherHandle);
    else if (act === 'add-size') addSize(size, source);
    else if (act === 'build') runBuild();
    else if (act === 'build-go') runOutfit(target);
    else if (act === 'swap') runMatch('similar', '', cartAnchor(lastOutfit[Number(i)]));
    else if (act === 'missing') {
      const groups = lastOutfit.map((it) => groupOfItem(it.product_type, it.product_title));
      runMatch('goes', 'one piece that completes this outfit', {
        handle: '',
        title: lastOutfit.map((it) => it.product_title).join(' + '),
        type: 'outfit',
        image: abs(lastOutfit[0]?.image),
        excludeGroups: groups,
      });
    } else if (act === 'nofit') runExchange();
    else if (act === 'book') {
      env.track('exchange_book', { size });
      say('agent', `Swap booked for size ${esc(size)} (demo). The new size ships today and the return label is in your email. In the live product, the store's returns app books this.`);
    } else if (act === 'save') {
      const picture = root.getElementById(img);
      if (!picture) return;
      const link = document.createElement('a');
      link.href = picture.src;
      link.download = 'my-look.png';
      link.click();
    }
  });
  root.addEventListener('change', (event) => {
    if (!event.target.matches('.items input[type="checkbox"]')) return;
    const card = event.target.closest('.msg');
    if (card.querySelectorAll('.items input:checked').length > 4) {
      event.target.checked = false;
      card.querySelector('.warn').textContent = 'One outfit holds up to 4 items.';
    }
  });
  $('.composer').addEventListener('submit', (event) => {
    event.preventDefault();
    const input = $('.composer input');
    const message = input.value.trim();
    if (!message) return;
    input.value = '';
    sendChat(message);
  });
  env.onToggle(togglePanel);

  // ---------- arrival from an AI assistant ----------
  function arrivalSource() {
    const q = new URLSearchParams(location.search);
    const s = `${q.get('utm_source') || ''} ${document.referrer}`.toLowerCase();
    if (/chatgpt|openai/.test(s)) return 'ChatGPT';
    if (/perplexity/.test(s)) return 'Perplexity';
    if (/copilot/.test(s)) return 'Copilot';
    if (/gemini/.test(s)) return 'Gemini';
    if (q.get('utm_medium') === 'catalog') return 'an AI assistant';
    return '';
  }
  const source = arrivalSource();
  if (source && handle) {
    const nudge = $('.nudge');
    nudge.textContent = `Came from ${source}? I can check your size and show this on you.`;
    nudge.hidden = false;
    setTimeout(() => (nudge.hidden = true), 10000);
  }

  // ---------- inline fit badge on the product page ----------
  async function renderBadge() {
    if (!handle) return;
    const form = document.querySelector('form[action*="/cart/add"]');
    if (!form) return;
    let badgeHost = document.getElementById('fit-agent-badge');
    if (!badgeHost) {
      badgeHost = document.createElement('div');
      badgeHost.id = 'fit-agent-badge';
      badgeHost.style.cssText = 'all: initial; display: block; margin: 12px 0;';
      badgeHost.attachShadow({ mode: 'open' });
      form.parentElement.insertBefore(badgeHost, form);
      badgeHost.shadowRoot.addEventListener('click', async () => {
        await openPanel();
        const profile = await env.get('profile');
        if (readyForAdvice(profile)) runAdvise();
        else profileForm();
      });
    }
    const shadow = badgeHost.shadowRoot;
    const style = `<style>.b{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;padding:10px 12px;border:1px solid #e3e3e3;border-radius:10px;
      font:13px/1.4 ${look.font};color:#1a1a1a;cursor:pointer;background:#fff}.b b{font-weight:700}.d{color:${look.accent};letter-spacing:1px}
      .w{margin-left:auto;text-decoration:underline;color:#555}</style>`;
    let p;
    try {
      p = await getProduct();
    } catch {
      return;
    }
    if (NOT_WEARABLE.test(`${p.type} ${p.title}`)) return badgeHost.remove();
    const profile = await env.get('profile');
    if (!profile) {
      shadow.innerHTML = `${style}<div class="b">&#10022; <span>See this on you, with your size and colour match.</span><span class="w">Set up</span></div>`;
      return;
    }
    if (!readyForAdvice(profile) || !profile.skinTone) {
      shadow.innerHTML = `${style}<div class="b">&#10022; <span>Add your gender, usual size and skin tone to see your size and match.</span><span class="w">Finish</span></div>`;
      return;
    }
    shadow.innerHTML = `${style}<div class="b">&#10022; <span>Checking your size and colour match...</span></div>`;
    try {
      const a = await getAdvice(p, profile);
      const badgeKey = `fitAgentBadge:${env.sessionId}:${p.handle}`;
      if (!sessionStorage.getItem(badgeKey)) {
        sessionStorage.setItem(badgeKey, '1');
        env.track('badge_shown', { handle: p.handle, size: a.size?.recommended, colour: a.colour?.score, shape: a.shape?.score });
      }
      shadow.innerHTML = `${style}<div class="b">&#10022; <span>For you: <b>Size ${esc(a.size?.recommended)}</b></span>
        <span>Colour <span class="d">${dots(a.colour?.score)}</span> ${esc(a.colour?.score)}/5</span>
        <span>Shape <span class="d">${dots(a.shape?.score)}</span> ${esc(a.shape?.score)}/5</span><span class="w">Why?</span></div>`;
    } catch {
      shadow.innerHTML = `${style}<div class="b">&#10022; <span>See this on you, with your size and colour match.</span><span class="w">Open</span></div>`;
    }
  }
  renderBadge();
  if (handle) {
    let lastVariant = null;
    setInterval(async () => {
      if (!productCache) return;
      const id = selectedVariant(productCache).id;
      if (lastVariant && id !== lastVariant) renderBadge();
      lastVariant = id;
    }, 1500);
    env.onProfileChange(renderBadge);
  }

  // ---------- "Build the outfit" button on the cart page ----------
  if (onCart) {
    const checkout = document.querySelector('button[name="checkout"], input[name="checkout"], a[href*="/checkout"]');
    if (checkout?.parentElement) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = 'Build the outfit';
      button.style.cssText = `display:block;width:100%;margin:0 0 10px;padding:14px;border-radius:6px;border:1px solid ${look.accent};
        background:#fff;color:${look.accent};font:600 15px ${look.font};cursor:pointer;`;
      button.addEventListener('click', async (event) => {
        event.preventDefault();
        await openPanel();
        runBuild();
      });
      checkout.parentElement.insertBefore(button, checkout);
    }
  }
})();
