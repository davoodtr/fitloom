// Fitloom: the shared widget. The store's theme loads it from the agent server as widget.js, after
// env-storefront.js. The environment object gives storage, server calls, tracking and the merchant's controls.
(() => {
  const env = window.FitAgentEnv;
  if (!env || window.__fitAgent) return;
  window.__fitAgent = true;

  const isShopify = !!document.querySelector(
    'link[href*="cdn.shopify.com"],script[src*="cdn.shopify.com"],link[href*="/cdn/shop/"],script[src*="/cdn/shop/"]'
  );
  if (!isShopify) return;

  const controls = env.controls || {};
  const handle = (location.pathname.match(/\/products\/([^/?#]+)/) || [])[1] || null;
  const onCart = /\/cart\/?$/.test(location.pathname);
  const pageKind = handle ? 'product' : onCart ? 'cart' : 'other';
  // Answers follow the store's page language, or the shopper's browser language.
  const language = (document.documentElement.lang || navigator.language || 'en').slice(0, 5);
  // The product-page button: the merchant's text, or text B for half the browsers during a text test.
  const productLauncher = (env.variant === 'b' && controls.copyTestB) || controls.launcherText || 'Find my size';

  // Every visit is counted and tagged, including the 10% of shoppers who never see the agent.
  env.track('page_view', { kind: pageKind, handle, aiSource: arrivalSource(), variant: env.variant || undefined, label: env.variant ? productLauncher : undefined });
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
  const DAY = 86_400_000;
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
  const once = (key) => {
    try {
      if (sessionStorage.getItem(key)) return false;
      sessionStorage.setItem(key, '1');
    } catch {}
    return true;
  };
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
  // The merchant can switch try-on off for a product group, for chosen products, or with the tag "fitloom-no-tryon".
  const tryonOffGroups = new Set(controls.tryonOff || []);
  const hiddenHandles = new Set(controls.hidden || []);
  function noTryOn(type, title, itemHandle, tags) {
    if (NO_TRYON.test(`${type} ${title}`)) return 'Try-on is off for underwear, shapewear and swimwear. I can still check your size.';
    const t = (Array.isArray(tags) ? tags : String(tags || '').split(',')).map((x) => String(x).trim().toLowerCase());
    if (hiddenHandles.has(itemHandle) || t.includes('fitloom-no-tryon') || tryonOffGroups.has(groupOfItem(type, title))) {
      return 'The store has switched try-on off for this item. I can still check your size.';
    }
    return '';
  }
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
  const TRUST =
    'Your photo is saved only on this device. Each try-on sends it to our image model, and Fitloom keeps no copy. The store never sees it, it is not used to train AI, and you can delete it at any time.';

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

  // ---------- Klaviyo: when the store runs Klaviyo, Fitloom moments become events for its flows ----------
  function klaviyo(name, props) {
    if (controls.klaviyo === false) return;
    try {
      if (window.klaviyo && typeof window.klaviyo.push === 'function') window.klaviyo.push(['track', name, props]);
      else if (Array.isArray(window._learnq)) window._learnq.push(['track', name, props]);
    } catch {}
  }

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
  const fetchProduct = async (h) => {
    const res = await fetch(`/products/${h}.js`, { headers: { accept: 'application/json' } });
    if (!res.ok) throw new Error('That product is not available right now. Try another one.');
    return res.json();
  };
  const optionNames = (p) => (p.options || []).map((o) => (typeof o === 'string' ? o : o.name));
  const optionIndex = (p, re) => optionNames(p).findIndex((n) => re.test(n));
  function selectedVariant(p) {
    const formId = document.querySelector('form[action*="/cart/add"] [name="id"]')?.value;
    const urlId = new URLSearchParams(location.search).get('variant');
    const id = Number(formId || urlId);
    return p.variants.find((v) => v.id === id) || p.variants.find((v) => v.available) || p.variants[0];
  }
  function describe(p, variant) {
    const v = variant || selectedVariant(p);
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
  async function addItems(items) {
    const res = await fetch('/cart/add.js', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ items }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.description || data.message || 'I could not add it to the bag.');
    document.dispatchEvent(new CustomEvent('cart:refresh', { bubbles: true }));
    return data;
  }
  const addToCart = (variantId, quantity = 1) => addItems([{ id: variantId, quantity }]);
  // Items Fitloom put in the bag, kept on this device, so it can ask later how they fitted.
  async function rememberBag(entries) {
    const list = ((await env.get('bag')) || []).filter((x) => !entries.some((e) => e.handle === x.handle));
    await env.set({ bag: [...entries.map((e) => ({ ...e, at: Date.now() })), ...list].slice(0, 20) });
  }
  async function getCatalog() {
    const key = `fitAgentCatalog2:${location.host}`;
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
        const si = (p.options || []).findIndex((o) => /size/i.test(o.name));
        // Sizes in the colour a shopper gets first (the first one in stock), as describe() picks it.
        const first = p.variants.find((v) => v.available) || p.variants[0] || {};
        const sameColour = (v) => ci < 0 || v[`option${ci + 1}`] === first[`option${ci + 1}`];
        const sizeOf = (v) => v[`option${si + 1}`];
        items.push({
          handle: p.handle,
          title: p.title,
          type: p.product_type || '',
          tags: (Array.isArray(p.tags) ? p.tags : String(p.tags || '').split(',')).slice(0, 3),
          price: Math.min(...p.variants.map((v) => Number(v.price) || 0)),
          image: p.images?.[0]?.src || '',
          available: p.variants.some((v) => v.available),
          colours: ci >= 0 ? (p.options[ci].values || []).slice(0, 5) : [],
          sizes: si >= 0 ? [...new Set(p.variants.filter(sameColour).map(sizeOf))] : [],
          sizesInStock: si >= 0 ? [...new Set(p.variants.filter((v) => sameColour(v) && v.available).map(sizeOf))] : [],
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
  // The store's own delivery and returns policies, read from its public policy pages, for support answers.
  async function storePolicies() {
    const key = `fitAgentPolicies:${location.host}`;
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) || 'null');
      if (saved) return saved;
    } catch {}
    const read = async (path) => {
      try {
        const res = await fetch(path, { headers: { accept: 'text/html' } });
        if (!res.ok) return '';
        const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
        const body = doc.querySelector('.shopify-policy__body') || doc.querySelector('.shopify-policy__container') || doc.querySelector('main');
        return (body?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 2500);
      } catch {
        return '';
      }
    };
    const out = { shipping: await read('/policies/shipping-policy'), returns: await read('/policies/refund-policy') };
    try {
      sessionStorage.setItem(key, JSON.stringify(out));
    } catch {}
    return out;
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
  const side = controls.position === 'left' ? 'left' : 'right';

  const CSS = `
    :host { --font: ${look.font}; --accent: ${look.accent}; --accent-text: ${look.accentText}; }
    * { box-sizing: border-box; }
    .launch { position: fixed; ${side}: 20px; bottom: 88px; z-index: 2147483646; display: flex; align-items: center; gap: 8px;
      padding: 13px 18px; border: none; border-radius: 999px; background: var(--accent); color: var(--accent-text);
      font: 600 14px/1 var(--font); box-shadow: 0 8px 24px rgba(0,0,0,.2); cursor: pointer; }
    .nudge { position: fixed; ${side}: 20px; bottom: 144px; z-index: 2147483646; max-width: 290px; padding: 11px 13px;
      background: #fff; color: #1a1a1a; border-radius: 12px; font: 13px/1.4 var(--font); box-shadow: 0 6px 20px rgba(0,0,0,.18); }
    .nudge .row { margin-top: 8px; } .nudge .x { position: absolute; top: 4px; right: 6px; font-size: 18px; }
    .panel { position: fixed; top: 0; ${side}: 0; height: 100vh; width: 400px; max-width: 100vw; z-index: 2147483647; display: flex;
      flex-direction: column; background: #fff; color: #1a1a1a; font: 14px/1.45 var(--font); box-shadow: 0 0 32px rgba(0,0,0,.18); }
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
    .chip.hi { background: var(--accent); border-color: var(--accent); color: var(--accent-text); font-weight: 600; }
    .tryit { display: flex; gap: 12px; align-items: center; margin-top: 12px; padding: 10px; border: 1px solid var(--accent); border-radius: 12px; background: #fafafa; }
    .tryit img { width: 64px; height: 80px; object-fit: cover; border-radius: 8px; flex: none; }
    .tryit .btn { margin-top: 8px; }
    .glow { position: relative; overflow: hidden; }
    .glow::after { content: ""; position: absolute; inset: 0; background: linear-gradient(100deg, transparent 20%, rgba(255,255,255,.45) 50%, transparent 80%);
      transform: translateX(-100%); animation: sheen 2.8s ease-in-out infinite; }
    @keyframes sheen { 60%, 100% { transform: translateX(100%); } }
    @media (prefers-reduced-motion: reduce) { .glow::after { animation: none; } }
    .composer { display: flex; gap: 8px; padding: 8px 16px 14px; background: #fff; }
    .composer input { flex: 1; min-width: 0; border: 1px solid #ddd; border-radius: 10px; padding: 10px 12px; font: 14px var(--font); }
    .btn { display: inline-block; border: none; border-radius: 10px; padding: 9px 12px; background: var(--accent); color: var(--accent-text);
      font: 600 13px var(--font); cursor: pointer; text-decoration: none; }
    .btn.ghost { background: #fff; color: #1a1a1a; border: 1px solid #ddd; }
    .btn.small { padding: 6px 9px; font-size: 12px; }
    .btn[disabled] { opacity: .45; cursor: default; }
    .link { background: none; border: none; padding: 0; color: inherit; font: inherit; text-decoration: underline; cursor: pointer; }
    .row { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; align-items: center; }
    .label { font-size: 12px; color: #777; }
    .size { font-size: 22px; font-weight: 700; margin: 2px 0; }
    .badge { display: inline-block; padding: 2px 7px; border-radius: 6px; background: #f1f1f1; color: #555; font-size: 11px; font-weight: 600; vertical-align: middle; }
    ul.reasons { margin: 6px 0 0; padding-left: 18px; }
    .rating { margin-top: 10px; }
    .rating .name { font-weight: 600; margin-right: 6px; }
    .dots { color: var(--accent); letter-spacing: 1px; }
    .sum { margin: 10px 0 0; color: #444; }
    .hint { margin-top: 8px; padding: 8px 10px; border-radius: 10px; background: #f4f4f4; font-size: 13px; color: #333; }
    .tryon img { width: 100%; display: block; border-radius: 12px; }
    .why { margin-top: 8px; font-size: 13px; color: #333; }
    .skeleton { width: 100%; aspect-ratio: 3 / 4; border-radius: 12px; background: linear-gradient(90deg, #eee, #f8f8f8, #eee);
      background-size: 200% 100%; animation: shine 1.2s infinite linear; }
    @keyframes shine { to { background-position: -200% 0; } }
    .progress { margin-top: 8px; font-size: 13px; color: #333; font-weight: 600; }
    .picks { display: grid; gap: 8px; margin-top: 6px; }
    .pick { display: flex; gap: 10px; padding: 8px; background: #fff; border: 1px solid #eee; border-radius: 12px; }
    .pick img { width: 64px; height: 80px; object-fit: cover; border-radius: 8px; flex: none; }
    .pick .ti { font-weight: 600; font-size: 13px; } .pick .why { font-size: 12px; color: #555; margin-top: 2px; }
    .items label { display: flex; gap: 10px; align-items: center; padding: 6px 0; cursor: pointer; }
    .items img { width: 44px; height: 56px; object-fit: cover; border-radius: 6px; flex: none; }
    .items .off { opacity: .45; cursor: default; }
    .lookset { margin-top: 12px; padding-top: 10px; border-top: 1px solid #eee; }
    .lookset .it { display: flex; gap: 10px; align-items: center; padding: 5px 0; font-size: 13px; }
    .lookset .it span { flex: 1; min-width: 0; }
    .lookset select { padding: 6px 8px; border: 1px solid #ccc; border-radius: 8px; font: 13px var(--font); background: #fff; color: #1a1a1a; }
    .offer { margin-top: 10px; padding: 10px; border-radius: 10px; border: 1px dashed var(--accent); font-size: 13px; }
    .warn { color: #b00020; font-size: 12px; margin-top: 6px; }
    .err { color: #b00020; }
    .think { color: #666; font-size: 13px; }
    .think span { display: inline-block; width: 6px; height: 6px; margin-right: 3px; border-radius: 50%; background: #999; animation: blink 1s infinite; }
    .think span:nth-child(2) { animation-delay: .2s; } .think span:nth-child(3) { animation-delay: .4s; }
    @keyframes blink { 50% { opacity: .2; } }
    .trust { margin-top: 8px; padding: 8px 10px; border-radius: 10px; background: #f1f7f3; color: #24543a; font-size: 12px; line-height: 1.45; }
    .qform input { flex: 1; min-width: 0; border: 1px solid #ccc; border-radius: 10px; padding: 9px 11px; font: 14px var(--font); }
    .pf .h { font-weight: 700; font-size: 13px; margin: 16px 0 6px; }
    .pf .h .opt { font-weight: 400; font-size: 12px; color: #888; margin-left: 4px; }
    .pf .hint { font-size: 12px; color: #777; margin-top: 5px; background: none; padding: 0; }
    .pf .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 10px; margin-top: 8px; }
    .pf .f { display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: #555; margin-top: 8px; }
    .pf input[type="number"], .pf input[type="email"], .pf input[type="text"], .pf select, .pf textarea { width: 100%; padding: 11px 12px; border: 1px solid #ccc; border-radius: 10px;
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
    .track a { color: inherit; }
    @media (max-width: 480px) { .panel { width: 100vw; } }
  `;

  // ---------- panel ----------
  const host = document.createElement('div');
  host.id = 'fit-agent';
  host.style.cssText = 'all: initial;';
  const root = host.attachShadow({ mode: 'open' });
  document.documentElement.appendChild(host);
  const launchLabel = onCart ? 'Build the outfit' : handle ? productLauncher : 'Fit assistant';
  root.innerHTML = `<style>${CSS}</style>
    <div class="nudge" hidden></div>
    <button class="launch" data-act="toggle">&#10022; <span>${esc(launchLabel)}</span></button>
    <aside class="panel" hidden>
      <header><div><div class="t">Your fit assistant</div><div class="s">${esc(location.host.replace(/^www\./, ''))}</div></div>
        <button class="x" data-act="toggle" title="Close">&times;</button></header>
      <div class="stream"></div>
      <div class="chips"></div>
      <form class="composer"><input placeholder="Ask about size, delivery, returns or your order" aria-label="Message"><button class="btn" type="submit">Send</button></form>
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
  // A small bubble beside the button, for a moment of doubt (size guide, size switching) or a question after delivery.
  let nudgeTimer = null;
  function showNudge(html, ms = 12000) {
    const nudge = $('.nudge');
    nudge.innerHTML = `<button class="x" data-act="nudge-close" title="Close">&times;</button>${html}`;
    nudge.hidden = false;
    clearTimeout(nudgeTimer);
    if (ms) nudgeTimer = setTimeout(() => (nudge.hidden = true), ms);
  }

  let opened = false;
  // quiet: an action follows at once, so the first-open prompts (size, photo) are left out.
  async function openPanel({ quiet = false } = {}) {
    $('.panel').hidden = false;
    $('.nudge').hidden = true;
    if (opened) return;
    opened = true;
    env.track('panel_open', { kind: pageKind, handle, variant: env.variant || undefined });
    engaged();
    renderChips();
    const source = arrivalSource();
    const profile = (await env.get('profile')) || {};
    if (source && handle) say('agent', `Welcome from ${esc(source)}. I can check your size and show this on you before you decide.`);
    else if (onCart) say('agent', 'Pick items from your bag and I will show the outfit on you.');
    else if (handle) say('agent', 'I find your size in this item first, then show it on you. I can also answer delivery, returns and order questions.');
    else say('agent', 'Open a product to see it on you, or build an outfit from your bag. I can also answer delivery, returns and order questions.');
    if (quiet) return;
    if (handle && !hasSizes(profile)) quickSizeCard();
    else if (!profile.photo) say('agent', `Add one photo to see clothes on you. <div class="row"><button class="btn ghost small" data-act="photo">Add my photo</button></div>`);
  }
  function togglePanel() {
    if (!$('.panel').hidden) return ($('.panel').hidden = true);
    // Shoppers asked for the size first (shopper survey, Dec 16): on a product page the button finds it at once,
    // and "See it on me" follows the size answer.
    if (handle && !opened) return openPanel({ quiet: true }).then(sizeFirst);
    openPanel();
  }
  async function sizeFirst() {
    const profile = await env.get('profile');
    if (hasSizes(profile)) runAdvise();
    else quickSizeCard();
  }
  function renderChips() {
    const chips = handle
      ? [['advise', 'My size'], ['tryon', 'See it on me'], ['goes', 'Goes with this'], ['similar', 'Similar to this'], ['build', 'Build the outfit'], ['nofit', "It doesn't fit"], ['order', 'Where is my order?']]
      : [['build', 'Build the outfit'], ['order', 'Where is my order?']];
    $('.chips').innerHTML =
      chips.map(([act, label]) => `<button class="chip${act === 'tryon' ? ' hi' : ''}" data-act="${act}"${act === 'tryon' ? ' data-from="chip"' : ''}>${esc(label)}</button>`).join('') +
      '<button class="chip" data-act="profile">My fit profile</button>';
  }
  // A size check needs one size the shopper knows. Gender and measurements only sharpen it.
  const hasSizes = (p) => !!(p && (p.size || p.ukSize || p.heightCm || p.chestCm || p.usualSizes));
  // What the shopper asked for before the agent needed a size or a photo: it runs as soon as they give it.
  let pendingAction = null;
  function resumePending() {
    const fn = pendingAction;
    pendingAction = null;
    if (fn) fn();
  }
  async function needProfile(needs, resume) {
    const profile = (await env.get('profile')) || {};
    const needSize = needs.includes('measure') && !hasSizes(profile);
    const needPhoto = needs.includes('photo') && !profile.photo;
    if (!needSize && !needPhoto) return profile;
    pendingAction = resume || null;
    if (needSize) quickSizeCard();
    else photoCard();
    return null;
  }

  // ---------- one question for a size: no sign-up, no measurements ----------
  const QUICK_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
  function quickSizeCard() {
    const el = say(
      'agent',
      `<div><b>What size do you usually wear?</b> One tap, and I pick your size in this product.</div>
      <div class="row">${QUICK_SIZES.map((s) => `<button class="chip" data-act="quick-size" data-size="${s}">${s}</button>`).join('')}</div>
      <form class="qform row"><input name="usual" placeholder="Or type it: UK 12, or M at Zara" aria-label="Your usual size"><button class="btn small" type="submit">OK</button></form>
      <div class="label" style="margin-top:8px">It stays on this device. <button class="link" data-act="profile">Add measurements for a closer fit</button></div>`,
      true
    );
    el.querySelector('.qform').addEventListener('submit', (e) => {
      e.preventDefault();
      const value = e.target.usual.value.trim();
      if (value) saveQuickSize({ usualSizes: value });
    });
  }
  async function saveQuickSize(values, { fromBadge = false } = {}) {
    const profile = (await env.get('profile')) || {};
    await env.set({ profile: { ...profile, ...values } });
    env.track('size_quick', { kind: values.size ? 'letter' : 'typed', where: fromBadge ? 'product page' : 'panel', handle });
    if (fromBadge) return renderBadge();
    say('user', esc(values.size || values.usualSizes));
    renderBadge();
    if (pendingAction) resumePending();
    else if (handle) runAdvise();
  }

  // ---------- one photo, with the privacy promise where the shopper adds it ----------
  function wireDrop(form, onPhoto) {
    const zone = form.querySelector('.drop');
    const fileInput = form.querySelector('.file');
    const note = form.querySelector('.note');
    async function takeFile(file) {
      if (!file) return;
      if (!/^image\//.test(file.type)) return (note.textContent = 'That file is not a photo. Use a JPG or PNG.');
      note.textContent = 'Reading your photo...';
      let photo;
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
      onPhoto(photo);
    }
    zone.addEventListener('click', () => fileInput.click());
    zone.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      fileInput.click();
    });
    zone.addEventListener('fit-file', (e) => takeFile(e.detail));
    fileInput.addEventListener('change', () => takeFile(fileInput.files[0]));
  }
  const dropZone = (photo) => `<div class="drop${photo ? ' has' : ''}" tabindex="0" role="button" aria-label="Add your photo. Drop it here, or press Enter to choose a file.">
      <div class="ic">&#8682;</div>
      <img class="prev" alt="Your photo" ${photo ? `src="${photo}"` : 'hidden'}>
      <div class="dz"><b>${photo ? 'Drop a new photo here' : 'Drop your photo here'}</b><span>or click to choose a file</span></div>
    </div>
    <input class="file" type="file" accept="image/*" hidden>`;
  function photoCard() {
    const el = say(
      'agent',
      `<form class="pf"><div><b>Add one photo to see it on you.</b></div>
        <div style="margin-top:10px">${dropZone('')}</div>
        <div class="hint">Full body from head to feet, a plain wall and good light.</div>
        <div class="trust">&#128274; ${TRUST}</div>
        <div class="row actions"><button class="btn" type="submit" disabled>Use this photo</button></div>
        <div class="label note"></div></form>`,
      true
    );
    const form = el.querySelector('form');
    let photo = '';
    wireDrop(form, (p) => {
      photo = p;
      form.querySelector('[type="submit"]').disabled = false;
      form.querySelector('.note').textContent = 'Photo ready.';
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!photo) return;
      const profile = (await env.get('profile')) || {};
      await env.set({ profile: { ...profile, photo } });
      env.track('profile_saved', { photo: true, quick: true });
      form.querySelector('.note').textContent = 'Saved on this device.';
      form.querySelector('[type="submit"]').disabled = true;
      const waiting = !!pendingAction;
      resumePending();
      if (!waiting && handle) say('agent', 'Photo saved. <div class="row"><button class="btn small" data-act="tryon">See it on me</button></div>');
    });
  }

  // ---------- the full fit profile, inside the panel ----------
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
      `<form class="pf"><div class="label">Your fit profile. It stays on this device, and the agent uses it only for what you ask. Every part is optional.</div>
        <div class="h">Your photo <span class="opt">for try-on</span></div>
        ${dropZone(photo)}
        <div class="hint">Full body from head to feet, a plain wall, good light and close-fitting clothes.</div>
        <div class="trust">&#128274; ${TRUST}</div>
        <div class="h">Your usual size</div>
        <div class="pills">${pills('size', LETTER_SIZES, p.size)}</div>
        <div class="grid">
          <label class="f">UK clothing size<select name="ukSize">${ukOptions(p.gender, p.ukSize)}</select></label>
          <label class="f">UK shoe size<select name="shoeSize"><option value="">Choose</option>${optionList(SHOE_UK.map((s) => [s, s]), p.shoeSize)}</select></label>
        </div>
        <div class="h">Gender <span class="opt">optional, to read men's and women's cuts</span></div>
        <div class="pills">${pills('gender', GENDERS, p.gender)}</div>
        <div class="h">Your measurements <span class="opt">optional, for a closer fit</span></div>
        <div class="grid">${measure('heightCm', 'Height (cm)', 178)}${measure('chestCm', 'Chest or bust (cm)', 100)}${measure('waistCm', 'Waist (cm)', 84)}${measure('hipsCm', 'Hips (cm)', 98)}${measure('insideLegCm', 'Inside leg (cm)', 81)}</div>
        <label class="f">Sizes you wear in other brands<textarea name="usualSizes" rows="3" placeholder="For example: M at Zara, 32/32 jeans at Levi's, UK 9 at Nike">${esc(p.usualSizes || '')}</textarea></label>
        <div class="h">Fit you like</div>
        <div class="pills">${pills('fit', [['fitted', 'Fitted'], ['regular', 'Regular'], ['relaxed', 'Relaxed']], p.fit || 'regular')}</div>
        <div class="h">Skin tone <span class="opt">optional, for colour advice only</span></div>
        <div class="tones">${TONES.map(([v, c]) => `<button type="button" class="tone${skinTone === v ? ' on' : ''}" data-tone="${v}" title="${v}" aria-label="${v}" style="background:${c}"></button>`).join('')}</div>
        <div class="pills">${pills('undertone', [['warm', 'Warm undertone'], ['cool', 'Cool'], ['neutral', 'Neutral'], ['not sure', 'Not sure']], p.undertone || 'not sure')}</div>
        <label class="ck"><input type="checkbox" name="consent"> Suggest my tone from my photo</label>
        <div class="row actions"><button class="btn" type="submit">Save</button><button class="btn ghost" type="button" data-act="profile-delete">Delete everything</button></div>
        <div class="label note"></div></form>`,
      true
    );
    const form = el.querySelector('form');
    const note = el.querySelector('.note');
    const markTone = () => form.querySelectorAll('.tone').forEach((b) => b.classList.toggle('on', b.dataset.tone === skinTone));
    wireDrop(form, (newPhoto) => {
      photo = newPhoto;
      note.textContent = 'Photo added. Press Save to keep it.';
    });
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
      const gaps = [!hasSizes(next) && 'your usual size', !photo && 'a photo for try-on'].filter(Boolean);
      note.textContent = gaps.length ? `Saved. Add ${gaps.join(' and ')} to use every feature.` : 'Saved.';
      renderBadge();
      resumePending();
    });
  }

  // A photo dropped anywhere on the panel goes to the newest photo form, and never opens in the tab.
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
    if (!latestDropZone()) photoCard();
    latestDropZone()?.dispatchEvent(new CustomEvent('fit-file', { detail: file }));
  });

  // ---------- the fit hint: catalogue details and earlier buyers, for every shopper ----------
  async function getHint(h) {
    const key = `fitAgentHint:${h}`;
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) || 'null');
      if (saved) return saved;
    } catch {}
    const reply = await env.api('fit', { handle: h });
    const hint = reply.ok ? reply.data : { hint: null };
    try {
      sessionStorage.setItem(key, JSON.stringify(hint));
    } catch {}
    return hint;
  }

  // ---------- size advice, colour match and shape match ----------
  const lastAdvice = new Map();
  const adviceInFlight = new Map();
  async function getAdvice(p, profile) {
    const d = describe(p);
    // The page's size guide belongs to the page's own product only.
    const guide = p.handle === handle ? sizeGuide() : '';
    const key = `advice:${p.handle}:${d.v.id}:${hash(JSON.stringify(slim(profile)))}:${language}`;
    const saved = await env.get(key);
    if (saved) return saved;
    // The fit line and the panel can ask at the same moment: one model call serves both.
    if (!adviceInFlight.has(key)) {
      adviceInFlight.set(
        key,
        (async () => {
          const reply = await env.api('advise', { product: productSummary(p), sizeGuide: guide, profile: slim(profile), language });
          if (!reply.ok) throw new Error(reply.error);
          await env.set({ [key]: reply.data });
          return reply.data;
        })().finally(() => adviceInFlight.delete(key))
      );
    }
    return adviceInFlight.get(key);
  }
  function adviceCard(a, p, hint, hasPhoto = false) {
    const d = describe(p);
    const size = a.size?.recommended || d.size || '';
    const inStock = d.si < 0 || d.inStock.some((s) => sameSize(s, size));
    const lowColour = a.colour && Number(a.colour.score) < 3;
    const better = a.colour?.betterColour && d.colours.some((c) => c.toLowerCase() === String(a.colour.betterColour).toLowerCase()) ? a.colour.betterColour : '';
    const colour = a.colour
      ? `<div class="rating"><span class="name">Colour match</span><span class="dots">${dots(a.colour.score)}</span> ${esc(a.colour.score)}/5<div>${esc(a.colour.reason)}</div></div>`
      : `<div class="rating"><span class="name">Colour match</span><span class="label">Add your skin tone to rate the colour.</span> <button class="link" data-act="profile">Add it</button></div>`;
    return `<div class="label">For you</div>
      <div class="size">Size ${esc(size)} <span class="badge">${esc(a.size?.confidence || '')} confidence</span></div>
      ${!inStock ? `<div class="warn">${esc(size)} is sold out in this colour.</div>` : ''}
      <ul class="reasons">${(a.size?.reasons || []).map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
      ${hint?.hint ? `<div class="hint">${esc(hint.hint)}</div>` : ''}
      ${noTryOn(p.type, p.title, p.handle, p.tags) ? '' : `<div class="tryit"><img src="${esc(sized(d.image, 160))}" alt="">
        <div><b>See it on you</b><div class="label">${hasPhoto ? 'Your photo is ready. It takes about 8 seconds.' : 'One photo, about 8 seconds. It stays on this device.'}</div>
        <button class="btn glow" data-act="tryon" data-size="${esc(size)}" data-from="advice">&#10022; See it on me${size ? ` in ${esc(size)}` : ''}</button></div></div>`}
      ${colour}
      <div class="rating"><span class="name">Shape match</span><span class="dots">${dots(a.shape?.score)}</span> ${esc(a.shape?.score)}/5<div>${esc(a.shape?.reason)}</div></div>
      ${a.summary ? `<p class="sum">${esc(a.summary)}</p>` : ''}
      <div class="row">
        ${inStock && size ? `<button class="btn ghost" data-act="add-size" data-size="${esc(size)}" data-source="advice">Add ${esc(size)} to bag</button>` : ''}
        ${!inStock ? `<button class="btn ghost" data-act="similar" data-want="${esc(`in stock in size ${size}`)}">Similar in my size</button>` : ''}
        ${better ? `<button class="btn ghost" data-act="tryon-colour" data-colour="${esc(better)}">See ${esc(better)} on me</button>` : ''}
        ${lowColour && !better ? `<button class="btn ghost" data-act="similar" data-want="in a colour that suits my skin tone">Find a better colour</button>` : ''}
      </div>`;
  }
  async function runAdvise() {
    const p = await getProduct();
    if (!p) return say('agent', 'Open a product page and I will check it for you.');
    const profile = await needProfile(['measure'], runAdvise);
    if (!profile) return;
    const el = thinking('Checking the sizes, the cut and the fabric...');
    try {
      const [a, hint] = await Promise.all([getAdvice(p, profile), getHint(p.handle).catch(() => null)]);
      const d = describe(p);
      lastAdvice.set(p.handle, a.size?.recommended);
      env.track('advice_shown', {
        handle: p.handle,
        size: a.size?.recommended,
        confidence: a.size?.confidence,
        colour: a.colour?.score ?? null,
        shape: a.shape?.score,
        inStock: d.inStock.some((s) => sameSize(s, a.size?.recommended)),
        guide: !!sizeGuide(),
      });
      klaviyo('Fitloom Size Checked', { product: p.title, handle: p.handle, size: a.size?.recommended, url: location.href });
      el.classList.add('wide');
      el.innerHTML = adviceCard(a, p, hint, !!profile.photo);
      stream.scrollTop = stream.scrollHeight;
    } catch (e) {
      fail(el, e.message);
    }
  }

  // ---------- try-on ----------
  // Each finished try-on keeps what is needed to share it and to buy the whole look.
  const looks = {};
  const STAGES = ['Reading your photo...', 'Matching the fabric and the colour...', 'Weaving it to your shape...', 'Final touches...'];
  async function showTryOn(items, profile, caption, extra = {}) {
    const key = `tryon:${hash(profile.photo)}:${hash(items.map((i) => `${i.image}|${i.size || ''}`).join('~'))}`;
    const kind = extra.kind || (items.length > 1 ? 'outfit' : 'single');
    env.track('tryon_start', { kind, count: items.length, titles: items.map((i) => shortName(i.title)), handles: items.map((i) => i.handle).filter(Boolean), from: extra.from || undefined });
    const el = say('agent', `<div class="tryon"><div class="skeleton"></div><div class="progress">${STAGES[0]}</div><div class="label">Usually under 10 seconds.</div></div>`, true);
    let stage = 0;
    const timer = setInterval(() => {
      const line = el.querySelector('.progress');
      if (line && stage < STAGES.length - 1) line.textContent = STAGES[++stage];
    }, 2200);
    const started = Date.now();
    let image = await env.get(key);
    const cached = !!image;
    if (!image) {
      const reply = await env.api('tryon', { photo: profile.photo, items, note: extra.note });
      if (!reply.ok) {
        clearInterval(timer);
        env.track('tryon_fail', { kind, error: String(reply.error).slice(0, 120) });
        fail(el, reply.error);
        return null;
      }
      image = reply.data.image;
      try {
        await env.set({ [key]: image });
      } catch {}
    }
    clearInterval(timer);
    env.track('tryon_done', { kind, cached, ms: Date.now() - started });
    klaviyo('Fitloom Tried On', { products: items.map((i) => i.title), handles: items.map((i) => i.handle).filter(Boolean), url: location.href });
    const id = `img${Math.random().toString(36).slice(2)}`;
    looks[id] = { caption, handles: items.map((i) => i.handle).filter(Boolean), buy: extra.buy || [] };
    const showOffer = controls.offerCode && (kind === 'pair' || kind === 'outfit' || (extra.buy || []).length > 1);
    el.innerHTML = `<div class="tryon"><img id="${id}" src="${image}" alt="${esc(caption)}">
      <div class="label">${esc(caption)}. AI image, for guidance only.</div>
      ${extra.reason ? `<div class="why"><b>Why it works:</b> ${esc(extra.reason)}</div>` : ''}
      <div class="row">${extra.size ? `<button class="btn" data-act="add-size" data-size="${esc(extra.size)}" data-source="tryon">Add ${esc(extra.size)} to bag</button>` : ''}
        ${extra.actions || ''}<button class="btn ghost small" data-act="share" data-img="${id}">Share</button><button class="btn ghost small" data-act="save" data-img="${id}">Save image</button></div>
      ${(extra.buy || []).length ? await lookBlock(id, extra.buy) : ''}
      ${showOffer ? `<div class="offer"><b>${esc(controls.offerText || 'An offer for the whole look')}</b><div class="row" style="margin-top:6px"><span>Code <b>${esc(controls.offerCode)}</b></span><button class="btn small" data-act="offer">Apply to my bag</button></div></div>` : ''}
    </div>`;
    stream.scrollTop = stream.scrollHeight;
    if ((extra.buy || []).length) fillLookSizes(id).catch(() => {});
    return id;
  }
  // A piece with no size from the profile (for example waist sizes) gets Fitloom's own size advice.
  async function fillLookSizes(id) {
    const rec = looks[id];
    const profile = (await env.get('profile')) || {};
    if (!rec?.products || !hasSizes(profile)) return;
    for (const p of rec.products) {
      const select = [...stream.querySelectorAll('.lookset select')].find((x) => x.dataset.handle === p.handle && x.closest('.tryon')?.querySelector(`#${id}`));
      if (!select || select.value) continue;
      select.insertAdjacentHTML('afterend', '<span class="label pickn"> checking...</span>');
      try {
        const a = await getAdvice(p, profile);
        const size = a.size?.recommended;
        const option = [...select.options].find((o) => o.value && sameSize(o.value, size) && !o.disabled);
        if (option) select.value = option.value;
        lastAdvice.set(p.handle, size);
        select.nextElementSibling.textContent = option ? ' your size' : ` ${size || 'no size'} is sold out`;
      } catch {
        select.nextElementSibling.textContent = '';
      }
    }
  }
  async function runTryOn(opts = {}) {
    const p = await getProduct();
    if (!p) return say('agent', 'Open a product page first.');
    const blocked = noTryOn(p.type, p.title, p.handle, p.tags);
    if (blocked) return say('agent', esc(blocked));
    const profile = await needProfile(['photo'], () => runTryOn(opts));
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
    // The page preselects a size; the shopper's own size comes first.
    const size = opts.size || lastAdvice.get(p.handle) || (await guessSize(p)) || d.size;
    const id = await showTryOn([{ handle: p.handle, title: p.title, image, colour, size }], profile, `${shortName(p.title)}${colour ? ` in ${colour}` : ''}${size ? `, size ${size}` : ''}`, {
      size,
      note: opts.note,
      from: opts.from,
    });
    // Right after the photo: pieces that go with it, in the shopper's size.
    if (id) suggestAfterTryOn(p, size).catch(() => {});
  }

  // ---------- buy the whole look in one tap, each item in the shopper's size ----------
  const escRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // The shopper's sizes: from the profile, plus any size they just chose (for example the one they tried on).
  async function shopperSizes(extra = []) {
    const profile = (await env.get('profile')) || {};
    return [profile.size, String(profile.ukSize || '').replace(/^UK\s*/i, ''), profile.ukSize, ...extra].filter(Boolean);
  }
  const matchSize = (sizes, wants) => sizes.find((s) => wants.some((w) => sameSize(s, w) || new RegExp(`(^|\\W)${escRe(w)}(\\W|$)`, 'i').test(s))) || '';
  async function guessSize(p) {
    const d = describe(p);
    if (d.si < 0) return '';
    if (lastAdvice.has(p.handle)) return lastAdvice.get(p.handle);
    return matchSize(d.sizes, await shopperSizes());
  }
  // A catalogue piece against the shopper's sizes: "yes" with the size in stock, "no", or "unknown" when the
  // sizes do not map (for example waist sizes), which Fitloom's size advice then settles.
  function sizeCheck(c, wants) {
    if (!c.sizes?.length) return { fit: c.available ? 'yes' : 'no', size: '' };
    const size = matchSize(c.sizes, wants);
    if (!size) return { fit: 'unknown', size: '' };
    return c.sizesInStock.some((s) => sameSize(s, size)) ? { fit: 'yes', size } : { fit: 'no', size };
  }
  async function lookBlock(id, products) {
    const rows = [];
    for (const p of products) {
      const d = describe(p);
      const guess = await guessSize(p);
      const select =
        d.si < 0
          ? '<span class="label">One size</span>'
          : `<select data-handle="${esc(p.handle)}" aria-label="Size for ${esc(p.title)}"><option value="">Size</option>${d.sizes
              .map((s) => `<option value="${esc(s)}" ${sameSize(s, guess) ? 'selected' : ''} ${d.inStock.some((x) => sameSize(x, s)) ? '' : 'disabled'}>${esc(s)}${d.inStock.some((x) => sameSize(x, s)) ? '' : ' (sold out)'}</option>`)
              .join('')}</select>`;
      rows.push(`<div class="it"><span>${esc(shortName(p.title))} <span class="label">${esc(money(d.v.price / 100))}</span></span>${select}</div>`);
    }
    looks[id].products = products;
    return `<div class="lookset"><div class="label">Buy the look, each piece in your size</div>${rows.join('')}
      <div class="row"><button class="btn" data-act="look-add" data-img="${id}">Add the look to bag</button></div><div class="warn"></div></div>`;
  }
  async function addLook(button) {
    const id = button.dataset.img;
    const block = button.closest('.lookset');
    const warn = block.querySelector('.warn');
    const lookRec = looks[id];
    if (!lookRec?.products) return;
    const items = [];
    for (const p of lookRec.products) {
      const d = describe(p);
      const size = d.si < 0 ? '' : [...block.querySelectorAll('select')].find((x) => x.dataset.handle === p.handle)?.value;
      if (d.si >= 0 && !size) return (warn.textContent = `Pick a size for ${shortName(p.title)}.`);
      const v = variantFor(p, d, size);
      if (!v || !v.available) return (warn.textContent = `${shortName(p.title)} in ${size} is sold out.`);
      items.push({ id: v.id, quantity: 1, handle: p.handle, title: p.title, size, price: v.price / 100 });
    }
    warn.textContent = '';
    try {
      await addItems(items.map(({ id: vid, quantity }) => ({ id: vid, quantity })));
      engaged();
      await rememberBag(items.map((i) => ({ handle: i.handle, title: i.title, size: i.size })));
      env.track('look_add', { count: items.length, handles: items.map((i) => i.handle), value: items.reduce((a, i) => a + i.price, 0) });
      items.forEach((i) => env.track('add_to_cart', { handle: i.handle, size: i.size, source: 'look', price: i.price }));
      klaviyo('Fitloom Added Look', { products: items.map((i) => i.title), value: items.reduce((a, i) => a + i.price, 0) });
      button.disabled = true;
      say('agent', `Added the look to your bag: ${items.map((i) => `${esc(shortName(i.title))}${i.size ? ` (${esc(i.size)})` : ''}`).join(', ')}. <a href="/cart">View bag</a>`);
    } catch (e) {
      warn.textContent = e.message;
    }
  }

  // ---------- after the try-on: share, and the merchant's offer ----------
  async function shareLook(imgId) {
    const picture = root.getElementById(imgId);
    if (!picture) return;
    const rec = looks[imgId] || {};
    const urls = (rec.handles?.length ? rec.handles : [handle]).filter(Boolean).map((h) => `${location.origin}/products/${h}`);
    const title = `${rec.caption || 'My look'} at ${location.host.replace(/^www\./, '')}`;
    env.track('look_share', { count: urls.length });
    klaviyo('Fitloom Shared Look', { products: rec.handles || [], url: urls[0] });
    try {
      const blob = await (await fetch(picture.src)).blob();
      const file = new File([blob], 'my-look.png', { type: blob.type || 'image/png' });
      if (navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file], title, text: `${title}\n${urls.join('\n')}` });
      if (navigator.share) return await navigator.share({ title, text: title, url: urls[0] });
    } catch (e) {
      if (e?.name === 'AbortError') return;
    }
    // No share sheet on this device: save the image, copy the links, and offer an email to yourself.
    downloadImage(picture);
    try {
      await navigator.clipboard.writeText(urls.join('\n'));
    } catch {}
    say(
      'agent',
      `I saved the image and copied the link. <a href="mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(urls.join('\n'))}">Email the link to myself</a>`
    );
  }
  function downloadImage(picture) {
    const link = document.createElement('a');
    link.href = picture.src;
    link.download = 'my-look.png';
    link.click();
  }
  async function applyOffer() {
    const code = controls.offerCode;
    if (!code) return;
    // The Ajax cart applies the code and says whether it applies to this bag.
    let applies = null;
    let saved = 0;
    try {
      const res = await fetch('/cart/update.js', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ discount: code }) });
      const cart = await res.json();
      const found = (cart.discount_codes || []).find((d) => String(d.code).toLowerCase() === code.toLowerCase());
      if (found) {
        applies = !!found.applicable;
        saved = (cart.total_discount || 0) / 100;
      }
    } catch {}
    // Older themes and stores: the long-standing /discount/ link sets the code for checkout.
    if (applies === null) {
      try {
        await fetch(`/discount/${encodeURIComponent(code)}`, { redirect: 'manual', credentials: 'same-origin' });
      } catch {}
    }
    env.track('offer_apply', { code, applies });
    if (applies === false) return say('agent', `Code ${esc(code)} does not apply to this bag yet. Add the whole look, then try again.`);
    say('agent', applies ? `Code ${esc(code)} is on your bag${saved ? `: you save ${esc(money(saved))}` : ''}.` : `Code ${esc(code)} is saved for checkout.`);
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
    const reply = await env.api('match', { anchor, mode, want, candidates, profile: slim(profile), language });
    if (!reply.ok) return fail(el, reply.error);
    const byHandle = new Map(catalog.map((c) => [c.handle, c]));
    const picks = reply.data.picks.map((p) => ({ ...byHandle.get(p.handle), reason: p.reason })).filter((p) => p.handle);
    if (!picks.length) return fail(el, 'No good match this time. Name the item you want, for example "a skirt".');
    env.track('match_shown', { mode, handles: picks.map((p) => p.handle) });
    const title = mode === 'similar' ? 'Similar to this' : `Goes with ${esc(shortName(anchor.title))}${want && !anchor.excludeGroups ? `: ${esc(want)}` : ''}`;
    const button = (p) =>
      anchor.excludeGroups
        ? `<button class="btn small" data-act="outfit-plus" data-handle="${esc(p.handle)}" data-reason="${esc(p.reason)}">See it with my outfit</button>`
        : !handle || mode === 'similar'
          ? `<button class="btn small" data-act="tryon-handle" data-handle="${esc(p.handle)}">See it on me</button>`
          : `<button class="btn small" data-act="pair" data-handle="${esc(p.handle)}" data-reason="${esc(p.reason)}">See together on me</button>`;
    el.classList.add('wide');
    el.innerHTML = `<div class="label">${title}</div><div class="picks">${picks
      .map(
        (p) => `<div class="pick"><img src="${esc(sized(p.image, 200))}" alt="">
        <div><div class="ti">${esc(p.title)}</div><div class="label">${esc(money(p.price))}</div><div class="why">${esc(p.reason)}</div>
        <div class="row">${button(p)}<a class="btn ghost small" href="/products/${encodeURIComponent(p.handle)}" data-act="view" data-handle="${esc(p.handle)}">View</a></div></div></div>`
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
  // After "See it on me": up to 3 pieces that go with it, each in stock in the shopper's size.
  const suggested = new Set();
  async function suggestAfterTryOn(p, triedSize) {
    if (suggested.has(p.handle)) return;
    suggested.add(p.handle);
    const anchor = productSummary(p);
    env.track('match_request', { mode: 'goes', want: '', anchor: p.handle, from: 'after try-on' });
    const el = thinking('Finding pieces in your size that go with it...');
    let catalog;
    try {
      catalog = await getCatalog();
    } catch {
      suggested.delete(p.handle);
      return fail(el, "I could not read this store's catalogue.");
    }
    const profile = (await env.get('profile')) || {};
    const wants = await shopperSizes(triedSize ? [triedSize] : []);
    const checks = new Map(catalog.map((c) => [c.handle, sizeCheck(c, wants)]));
    const known = catalog.filter((c) => checks.get(c.handle).fit === 'yes');
    const unknown = catalog.filter((c) => checks.get(c.handle).fit === 'unknown');
    // Pieces known to be in the shopper's size come first; the others only when few are known.
    const candidates = candidatesFor(anchor, 'goes', '', known.length >= 6 ? known : [...known, ...unknown], profile.gender);
    if (!candidates.length) return fail(el, 'Nothing that goes with it is in stock in your size right now.');
    const reply = await env.api('match', { anchor, mode: 'goes', want: '', candidates, profile: slim(profile), language });
    if (!reply.ok) {
      suggested.delete(p.handle);
      return fail(el, reply.error);
    }
    const byHandle = new Map(catalog.map((c) => [c.handle, c]));
    const picks = (
      await Promise.all(
        reply.data.picks.map(async (pick) => {
          const c = byHandle.get(pick.handle);
          if (!c) return null;
          let { fit, size } = checks.get(c.handle);
          if (fit === 'unknown') {
            try {
              const full = await fetchProduct(c.handle);
              const a = await getAdvice(full, profile);
              size = a.size?.recommended || '';
              fit = size && describe(full).inStock.some((s) => sameSize(s, size)) ? 'yes' : 'no';
            } catch {
              fit = 'no';
            }
          }
          if (fit !== 'yes') return null;
          if (size) lastAdvice.set(c.handle, size);
          return { ...c, reason: pick.reason, size };
        })
      )
    ).filter(Boolean);
    if (!picks.length) return fail(el, 'Nothing that goes with it is in stock in your size right now.');
    env.track('match_shown', { mode: 'goes', from: 'after try-on', handles: picks.map((x) => x.handle), sizes: picks.map((x) => x.size) });
    el.classList.add('wide');
    el.innerHTML = `<div class="label">Goes with ${esc(shortName(p.title))}, in your size</div><div class="picks">${picks
      .map(
        (x) => `<div class="pick"><img src="${esc(sized(x.image, 200))}" alt="">
        <div><div class="ti">${esc(x.title)}</div><div class="label">${esc(money(x.price))} · ${x.size ? `Size ${esc(x.size)}, in stock` : 'One size, in stock'}</div><div class="why">${esc(x.reason)}</div>
        <div class="row"><button class="btn small" data-act="pair" data-handle="${esc(x.handle)}" data-size="${esc(x.size)}" data-reason="${esc(x.reason)}">See together on me</button><a class="btn ghost small" href="/products/${encodeURIComponent(x.handle)}" data-act="view" data-handle="${esc(x.handle)}">View</a></div></div></div>`
      )
      .join('')}</div>`;
    stream.scrollTop = stream.scrollHeight;
  }
  async function runPair(otherHandle, reason, otherSize = '') {
    const p = await getProduct();
    if (!p) return;
    const profile = await needProfile(['photo'], () => runPair(otherHandle, reason, otherSize));
    if (!profile) return;
    env.track('match_click', { handle: otherHandle, action: 'pair' });
    const other = await fetchProduct(otherHandle);
    const d = describe(p);
    // Both pieces in the shopper's size, as they would buy them.
    const size = lastAdvice.get(p.handle) || (await guessSize(p)) || d.size;
    const sizeOther = otherSize || (await guessSize(other));
    const items = [
      { handle: p.handle, title: p.title, image: d.image, colour: d.colour, size },
      { handle: otherHandle, title: other.title, image: abs(other.featured_image || other.images?.[0]), size: sizeOther },
    ];
    const named = (title, s) => `${shortName(title)}${s ? `, size ${s}` : ''}`;
    await showTryOn(items, profile, `${named(p.title, size)} with ${named(other.title, sizeOther)}`, {
      kind: 'pair',
      reason,
      buy: [p, other],
      actions: `<a class="btn ghost small" href="/products/${encodeURIComponent(otherHandle)}">View ${esc(shortName(other.title))}</a>`,
    });
  }
  async function runTryOnHandle(otherHandle) {
    const profile = await needProfile(['photo'], () => runTryOnHandle(otherHandle));
    if (!profile) return;
    env.track('match_click', { handle: otherHandle, action: 'tryon' });
    const other = await fetchProduct(otherHandle);
    const blocked = noTryOn(other.type, other.title, other.handle, other.tags);
    if (blocked) return say('agent', esc(blocked));
    await showTryOn([{ handle: otherHandle, title: other.title, image: abs(other.featured_image || other.images?.[0]) }], profile, shortName(other.title), {
      buy: [other],
      actions: `<a class="btn ghost small" href="/products/${encodeURIComponent(otherHandle)}">View it</a>`,
    });
  }
  // Cart: the piece that completes the outfit, shown with the outfit, then added in the shopper's size.
  async function runOutfitPlus(otherHandle, reason) {
    const profile = await needProfile(['photo'], () => runOutfitPlus(otherHandle, reason));
    if (!profile || !lastOutfit.length) return;
    env.track('match_click', { handle: otherHandle, action: 'outfit' });
    const other = await fetchProduct(otherHandle);
    const items = [
      ...lastOutfit.slice(0, 3).map((it) => ({ handle: it.handle, title: it.product_title, image: abs(it.image), size: it.variant_title })),
      { handle: otherHandle, title: other.title, image: abs(other.featured_image || other.images?.[0]) },
    ];
    await showTryOn(items, profile, `Your outfit with ${shortName(other.title)}`, { kind: 'outfit', reason, buy: [other] });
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
      await rememberBag([{ handle: p.handle, title: p.title, size }]);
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
        const blocked = NOT_WEARABLE.test(text) || !!noTryOn(it.product_type, it.product_title, it.handle, []);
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
    const profile = await needProfile(['photo'], () => runOutfit(button));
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

  // ---------- support: where is my order, and a hand-off to the store's team ----------
  function orderCard() {
    const el = say(
      'agent',
      `<form class="pf ordf"><div><b>Check your order</b></div>
        <div class="grid"><label class="f">Order number<input name="order" type="text" placeholder="#1001" autocomplete="off"></label>
        <label class="f">Email on the order<input name="email" type="email" autocomplete="email"></label></div>
        <div class="row"><button class="btn" type="submit">Check</button></div>
        <div class="label note">I use these only to find your order. Nothing is saved.</div></form>`,
      true
    );
    const form = el.querySelector('form');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const note = form.querySelector('.note');
      note.textContent = 'Checking...';
      const reply = await env.api('order', { order: form.order.value, email: form.email.value });
      env.track('order_lookup', { found: reply.ok });
      if (!reply.ok) {
        note.innerHTML = `<span class="err">${esc(reply.error)}</span> <button class="link" data-act="handoff">Talk to the team</button>`;
        return;
      }
      const o = reply.data;
      const tracking = o.fulfillments
        .flatMap((f) => f.tracking)
        .map((t) => (t.url ? `<a href="${esc(t.url)}" target="_blank" rel="noopener">Track with ${esc(t.company || 'the carrier')}</a>` : `${esc(t.company || '')} ${esc(t.number || '')}`))
        .join(' · ');
      el.innerHTML = `<div class="label">Order ${esc(o.name)}, placed ${esc(o.placed)}</div><div style="margin-top:4px"><b>${esc(o.summary)}</b></div>
        ${tracking ? `<div class="track" style="margin-top:6px">${tracking}</div>` : ''}
        <ul class="reasons">${o.items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>
        <div class="row"><button class="btn ghost small" data-act="handoff">Talk to the team</button></div>`;
    });
  }
  // Opens the store's own support chat when one is on the page, otherwise its contact page.
  function openStoreChat() {
    try {
      if (window.GorgiasChat?.open) return window.GorgiasChat.open(), 'Gorgias';
      if (typeof window.Intercom === 'function') return window.Intercom('show'), 'Intercom';
      if (typeof window.zE === 'function') return window.zE('messenger', 'open'), 'Zendesk';
      if (window.tidioChatApi?.open) return window.tidioChatApi.open(), 'Tidio';
      if (window.$crisp?.push) return window.$crisp.push(['do', 'chat:open']), 'Crisp';
      const inbox = document.querySelector('inbox-online-store-chat')?.shadowRoot?.querySelector('button');
      if (inbox) return inbox.click(), 'Shopify Inbox';
    } catch {}
    return '';
  }
  function handOff() {
    const via = openStoreChat();
    env.track('handoff', { via: via || 'contact page' });
    if (via) {
      $('.panel').hidden = true;
      return;
    }
    location.href = controls.contactUrl || '/pages/contact';
  }

  // ---------- chat ----------
  const history = [];
  async function sendChat(message) {
    say('user', esc(message));
    history.push({ role: 'user', text: message });
    env.track('question', { text: message.slice(0, 300), kind: pageKind, handle });
    const el = thinking('Thinking...');
    const page = { kind: pageKind, store: location.host, language };
    try {
      if (handle) page.product = productSummary(await getProduct());
      else if (onCart) page.cart = (await getCart()).items.map((i) => i.product_title);
    } catch {}
    const policies = await storePolicies().catch(() => ({}));
    const reply = await env.api('chat', { messages: history, page, profile: slim(await env.get('profile')), policies });
    if (!reply.ok) return fail(el, reply.error);
    el.textContent = reply.data.reply;
    history.push({ role: 'agent', text: reply.data.reply });
    const action = reply.data.action;
    const handedOff = action?.type === 'contact' || /pass (it|this|that|your question)? ?(on )?to the store|store's team|our team will/i.test(reply.data.reply);
    env.track('answer', { action: action?.type || null, handedOff, text: String(reply.data.reply).slice(0, 400) });
    if (handedOff) {
      const row = document.createElement('div');
      row.className = 'row';
      row.innerHTML = '<button class="btn ghost small" data-act="handoff">Talk to the team</button>';
      el.appendChild(row);
    }
    if (!action?.type) return;
    if (action.type === 'advise') runAdvise();
    else if (action.type === 'tryon') runTryOn({ size: action.size });
    else if (action.type === 'goes_with') runMatch('goes', action.want || '');
    else if (action.type === 'similar') runMatch('similar', action.want || '');
    else if (action.type === 'add_to_cart') addSize(action.size || '', 'chat');
    else if (action.type === 'build_outfit') runBuild();
    else if (action.type === 'exchange') runExchange(action.size);
    else if (action.type === 'order_status') orderCard();
  }

  // ---------- clicks ----------
  root.addEventListener('click', async (event) => {
    const target = event.target.closest('[data-act]');
    if (!target) return;
    const { act, handle: otherHandle, verdict } = target.dataset;
    if (act === 'toggle') return togglePanel();
    if (act === 'view') return env.track('match_click', { handle: otherHandle, action: 'view' });
    if (act === 'nudge-close') return ($('.nudge').hidden = true);
    if (act === 'fit-fb') return answerFit(verdict);
    if (act === 'handoff') return handOff();
    await openPanel({ quiet: true });
    // Every action reports its own failure in the chat, so nothing fails silently.
    Promise.resolve(runAct(target)).catch((e) => say('agent', `<span class="err">${esc(e?.message || 'Something went wrong. Try again.')}</span>`));
  });
  async function runAct(target) {
    const { act, size, colour, handle: otherHandle, want, img, i, note, source, reason, from } = target.dataset;
    if (act === 'profile') return profileForm();
    if (act === 'photo') return photoCard();
    if (act === 'quick-size') return saveQuickSize({ size });
    if (act === 'nudge-size') {
      const profile = await env.get('profile');
      return hasSizes(profile) ? runAdvise() : quickSizeCard();
    }
    if (act === 'profile-delete') {
      await env.clear();
      env.track('profile_deleted', {});
      say('agent', 'Deleted your photo, sizes, skin tone and saved images from this device.');
      return renderBadge();
    }
    if (act === 'advise') return runAdvise();
    if (act === 'tryon') return runTryOn({ size, note, from });
    if (act === 'tryon-colour') return runTryOn({ colour });
    if (act === 'goes') return askWhatGoes();
    if (act === 'goes-want') return runMatch('goes', want || '');
    if (act === 'similar') return runMatch('similar', want || '');
    if (act === 'pair') return runPair(otherHandle, reason, size);
    if (act === 'tryon-handle') return runTryOnHandle(otherHandle);
    if (act === 'outfit-plus') return runOutfitPlus(otherHandle, reason);
    if (act === 'add-size') return addSize(size, source);
    if (act === 'look-add') return addLook(target);
    if (act === 'build') return runBuild();
    if (act === 'build-go') return runOutfit(target);
    if (act === 'swap') return runMatch('similar', '', cartAnchor(lastOutfit[Number(i)]));
    if (act === 'missing') {
      const groups = lastOutfit.map((it) => groupOfItem(it.product_type, it.product_title));
      return runMatch('goes', 'one piece that completes this outfit', {
        handle: '',
        title: lastOutfit.map((it) => it.product_title).join(' + '),
        type: 'outfit',
        image: abs(lastOutfit[0]?.image),
        excludeGroups: groups,
      });
    }
    if (act === 'nofit') return runExchange();
    if (act === 'order') return orderCard();
    if (act === 'book') {
      env.track('exchange_book', { size });
      return say('agent', `Swap booked for size ${esc(size)} (demo). The new size ships today and the return label is in your email. In the live product, the store's returns app books this.`);
    }
    if (act === 'share') return shareLook(img);
    if (act === 'offer') return applyOffer();
    if (act === 'save') {
      const picture = root.getElementById(img);
      if (picture) downloadImage(picture);
    }
  }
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
  if (source && handle) showNudge(`Came from ${esc(source)}? I can check your size and show this on you.`, 10000);

  // ---------- the fit line on the product page: one tap for a size, and a fit hint for everyone ----------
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
      badgeHost.shadowRoot.addEventListener('click', async (e) => {
        const pick = e.target.closest('[data-size]');
        if (pick) return saveQuickSize({ size: pick.dataset.size }, { fromBadge: true });
        if (e.target.closest('[data-tryon]')) {
          await openPanel({ quiet: true });
          return runTryOn({ size: lastAdvice.get(handle), from: 'fit line' });
        }
        await openPanel({ quiet: true });
        const profile = await env.get('profile');
        if (hasSizes(profile)) runAdvise();
        else quickSizeCard();
      });
    }
    const shadow = badgeHost.shadowRoot;
    const style = `<style>.b{padding:11px 12px;border:1px solid #e3e3e3;border-radius:10px;font:13px/1.4 ${look.font};color:#1a1a1a;cursor:pointer;background:#fff}
      .top{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center}.b b{font-weight:700}.d{color:${look.accent};letter-spacing:1px}.m{color:#777}
      .w{margin-left:auto;text-decoration:underline;color:#555}.h{margin-top:7px;color:#444;font-size:12.5px}
      .pills{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;align-items:center}
      .pills button{min-width:42px;padding:7px 10px;border:1px solid #ccc;border-radius:999px;background:#fff;color:#1a1a1a;font:600 12.5px ${look.font};cursor:pointer}
      .pills button:hover{border-color:${look.accent}}
      .try{position:relative;overflow:hidden;padding:7px 13px;border:0;border-radius:999px;background:${look.accent};color:#fff;font:600 12.5px ${look.font};cursor:pointer}
      .try::after{content:"";position:absolute;inset:0;background:linear-gradient(100deg,transparent 20%,rgba(255,255,255,.45) 50%,transparent 80%);transform:translateX(-100%);animation:sheen 2.8s ease-in-out infinite}
      @keyframes sheen{60%,100%{transform:translateX(100%)}} @media (prefers-reduced-motion: reduce){.try::after{animation:none}}</style>`;
    let p;
    try {
      p = await getProduct();
    } catch {
      return;
    }
    if (NOT_WEARABLE.test(`${p.type} ${p.title}`)) return badgeHost.remove();
    const hint = await getHint(p.handle).catch(() => null);
    const hintLine = hint?.hint ? `<div class="h">${esc(hint.hint)}</div>` : '';
    if (hint?.hint && once(`fitAgentHintSeen:${env.sessionId}:${p.handle}`)) env.track('hint_shown', { handle: p.handle, basis: hint.basis, sizing: hint.sizing });
    const profile = await env.get('profile');
    if (!hasSizes(profile)) {
      shadow.innerHTML = `${style}<div class="b"><div class="top">&#10022; <span><b>Your size in one tap.</b> What do you usually wear?</span></div>
        <div class="pills">${QUICK_SIZES.map((s) => `<button type="button" data-size="${s}">${s}</button>`).join('')}<span class="w">Other sizes</span></div>${hintLine}</div>`;
      return;
    }
    shadow.innerHTML = `${style}<div class="b"><div class="top">&#10022; <span>Checking your size...</span></div>${hintLine}</div>`;
    try {
      const a = await getAdvice(p, profile);
      lastAdvice.set(p.handle, a.size?.recommended);
      if (once(`fitAgentBadge:${env.sessionId}:${p.handle}`)) {
        env.track('badge_shown', { handle: p.handle, size: a.size?.recommended, colour: a.colour?.score ?? null, shape: a.shape?.score, guide: !!sizeGuide() });
      }
      const colourPart = a.colour
        ? `<span>Colour <span class="d">${dots(a.colour.score)}</span> ${esc(a.colour.score)}/5</span>`
        : '';
      shadow.innerHTML = `${style}<div class="b"><div class="top">&#10022; <span>For you: <b>Size ${esc(a.size?.recommended)}</b> <span class="m">${esc(a.size?.confidence || '')} confidence</span></span>
        <span>Shape <span class="d">${dots(a.shape?.score)}</span> ${esc(a.shape?.score)}/5</span>${colourPart}<span class="w">Why?</span>${noTryOn(p.type, p.title, p.handle, p.tags) ? '' : '<button type="button" class="try" data-tryon="1">&#10022; See it on me</button>'}</div>${hintLine}</div>`;
    } catch {
      shadow.innerHTML = `${style}<div class="b"><div class="top">&#10022; <span>See this on you, with your size.</span><span class="w">Open</span></div>${hintLine}</div>`;
    }
  }
  renderBadge();
  if (handle) {
    let lastVariant = null;
    let lastSize = null;
    let sizeSwitches = 0;
    setInterval(async () => {
      if (!productCache) return;
      const v = selectedVariant(productCache);
      if (lastVariant && v.id !== lastVariant) {
        renderBadge();
        // Switching sizes again and again is doubt: offer the one-tap size.
        const size = describe(productCache, v).size;
        if (size && lastSize && size !== lastSize && ++sizeSwitches === 2) sizeHelp('size switching');
        lastSize = size;
      } else if (!lastSize) lastSize = describe(productCache, v).size;
      lastVariant = v.id;
    }, 1200);
    env.onProfileChange(renderBadge);
    // Opening the size guide is doubt too.
    document.addEventListener(
      'click',
      (e) => {
        const t = e.target.closest && e.target.closest('a, button, summary, [role="button"]');
        if (t && !host.contains(t) && /size (guide|chart)|sizing|fit guide|size & fit|size and fit/i.test(t.textContent || '')) setTimeout(() => sizeHelp('size guide'), 700);
      },
      true
    );
    // From a collection page's "Try on" button.
    if (location.hash === '#fitloom-tryon') {
      // window.history: the chat keeps its own list called history.
      window.history.replaceState(null, '', location.pathname + location.search);
      openPanel({ quiet: true }).then(() => runTryOn());
    }
  }
  function sizeHelp(reason) {
    if (!$('.panel').hidden || !once(`fitAgentSizeHelp:${handle}`)) return;
    env.track('nudge_shown', { reason, handle });
    showNudge('Not sure about the size? Tell me what you usually wear, and I will pick one for you.<div class="row"><button class="btn small" data-act="nudge-size">Find my size</button></div>');
  }

  // ---------- "How did it fit?": the learning loop, after an item Fitloom added has left the bag ----------
  let fitAsk = null;
  async function askFitFeedback() {
    const demo = new URLSearchParams(location.search).get('fitloom_demo') === 'fit-feedback';
    if (demo && handle) {
      const p = await getProduct();
      fitAsk = { handle: p.handle, title: p.title, size: lastAdvice.get(p.handle) || describe(p).size || '' };
    } else {
      const list = (await env.get('bag')) || [];
      const due = list.find((x) => !x.asked && Date.now() - x.at > 3 * DAY);
      if (!due) return;
      // Checkout empties the bag. An item still in the bag was not bought yet.
      const cart = await getCart().catch(() => null);
      if (!cart || cart.items.some((it) => it.handle === due.handle)) return;
      fitAsk = due;
    }
    showNudge(
      `How did the <b>${esc(shortName(fitAsk.title))}</b>${fitAsk.size ? ` in size ${esc(fitAsk.size)}` : ''} fit?
      <div class="row"><button class="chip" data-act="fit-fb" data-verdict="small">Too small</button><button class="chip" data-act="fit-fb" data-verdict="right">Just right</button><button class="chip" data-act="fit-fb" data-verdict="large">Too big</button><button class="chip" data-act="fit-fb" data-verdict="none">I didn't buy it</button></div>`,
      0
    );
  }
  async function answerFit(verdict) {
    if (!fitAsk) return;
    if (verdict !== 'none') env.track('fit_feedback', { handle: fitAsk.handle, size: fitAsk.size, verdict });
    const list = (await env.get('bag')) || [];
    await env.set({ bag: list.map((x) => (x.handle === fitAsk.handle ? { ...x, asked: true } : x)) });
    showNudge(verdict === 'none' ? 'Thanks. I will not ask again.' : 'Thank you. Your answer helps the next shopper pick the right size.', 4000);
    fitAsk = null;
  }
  setTimeout(() => askFitFeedback().catch(() => {}), 2500);

  // ---------- more places: "Build the outfit" by every checkout button, "Try on" on collection pages ----------
  const CART_AREAS = 'cart-drawer, cart-drawer-component, cart-items, cart-items-component, .cart-drawer, #CartDrawer, .cart-items, form[action*="/cart"]';
  // A store drawer or dialog (cart, menu, search) is open: the floating button steps aside so it never covers checkout.
  const OPEN_LAYERS = 'dialog[open], [aria-modal="true"], cart-drawer[open], cart-drawer-component[open], .drawer.active, .drawer--open, .is-open[class*="drawer"]';
  // Themes keep closed dialogs in the page (hidden, or at opacity 0), so only a layer a shopper can see counts.
  const seen = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 40 || r.height < 40 || r.bottom <= 0 || r.right <= 0 || r.top >= innerHeight || r.left >= innerWidth) return false;
    if (el.checkVisibility) return el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
    const cs = getComputedStyle(el);
    return cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.05;
  };
  setInterval(() => {
    const layerOpen = [...document.querySelectorAll(OPEN_LAYERS)].some((el) => !host.contains(el) && seen(el));
    $('.launch').style.display = layerOpen && $('.panel').hidden ? 'none' : '';
  }, 600);
  function addBuildButtons() {
    document.querySelectorAll('button[name="checkout"], input[name="checkout"]').forEach((checkout) => {
      const parent = checkout.parentElement;
      if (!parent || parent.querySelector('[data-fitloom-build]')) return;
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.fitloomBuild = '1';
      button.textContent = 'Build the outfit';
      button.style.cssText = `display:block;width:100%;margin:0 0 10px;padding:14px;border-radius:6px;border:1px solid ${look.accent};
        background:#fff;color:${look.accent};font:600 15px ${look.font};cursor:pointer;`;
      button.addEventListener('click', async (event) => {
        event.preventDefault();
        event.stopPropagation();
        await openPanel({ quiet: true });
        runBuild();
      });
      parent.insertBefore(button, checkout);
    });
  }
  function addCardButtons() {
    if (pageKind !== 'other' || controls.collectionButtons === false) return;
    document.querySelectorAll('a[href*="/products/"]').forEach((a) => {
      if (a.dataset.fitloom || host.contains(a)) return;
      const img = a.querySelector('img');
      const h = ((a.getAttribute('href') || '').match(/\/products\/([^/?#]+)/) || [])[1];
      if (!img || !h || hiddenHandles.has(h)) return;
      // Only product cards: never cart lines, menus or small thumbnails.
      if (a.closest(CART_AREAS + ', header, nav, [role="dialog"]')) return void (a.dataset.fitloom = 'skip');
      const width = img.getBoundingClientRect().width;
      if (!width) return; // not laid out yet: look again on the next change
      if (width < 130) return void (a.dataset.fitloom = 'skip');
      a.dataset.fitloom = '1';
      let box = img.parentElement;
      while (box && box !== a && (box.tagName === 'PICTURE' || getComputedStyle(box).display === 'inline')) box = box.parentElement;
      if (!box) return;
      if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
      const chip = document.createElement('span');
      chip.setAttribute('role', 'button');
      chip.tabIndex = 0;
      chip.textContent = '✦ Try on';
      chip.style.cssText = `position:absolute;left:8px;bottom:8px;z-index:2;padding:6px 10px;border-radius:999px;background:rgba(255,255,255,.94);
        color:#1a1a1a;font:600 12px/1 ${look.font};box-shadow:0 2px 8px rgba(0,0,0,.16);cursor:pointer;`;
      const go = (event) => {
        event.preventDefault();
        event.stopPropagation();
        env.track('match_click', { handle: h, action: 'collection try-on' });
        location.href = `/products/${h}#fitloom-tryon`;
      };
      chip.addEventListener('click', go);
      chip.addEventListener('keydown', (event) => (event.key === 'Enter' || event.key === ' ') && go(event));
      box.appendChild(chip);
    });
  }
  addBuildButtons();
  addCardButtons();
  let placeTimer = null;
  new MutationObserver(() => {
    clearTimeout(placeTimer);
    placeTimer = setTimeout(() => {
      addBuildButtons();
      addCardButtons();
    }, 400);
  }).observe(document.body, { childList: true, subtree: true });
})();
