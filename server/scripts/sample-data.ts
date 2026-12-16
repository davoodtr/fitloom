// Writes 30,000 made-up visits over 30 days (shop "sample") so the Insights page shows how it reads
// at scale. The products, prices and sizes are the demo store's own. The rates are modest on purpose:
// a sample must not suggest results nobody has measured, so the comparison stays inside chance.
// The seller pages label these clearly as sample data. Real visits are never mixed in.
// Usage: node server/scripts/sample-data.ts
import { addEvent, db } from '../db.ts';
import { sizeLabel } from '../insights.ts';

let seed = Number(process.env.SEED || 2);
const rand = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = <T>(list: T[]) => list[Math.floor(rand() * list.length)];
// A second random stream for the events added on Dec 16 (fit hints, one-tap sizes, looks, fit answers,
// the button text test). The first stream stays untouched, so every earlier sample number stays the same.
let seed2 = Number(process.env.SEED2 || 7);
const rand2 = () => {
  seed2 = (seed2 + 0x6d2b79f5) | 0;
  let t = Math.imul(seed2 ^ (seed2 >>> 15), 1 | seed2);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const chance2 = (p: number) => rand2() < p;
const weighted2 = <T>(pairs: [T, number][]) => {
  let r = rand2() * pairs.reduce((a, [, w]) => a + w, 0);
  for (const [value, w] of pairs) if ((r -= w) <= 0) return value;
  return pairs[pairs.length - 1][0];
};
const chance = (p: number) => rand() < p;
const weighted = <T>(pairs: [T, number][]) => {
  let r = rand() * pairs.reduce((a, [, w]) => a + w, 0);
  for (const [value, w] of pairs) if ((r -= w) <= 0) return value;
  return pairs[pairs.length - 1][0];
};

type Section = 'women' | 'men';
// Products from the demo store: handle, section, price, sizes as the store writes them.
const PRODUCTS: [string, Section, number, string[]][] = [
  ['original-denim-dungarees-in-mid-wash-blue-new', 'women', 44, ['UK 4', 'UK 6', 'UK 8', 'UK 10', 'UK 12', 'UK 14', 'UK 16', 'UK 18', 'UK 20', 'UK 22', 'UK 24', 'UK 26', 'UK 28', 'UK 30', 'UK 32']],
  ['alexa-organic-twill-trousers-purple-delano', 'women', 23, ['XXS (UK 4)', 'XS (UK 6)', 'S (UK 8-10)', 'M (UK 12-14)', 'L (UK 16-18)', 'XL (UK 20-22)', '2XL (UK 24-26)', '3XL (UK 28-30)', '4XL (UK 32)']],
  ['addison-organic-denim-tapered-jeans-in-indigo-denim', 'women', 31, ['W22 (UK 4)', 'W24 (UK 6)', 'W26 (UK 8)', 'W28 (UK 10)', 'W30 (UK 12)', 'W32 (UK 14)', 'W34 (UK 16)', 'W36 (UK 18)', 'W40 (UK 20)', 'W42 (UK 22)', 'W44 (UK 24)', 'W46 (UK 26)']],
  ['amarante-organic-denim-collarless-jacket-in-pink-wash', 'women', 50, ['XS (UK 6)', 'S (UK 8-10)', 'M (UK 12-14)', 'L (UK 16-18)', 'XL (UK 20-22)', '2XL (UK 24-26)', '3XL (UK 28-30)']],
  ['azra-organic-cotton-short-sleeve-raglan-tee-in-red-and-pink', 'women', 17, ['XS (UK 6)', 'S (UK 8-10)', 'M (UK 12-14)', 'L (UK 16-18)', 'XL (UK 20-22)', '2XL (UK 24-26)', '3XL (UK 28-30)', '4XL (UK 32)']],
  ['reggie-organic-cotton-hoodie-in-burgundy-with-cross-stitch-flowers', 'women', 69, ['XXS (UK 4)', 'XS (UK 6)', 'S (UK 8-10)', 'M (UK 12-14)', 'L (UK 16-18)', 'XL (UK 20-22)', '2XL (UK 24-26)', '3XL (UK 28-30)', '4XL (UK 32)']],
  ['edith-organic-hw-brushed-cotton-v-neck-mini-dress-in-romantic-check', 'women', 69, ['UK 4', 'UK 6', 'UK 8', 'UK 10', 'UK 12', 'UK 14', 'UK 16', 'UK 18', 'UK 20', 'UK 22', 'UK 24', 'UK 26', 'UK 28', 'UK 30', 'UK 32']],
  ['benny-organic-cotton-oversized-tee-in-blue-celestial-sun', 'women', 9, ['XS (UK 6)', 'S (UK 8-10)', 'M (UK 12-14)', 'L (UK 16-18)', 'XL (UK 20-22)', '2XL (UK 24-26)', '3XL (UK 28-30)']],
  ['charlie-organic-cotton-shorts-in-birds-flowers-square-tile', 'women', 11, ['XS (UK 6)', 'S (UK 8-10)', 'M (UK 12-14)', 'L (UK 16-18)', 'XL (UK 20-22)', '2XL (UK 24-26)', '3XL (UK 28-30)', '4XL (UK 32)']],
  ['hadley-half-zip-fleece-dark-green-with-blue-trim', 'women', 79, ['XXS (UK 4)', 'XS (UK 6)', 'S (UK 8-10)', 'M (UK 12-14)', 'L (UK 16-18)', 'XL (UK 20-22)', '2XL (UK 24-26)', '3XL (UK 28-30)', '4XL (UK 32)']],
  ['denim-jacket', 'men', 165, ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL']],
  ['daikanyama-gabardine-coat', 'men', 345, ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL']],
  ['field-corduroy-pant', 'men', 125, ['28', '29', '30', '31', '32', '33', '34', '36']],
  ['denim-pant', 'men', 135, ['28', '29', '30', '31', '32', '33', '34', '36']],
  ['bowery-miller-standard-crew', 'men', 85, ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL']],
  ['cafe-standard-ls-tee', 'men', 48, ['XS', 'S', 'M', 'L', 'XL', 'XXL']],
  ['ditch-international-hoodie', 'men', 85, ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL']],
  ['greg-slash-sweater', 'men', 150, ['XS', 'S', 'M', 'L', 'XL', 'XXL']],
];
// Made-up stock gaps and pages without a size guide, so those tables have something to show.
const SOLD_OUT: Record<string, string[]> = {
  'alexa-organic-twill-trousers-purple-delano': ['M (UK 12-14)'],
  'amarante-organic-denim-collarless-jacket-in-pink-wash': ['XL (UK 20-22)', '2XL (UK 24-26)'],
  'reggie-organic-cotton-hoodie-in-burgundy-with-cross-stitch-flowers': ['S (UK 8-10)'],
  'denim-jacket': ['L'],
  'field-corduroy-pant': ['32'],
};
const NO_SIZE_GUIDE = new Set(['original-denim-dungarees-in-mid-wash-blue-new', 'edith-organic-hw-brushed-cotton-v-neck-mini-dress-in-romantic-check', 'daikanyama-gabardine-coat']);
// A shopper's size band, roughly a UK high-street spread.
const BANDS: Record<Section, [string, number][]> = {
  women: [['XXS', 2], ['XS', 7], ['S', 22], ['M', 31], ['L', 21], ['XL', 10], ['XXL', 5], ['3XL', 2]],
  men: [['XS', 3], ['S', 13], ['M', 33], ['L', 30], ['XL', 15], ['XXL', 6]],
};
const WAIST: Record<string, string[]> = { XS: ['28'], S: ['28', '29', '30'], M: ['30', '31', '32'], L: ['32', '33', '34'], XL: ['34', '36'], XXL: ['36'] };
const QUESTIONS: [string, boolean, string | null, string][] = [
  ['Does this run small?', false, 'advise', 'Let me check your size for this one.'],
  ['What size should I get if I am a UK 12?', false, 'advise', 'I will check the size chart against a UK 12.'],
  ['Will it shrink in the wash?', false, null, 'It is pre-washed organic cotton, so a cool wash keeps the size.'],
  ['What goes with these trousers?', false, 'goes_with', 'Here are a few tops that go with them.'],
  ['Is the fabric see-through?', false, null, 'It is a mid-weight cotton, so it is not see-through.'],
  ['Can I return it if it does not fit?', false, null, 'Yes. The store policy gives you 30 days to return unworn items.'],
  ['Is this good for a wedding?', false, null, 'It suits a relaxed daytime wedding. Pair it with smarter shoes.'],
  ['Do you have it in a petite fit?', false, null, 'There is no petite fit, but the shorter sizes run from UK 4.'],
  ['Does it come in other colours?', false, 'similar', 'Here are similar pieces in other colours.'],
  ['Show it on me', false, 'tryon', 'Putting it on you now.'],
  ['How long is delivery to Manchester?', true, null, 'I will pass that to the store team.'],
  ['When will my size be back in stock?', true, null, 'I will pass that to the store team.'],
  ['Can I pay with Klarna?', true, null, 'I will pass that to the store team.'],
  ['Can I change the address on my order?', true, null, 'I will pass that to the store team.'],
  ['Where is my order?', false, 'order_status', 'I can check it with your order number and email.'],
];
// Made-up fit answers from buyers: some products run small or large, so the learning-loop table has a story.
const RUNS: Record<string, [number, number, number]> = {
  'alexa-organic-twill-trousers-purple-delano': [5, 4, 1],
  'addison-organic-denim-tapered-jeans-in-indigo-denim': [4, 5, 1],
  'benny-organic-cotton-oversized-tee-in-blue-celestial-sun': [1, 4, 5],
  'denim-jacket': [1, 5, 4],
};
const AI_SOURCES: [string, number][] = [['', 93.3], ['ChatGPT', 3.6], ['Perplexity', 1.4], ['Gemini', 1.1], ['Copilot', 0.6]];
// Per-call model costs and times: the real call log's token sizes at Google's Dec 15 prices for
// gemini-3.1-flash-lite (text) and gemini-3.1-flash-image (try-on).
const CALL: Record<string, [number, number]> = {
  'size, colour and shape': [0.00087, 2000],
  'try-on': [0.0682, 9300],
  'outfit try-on': [0.0683, 14000],
  'goes with this': [0.00101, 1100],
  'similar to this': [0.00101, 1100],
  chat: [0.0003, 1300],
};

function sizeFor(product: (typeof PRODUCTS)[number], band: string) {
  const [, section, , sizes] = product;
  if (section === 'men' && /^\d/.test(sizes[0])) return pick(WAIST[band] || ['32']);
  const fits = sizes.filter((s) => sizeLabel(s, section) === band);
  return fits.length ? pick(fits) : pick(sizes);
}

type Shopper = { id: string; section: Section; band: string; group: 'agent' | 'holdout'; profile: boolean };
const shoppers: Shopper[] = [];
const VISITS = 30_000;
const DAYS = 30;
const DAY = 86_400_000;
const start = Date.now() - DAYS * DAY;
const DAY_WEIGHTS: [number, number][] = Array.from({ length: DAYS }, (_, d) => {
  const weekday = new Date(start + d * DAY).getUTCDay();
  return [d, (1 + (0.25 * d) / DAYS) * (weekday === 0 || weekday === 6 ? 1.2 : 1)];
});

db.prepare("delete from events where shop = 'sample'").run();
db.exec('begin');
for (let i = 0; i < VISITS; i++) {
  // Steady traffic that grows a little over the month, busier at weekends; about one visit in four
  // is from a returning shopper.
  const dayIndex = weighted(DAY_WEIGHTS);
  let ts = start + dayIndex * DAY + Math.floor(rand() * DAY * 0.9);
  let shopper: Shopper;
  if (shoppers.length > 50 && chance(0.26)) shopper = pick(shoppers);
  else {
    const section: Section = chance(0.72) ? 'women' : 'men';
    shopper = { id: `sv-${shoppers.length}`, section, band: weighted(BANDS[section]), group: chance(0.1) ? 'holdout' : 'agent', profile: false };
    shoppers.push(shopper);
  }
  const session = `sample-${i}`;
  const own = PRODUCTS.filter((p) => p[1] === shopper.section);
  const product = chance(0.9) ? pick(own) : pick(PRODUCTS);
  const [handle, section, price] = product;
  const e = (event: string, props: Record<string, unknown> = {}) => {
    ts += 4_000 + Math.floor(rand() * 40_000);
    addEvent({ ts, shop: 'sample', session, visitor: shopper.id, group: shopper.group, source: 'storefront', event, page: `/products/${handle}`, props });
  };
  // New events take a time just after the current one and leave the first stream's clock alone.
  const e2 = (event: string, props: Record<string, unknown> = {}) =>
    addEvent({ ts: ts + 1_000 + Math.floor(rand2() * 3_000), shop: 'sample', session, visitor: shopper.id, group: shopper.group, source: 'storefront', event, page: `/products/${handle}`, props });
  // The button text test: each browser keeps one of two texts. The sample gives both the same pull.
  const variant = Number(shopper.id.slice(3)) % 2 ? 'b' : 'a';
  const label = variant === 'a' ? 'See it on me' : 'Try it on';
  const cost = (feature: string, ok = true) => e('model_cost', { feature, usd: ok ? CALL[feature][0] : 0.002, ms: CALL[feature][1] * (0.8 + rand() * 0.5) });
  e('page_view', { kind: 'product', handle, aiSource: weighted(AI_SOURCES), ...(shopper.group === 'agent' ? { variant, label } : {}) });
  if (shopper.group === 'agent' && chance2(0.7)) e2('hint_shown', { handle, basis: RUNS[handle] ? 'buyers' : 'catalogue' });

  const size = sizeFor(product, shopper.band);
  const inStock = !(SOLD_OUT[handle] || []).includes(size);
  const advice = () => ({
    handle,
    size,
    confidence: NO_SIZE_GUIDE.has(handle) ? weighted([['low', 3], ['medium', 2]]) : weighted([['high', 3], ['medium', 3], ['low', 1]]),
    colour: 2 + Math.floor(rand() * 4),
    shape: section === shopper.section ? 3 + Math.floor(rand() * 3) : 2 + Math.floor(rand() * 2),
    inStock,
    guide: !NO_SIZE_GUIDE.has(handle),
  });

  let used = false;
  let advised = false;
  let triedOn = false;
  let outfit = false;
  if (shopper.group === 'agent') {
    if (shopper.profile) {
      used = true;
      e('badge_shown', advice());
      if (chance(0.5)) cost('size, colour and shape');
    }
    if (chance(shopper.profile ? 0.42 : 0.17)) {
      used = true;
      e('panel_open', { kind: 'product', handle, variant });
      if (chance(0.75)) {
        advised = true;
        e('advice_shown', advice());
        cost('size, colour and shape');
      }
      if (chance(0.5)) {
        const kind = weighted([['single', 5], ['pair', 2], ['outfit', 2]]);
        const second = pick(own);
        e('tryon_start', { kind, count: kind === 'single' ? 1 : kind === 'pair' ? 2 : 3, handles: kind === 'single' ? [handle] : [handle, second[0]] });
        if (chance(0.94)) {
          triedOn = true;
          cost(kind === 'outfit' ? 'outfit try-on' : 'try-on');
          e('tryon_done', { kind, cached: chance(0.12), ms: CALL['try-on'][1] * (0.8 + rand() * 0.8) });
          if (kind === 'outfit') {
            outfit = true;
            e('outfit_build', { count: 3 });
          }
          if (kind !== 'single' && chance2(0.14)) e2('look_add', { count: kind === 'pair' ? 2 : 3, handles: [handle, second[0]] });
          if (chance2(0.05)) e2('look_share', { count: 1 });
        } else {
          cost('try-on', false);
          e('tryon_fail', { kind, error: 'The model was busy' });
        }
      }
      if (chance(0.33)) {
        const mode = weighted([['goes', 2], ['similar', 1]]);
        e('match_request', { mode, want: pick(['trousers', 'a top', 'a jacket', '']) });
        cost(mode === 'similar' ? 'similar to this' : 'goes with this');
        e('match_shown', { handles: [pick(own)[0], pick(own)[0], pick(own)[0]] });
        if (chance(0.45)) e('match_click', { handle: pick(own)[0], action: pick(['pair', 'view', 'tryon']) });
      }
      if (chance(0.35)) {
        const [text, handedOff, action, reply] = pick(QUESTIONS);
        e('question', { text, kind: 'product', handle });
        e('answer', { action, handedOff, text: reply });
        if (action === 'order_status') e2('order_lookup', { found: chance2(0.8) });
        if (handedOff && chance2(0.5)) e2('handoff', { via: 'contact page' });
        cost('chat');
      }
      if (chance(0.02)) e('exchange_start', { handle, from: size, to: size });
      if (!shopper.profile && chance2(0.1)) e2('size_quick', { kind: 'letter', where: 'product page', handle });
      if (!shopper.profile && chance(0.4)) {
        shopper.profile = true;
        e('profile_saved', { photo: chance(0.7), gender: true, size: true });
      }
    }
  }
  // Modest, made-up effects: help nudges adding to bag a little. Holdout shoppers never see the agent.
  const addChance = used ? (triedOn ? 0.2 : advised ? 0.17 : 0.13) : 0.105;
  if (chance(shopper.group === 'holdout' ? 0.112 : addChance)) {
    const source = used && (advised || triedOn) && chance(0.7) ? (triedOn ? 'tryon' : 'advice') : 'store page';
    e('add_to_cart', { handle, size: source === 'store page' ? sizeFor(product, shopper.band) : size, source, price });
    if (chance(0.25)) {
      const items = [{ handle, size, qty: 1 }];
      let value = price;
      if (chance(outfit ? 0.45 : 0.22)) {
        const extra = pick(own);
        items.push({ handle: extra[0], size: sizeFor(extra, shopper.band), qty: 1 });
        value += extra[2];
      }
      // Refunds arrive weeks after an order, so the newest orders show fewer.
      const ageDays = (Date.now() - ts) / DAY;
      const refundChance = (advised || triedOn ? 0.22 : 0.26) * (ageDays < 7 ? 0.3 : 1);
      e('order', { orderId: `sample-order-${i}`, value, refunded: chance(refundChance) ? value : 0, usedAgent: used, items });
      // "How did it fit?": about one buyer in three who used Fitloom answers on a later visit.
      if (used && chance2(0.35)) e2('fit_feedback', { handle, size, verdict: weighted2([['small', RUNS[handle]?.[0] ?? 1], ['right', RUNS[handle]?.[1] ?? 8], ['large', RUNS[handle]?.[2] ?? 1]]) });
    }
  }
}
db.exec('commit');
const total = db.prepare("select count(*) n from events where shop = 'sample'").get() as { n: number };
console.log(`Sample data written: ${VISITS} visits from ${shoppers.length} shoppers, ${total.n} events.`);
