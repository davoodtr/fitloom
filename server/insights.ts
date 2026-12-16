// Insights for the seller: how shoppers use the agent, what it changes, what it costs, and what
// shoppers need (products, sizes, answers). Every number is counted from the events table.
import { allEnrichment, db, safeJson } from './db.ts';
import { calls } from './gemini.ts';

const DAY = 86_400_000;
// The fair test needs this many orders in each group before it gives a verdict.
const MIN_ORDERS = 30;
// Active use of the agent. A fit badge with the shopper's own size also counts: it is the agent's answer.
const USE_EVENTS = new Set([
  'panel_open', 'advice_shown', 'tryon_start', 'match_request', 'question', 'outfit_build', 'exchange_start', 'badge_shown',
  'size_quick', 'look_add', 'look_share', 'order_lookup', 'handoff', 'fit_feedback',
]);
const FEATURES: [string, string, string][] = [
  ['badge', 'Saw their size on the product page', 'badge_shown'],
  ['advice', 'Size and colour check', 'advice_shown'],
  ['tryon', 'Try-on', 'tryon_start'],
  ['match', 'Goes with this, or similar', 'match_request'],
  ['outfit', 'Build the outfit', 'outfit_build'],
  ['question', 'Asked a question', 'question'],
  ['exchange', "It doesn't fit (swap)", 'exchange_start'],
  ['look', 'Added a whole look to the bag', 'look_add'],
  ['share', 'Shared a look', 'look_share'],
  ['hint', 'Saw a fit hint (no profile needed)', 'hint_shown'],
  ['order', 'Checked an order', 'order_lookup'],
];
const LETTERS = ['XXXS', 'XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL', '5XL'];

type Visit = {
  session: string; visitor: string; group: string; start: number; ai: string;
  used: boolean; actions: number; flags: Set<string>;
  added: boolean; agentAdd: boolean; orders: number; value: number; net: number; refunds: number; cost: number;
};
type Person = { group: string; used: boolean; orders: number; value: number; net: number; refunds: number; visits: number; first: number };
// Image calls (try-on) cost far more than text calls, so the daily cost chart splits them.
const IMAGE_FEATURES = new Set(['try-on', 'outfit try-on']);
type ProductStat = { views: number; checks: number; tryons: number; agentAdds: number; storeAdds: number; orders: number; ordersAfterAgent: number };

const normalise = (s: string) => String(s || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const sum = (xs: number[]) => xs.reduce((a, x) => a + x, 0);
// The same question in other words or capitals counts once, shown as first asked.
function groupQuestions(texts: string[]) {
  const groups = new Map<string, { text: string; n: number }>();
  for (const text of texts) {
    const key = normalise(text);
    if (!key) continue;
    const group = groups.get(key);
    if (group) group.n++;
    else groups.set(key, { text: String(text).trim(), n: 1 });
  }
  return [...groups.values()].sort((a, b) => b.n - a.n).slice(0, 10);
}
const inc = (m: Record<string, number>, k: string, n = 1) => (m[k] = (m[k] || 0) + n);

// Sizes read as one scale per section: "M (UK 12-14)" and "Indigo / M" read as "M", "2XL" as "XXL".
// Women's UK sizes join the UK high-street letter bands (UK 12 is M); waist sizes stay numbers.
const UK_WOMEN: [number, string][] = [[4, 'XXS'], [6, 'XS'], [10, 'S'], [14, 'M'], [18, 'L'], [22, 'XL'], [26, 'XXL'], [30, '3XL'], [34, '4XL']];
export function sizeLabel(raw: string, section = '') {
  const text = String(raw || '').trim();
  for (const part of text.split(/\s*\/\s*/)) {
    const head = part.split(/[\s(]/)[0].toUpperCase();
    const fixed = head === '2XL' ? 'XXL' : head === 'XXXL' ? '3XL' : head;
    if (LETTERS.includes(fixed)) return fixed;
  }
  const uk = text.match(/UK\s*(\d{1,2})/i);
  if (uk && section === 'women') return (UK_WOMEN.find(([max]) => Number(uk[1]) <= max) || [0, '4XL'])[1];
  const waist = text.match(/^W?(\d{2})\b/i);
  if (waist) return waist[1];
  return text.slice(0, 14) || '?';
}
const sizeOrder = (a: string, b: string) => {
  const ia = LETTERS.indexOf(a);
  const ib = LETTERS.indexOf(b);
  if (ia >= 0 && ib >= 0) return ia - ib;
  if (ia >= 0) return -1;
  if (ib >= 0) return 1;
  return Number(a) - Number(b) || a.localeCompare(b);
};
const sectionOf = (cut: string) => (cut === 'womenswear' ? 'women' : cut === 'menswear' ? 'men' : cut === 'unisex' ? 'unisex' : 'other');

// Difference of two rates with a 95% range (normal approximation).
function rateDiff(x1: number, n1: number, x2: number, n2: number) {
  if (!n1 || !n2) return null;
  const p1 = x1 / n1;
  const p2 = x2 / n2;
  const se = Math.sqrt((p1 * (1 - p1)) / n1 + (p2 * (1 - p2)) / n2);
  return { diff: p1 - p2, low: p1 - p2 - 1.96 * se, high: p1 - p2 + 1.96 * se };
}
// Difference of two averages with a 95% range (Welch, normal approximation).
function meanDiff(a: number[], b: number[]) {
  if (a.length < 2 || b.length < 2) return null;
  const ma = sum(a) / a.length;
  const mb = sum(b) / b.length;
  const va = sum(a.map((x) => (x - ma) ** 2)) / (a.length - 1);
  const vb = sum(b.map((x) => (x - mb) ** 2)) / (b.length - 1);
  const se = Math.sqrt(va / a.length + vb / b.length);
  return { diff: ma - mb, low: ma - mb - 1.96 * se, high: ma - mb + 1.96 * se };
}

// Running sums for one group of the fair test: visitors, revenue after refunds per visitor, orders.
type Acc = { n: number; sum: number; sumSq: number; buyers: number; orders: number; refunded: number; gross: number };
const newAcc = (): Acc => ({ n: 0, sum: 0, sumSq: 0, buyers: 0, orders: 0, refunded: 0, gross: 0 });
// The Welch difference of two averages, from running sums.
function welch(a: Acc, b: Acc) {
  if (a.n < 2 || b.n < 2) return null;
  const ma = a.sum / a.n;
  const mb = b.sum / b.n;
  const va = Math.max(0, (a.sumSq - (a.sum * a.sum) / a.n) / (a.n - 1));
  const vb = Math.max(0, (b.sumSq - (b.sum * b.sum) / b.n) / (b.n - 1));
  const se = Math.sqrt(va / a.n + vb / b.n);
  return { diff: ma - mb, low: ma - mb - 1.96 * se, high: ma - mb + 1.96 * se };
}

// Day by day, for the charts: daily counts and costs, and running totals of the fair test.
// The running totals show how the gap and its 95% range settle as visits add up.
function timeline(
  first: number,
  all: Visit[],
  people: Map<string, Person>,
  orderLog: { ts: number; session: string; value: number; net: number; refunded: boolean }[],
  costLog: { ts: number; usd: number; image: boolean }[],
  end = Date.now()
) {
  const key = (ts: number) => new Date(ts).toISOString().slice(0, 10);
  const days: string[] = [];
  for (let t = Date.parse(key(first)); t <= end; t += DAY) days.push(key(t));
  const at = new Map(days.map((d, i) => [d, i]));
  const zeros = () => days.map(() => 0);
  const daily = { visitsOn: zeros(), usedOn: zeros(), visitsOff: zeros(), ordersOn: zeros(), ordersOff: zeros(), imageUsd: zeros(), textUsd: zeros() };
  for (const v of all) {
    const i = at.get(key(v.start));
    if (i === undefined) continue;
    if (v.group === 'holdout') daily.visitsOff[i]++;
    else {
      daily.visitsOn[i]++;
      if (v.used) daily.usedOn[i]++;
    }
  }
  for (const c of costLog) {
    const i = at.get(key(c.ts));
    if (i !== undefined) (c.image ? daily.imageUsd : daily.textUsd)[i] += c.usd;
  }

  const visitorOf = new Map(all.map((v) => [v.session, v.visitor]));
  const arrivals = [...people.values()].sort((a, b) => a.first - b.first);
  const orders = [...orderLog].sort((a, b) => a.ts - b.ts);
  const acc: Record<string, Acc> = { agent: newAcc(), holdout: newAcc() };
  const spent = new Map<string, number>();
  let ai = 0;
  let oi = 0;
  const snap = (a: Acc) => ({ visitors: a.n, buyers: a.buyers, orders: a.orders, refunded: a.refunded, net: a.sum, gross: a.gross });
  const running = days.map((d, i) => {
    const end = Date.parse(d) + DAY;
    for (; ai < arrivals.length && arrivals[ai].first < end; ai++) acc[arrivals[ai].group === 'holdout' ? 'holdout' : 'agent'].n++;
    for (; oi < orders.length && orders[oi].ts < end; oi++) {
      const o = orders[oi];
      const id = visitorOf.get(o.session);
      const person = id ? people.get(id) : undefined;
      if (!id || !person) continue;
      const holdout = person.group === 'holdout';
      const a = acc[holdout ? 'holdout' : 'agent'];
      const before = spent.get(id);
      const after = (before || 0) + o.net;
      spent.set(id, after);
      if (before === undefined) a.buyers++;
      a.sum += o.net;
      a.sumSq += after * after - (before || 0) * (before || 0);
      a.orders++;
      a.gross += o.value;
      if (o.refunded) a.refunded++;
      (holdout ? daily.ordersOff : daily.ordersOn)[i]++;
    }
    return {
      on: snap(acc.agent),
      off: snap(acc.holdout),
      perVisitor: welch(acc.agent, acc.holdout),
      refunds: rateDiff(acc.holdout.refunded, acc.holdout.orders, acc.agent.refunded, acc.agent.orders),
    };
  });
  return { days, ...daily, running };
}

function scope(sample: boolean, hosts: string[]) {
  if (sample) return { sql: "shop = 'sample'", args: [] as string[] };
  const list = [...new Set([...hosts, 'store'])];
  return { sql: `shop in (${list.map(() => '?').join(', ')})`, args: list };
}

// The button text test: the share of product-page visits that opened Fitloom, for text A and text B.
function copyTest(copy: Record<string, { label: string; visits: Set<string>; opens: Set<string> }>) {
  const a = copy.a, b = copy.b;
  if (!a || !b) return null;
  const arm = (c: { label: string; visits: Set<string>; opens: Set<string> }) => ({ label: c.label, visits: c.visits.size, opens: c.opens.size, rate: c.visits.size ? c.opens.size / c.visits.size : null });
  return { a: arm(a), b: arm(b), diff: rateDiff(b.opens.size, b.visits.size, a.opens.size, a.visits.size), enough: a.visits.size >= 200 && b.visits.size >= 200 };
}

function stats(visits: Visit[], people: Person[]) {
  const orders = sum(visits.map((v) => v.orders));
  const revenue = sum(visits.map((v) => v.value));
  const net = sum(visits.map((v) => v.net));
  const refunds = sum(visits.map((v) => v.refunds));
  const buyers = people.filter((p) => p.orders > 0).length;
  return {
    visitors: people.length,
    visits: visits.length,
    orders,
    buyers,
    revenue,
    // Revenue after refunds, the base for the return on investment.
    net,
    netPerVisitor: people.length ? net / people.length : null,
    refunded: refunds,
    conversionVisitor: people.length ? buyers / people.length : null,
    conversionVisit: visits.length ? visits.filter((v) => v.orders > 0).length / visits.length : null,
    addRate: visits.length ? visits.filter((v) => v.added).length / visits.length : null,
    aov: orders ? revenue / orders : null,
    revenuePerVisitor: people.length ? revenue / people.length : null,
    refundRate: orders ? refunds / orders : null,
  };
}

export function insights(opts: { sample: boolean; days: number; hosts: string[]; currency: string; products?: Record<string, { title: string; image: string; type: string }> }) {
  const { sample, days, hosts } = opts;
  // Sample data ends where it was written, so its "last 30 days" never age: the figures stay the same every day.
  const end = sample ? Number((db.prepare("select max(ts) m from events where shop = 'sample'").get() as { m: number | null })?.m) || Date.now() : Date.now();
  const since = days > 0 ? end - days * DAY : 0;
  const where = scope(sample, hosts);
  const rows = db
    .prepare(`select session, visitor, grp, event, props, ts from events where ${where.sql} and ts >= ? order by ts`)
    .all(...where.args, since) as any[];
  const cuts = Object.fromEntries(Object.entries(allEnrichment()).map(([h, d]) => [h, String(d.cut || '')]));

  const visits = new Map<string, Visit>();
  const counts: Record<string, number> = {};
  const products = new Map<string, ProductStat>();
  const product = (h: string) => {
    if (!products.has(h)) products.set(h, { views: 0, checks: 0, tryons: 0, agentAdds: 0, storeAdds: 0, orders: 0, ordersAfterAgent: 0 });
    return products.get(h)!;
  };
  const recommended: Record<string, Record<string, number>> = {};
  const addedSizes: Record<string, Record<string, number>> = {};
  const soldOut: Record<string, { handle: string; size: string; n: number }> = {};
  const confidence: Record<string, number> = {};
  const lowConfidence: Record<string, number> = {};
  const noGuide: Record<string, number> = {};
  const fitVotes: Record<string, { n: number; small: number; right: number; large: number }> = {};
  // The button text test: product-page visits and the visits that opened Fitloom, per text.
  const copy: Record<string, { label: string; visits: Set<string>; opens: Set<string> }> = {};
  let colourSum = 0, colourN = 0, shapeSum = 0, shapeN = 0;
  const tryKinds: Record<string, number> = {};
  let tryMs = 0, tryDone = 0, tryCached = 0;
  const questions: { text: string; ts: number }[] = [];
  const passedOn: string[] = [];
  const lastQuestion = new Map<string, string>();
  const costByFeature: Record<string, { calls: number; usd: number; ms: number; failed: number }> = {};
  const addCost = (feature: string, usd: number, ms: number, ok = true) => {
    const c = (costByFeature[feature] ||= { calls: 0, usd: 0, ms: 0, failed: 0 });
    c.calls++;
    c.usd += usd;
    c.ms += ms;
    if (!ok) c.failed++;
  };
  const orderItems: { session: string; handles: string[] }[] = [];
  // For the charts: each order and each model call, with its time.
  const orderLog: { ts: number; session: string; value: number; net: number; refunded: boolean }[] = [];
  const costLog: { ts: number; usd: number; image: boolean }[] = [];

  for (const row of rows) {
    const p = safeJson(row.props);
    inc(counts, row.event);
    let v = visits.get(row.session);
    if (!v) {
      v = {
        session: row.session, visitor: row.visitor || row.session, group: row.grp === 'holdout' ? 'holdout' : 'agent', start: row.ts, ai: '',
        used: false, actions: 0, flags: new Set(), added: false, agentAdd: false, orders: 0, value: 0, net: 0, refunds: 0, cost: 0,
      };
      visits.set(row.session, v);
    }
    if (row.visitor && v.visitor === v.session) v.visitor = row.visitor;
    if (USE_EVENTS.has(row.event)) {
      v.used = true;
      v.actions++;
    }
    const feature = FEATURES.find((f) => f[2] === row.event);
    if (feature) v.flags.add(feature[0]);
    switch (row.event) {
      case 'page_view':
        if (p.aiSource && !v.ai) v.ai = String(p.aiSource);
        if (p.handle) product(p.handle).views++;
        if (p.variant && p.kind === 'product' && v.group === 'agent') {
          const c = (copy[p.variant] ||= { label: '', visits: new Set(), opens: new Set() });
          c.visits.add(row.session);
          if (p.label) c.label = String(p.label);
        }
        break;
      case 'panel_open':
        if (p.variant && copy[p.variant]) copy[p.variant].opens.add(row.session);
        break;
      case 'fit_feedback':
        if (p.handle && ['small', 'right', 'large'].includes(p.verdict)) {
          const f = (fitVotes[p.handle] ||= { n: 0, small: 0, right: 0, large: 0 });
          f.n++;
          f[p.verdict as 'small' | 'right' | 'large']++;
        }
        break;
      case 'badge_shown':
        if (p.guide === false && p.handle) inc(noGuide, p.handle);
        break;
      case 'advice_shown': {
        if (p.handle) product(p.handle).checks++;
        const section = sectionOf(cuts[p.handle] || '');
        if (p.size) inc((recommended[section] ||= {}), sizeLabel(p.size, section));
        if (p.confidence) inc(confidence, p.confidence);
        if (p.confidence === 'low' && p.handle) inc(lowConfidence, p.handle);
        if (p.guide === false && p.handle) inc(noGuide, p.handle);
        if (p.inStock === false && p.size) {
          const key = `${p.handle}|${p.size}`;
          (soldOut[key] ||= { handle: p.handle, size: p.size, n: 0 }).n++;
        }
        if (p.colour) { colourSum += Number(p.colour); colourN++; }
        if (p.shape) { shapeSum += Number(p.shape); shapeN++; }
        break;
      }
      case 'tryon_start':
        inc(tryKinds, p.kind || 'single');
        for (const h of p.handles || []) product(h).tryons++;
        break;
      case 'tryon_done':
        tryDone++;
        tryMs += Number(p.ms) || 0;
        if (p.cached) tryCached++;
        break;
      case 'add_to_cart': {
        v.added = true;
        const fromAgent = p.source && p.source !== 'store page';
        if (fromAgent) {
          v.agentAdd = true;
          if (p.handle) product(p.handle).agentAdds++;
          const section = sectionOf(cuts[p.handle] || '');
          if (p.size) inc((addedSizes[section] ||= {}), sizeLabel(p.size, section));
        } else if (p.handle) product(p.handle).storeAdds++;
        break;
      }
      case 'question':
        questions.push({ text: p.text, ts: row.ts });
        lastQuestion.set(row.session, p.text);
        break;
      case 'answer':
        if (p.handedOff && lastQuestion.get(row.session)) passedOn.push(lastQuestion.get(row.session) as string);
        break;
      case 'order': {
        const value = Number(p.value) || 0;
        const refunded = Math.min(value, Number(p.refunded) || 0);
        v.orders++;
        v.value += value;
        v.net += value - refunded;
        if (refunded > 0) v.refunds++;
        orderItems.push({ session: row.session, handles: (p.items || []).map((i: any) => i.handle).filter(Boolean) });
        orderLog.push({ ts: row.ts, session: row.session, value, net: value - refunded, refunded: refunded > 0 });
        break;
      }
      case 'model_cost':
        // Sample data only: real costs come from the model-call log below.
        v.cost += Number(p.usd) || 0;
        addCost(p.feature || 'other', Number(p.usd) || 0, Number(p.ms) || 0);
        costLog.push({ ts: row.ts, usd: Number(p.usd) || 0, image: IMAGE_FEATURES.has(p.feature) });
        break;
    }
  }

  // Real model costs: every call the store's shoppers made, from the call log.
  let setupCost = 0;
  if (!sample) {
    const hostSet = new Set(hosts);
    for (const c of calls) {
      if (c.feature === 'catalogue details') {
        setupCost += c.costUsd;
        continue;
      }
      if (!c.shop || !hostSet.has(c.shop) || Date.parse(c.time) < since) continue;
      addCost(c.feature, c.costUsd, c.ms, c.ok);
      costLog.push({ ts: Date.parse(c.time), usd: c.costUsd, image: IMAGE_FEATURES.has(c.feature) });
      const v = c.session ? visits.get(c.session) : undefined;
      if (v) v.cost += c.costUsd;
    }
  }
  for (const o of orderItems) {
    const used = visits.get(o.session)?.used;
    for (const h of new Set(o.handles)) {
      product(h).orders++;
      if (used) product(h).ordersAfterAgent++;
    }
  }

  // People: one browser is one visitor. The comparison group is decided per browser.
  const all = [...visits.values()];
  const people = new Map<string, Person>();
  for (const v of all) {
    let person = people.get(v.visitor);
    if (!person) people.set(v.visitor, (person = { group: v.group, used: false, orders: 0, value: 0, net: 0, refunds: 0, visits: 0, first: v.start }));
    person.used ||= v.used;
    person.orders += v.orders;
    person.value += v.value;
    person.net += v.net;
    person.refunds += v.refunds;
    person.visits++;
    person.first = Math.min(person.first, v.start);
  }
  const everyone = [...people.values()];
  const on = all.filter((v) => v.group === 'agent');
  const off = all.filter((v) => v.group === 'holdout');
  const onPeople = everyone.filter((p) => p.group === 'agent');
  const offPeople = everyone.filter((p) => p.group === 'holdout');
  const usedVisits = on.filter((v) => v.used);
  const notUsedVisits = on.filter((v) => !v.used);
  const usedPeople = onPeople.filter((p) => p.used);
  const notUsedPeople = onPeople.filter((p) => !p.used);

  const onStats = stats(on, onPeople);
  const offStats = stats(off, offPeople);
  const enough = onStats.orders >= MIN_ORDERS && offStats.orders >= MIN_ORDERS;
  const conversion = rateDiff(onStats.buyers, onStats.visitors, offStats.buyers, offStats.visitors);
  const perVisitor = meanDiff(onPeople.map((p) => p.value), offPeople.map((p) => p.value));
  const verdict = !enough ? 'too-few' : !conversion ? 'too-few' : conversion.low > 0 ? 'better' : conversion.high < 0 ? 'worse' : 'unclear';
  // The smallest conversion gap the test can find today (80% power, 95% two-sided).
  const pooled = (onStats.buyers + offStats.buyers) / Math.max(1, onStats.visitors + offStats.visitors);
  const detectable = onStats.visitors && offStats.visitors ? 2.8 * Math.sqrt(pooled * (1 - pooled) * (1 / onStats.visitors + 1 / offStats.visitors)) : null;

  const totalCost = sum(Object.values(costByFeature).map((c) => c.usd));
  const usedStats = stats(usedVisits, usedPeople);
  // Revenue after refunds per visitor, and orders refunded: the two gaps behind the return on investment.
  const netDiff = meanDiff(onPeople.map((p) => p.net), offPeople.map((p) => p.net));
  // Positive when visitors with the agent send fewer orders back.
  const refundDiff = rateDiff(offStats.refunded, offStats.orders, onStats.refunded, onStats.orders);
  const first = days > 0 ? since : all.reduce((m, v) => Math.min(m, v.start), end);
  const series = timeline(first, all, people, orderLog, costLog, end);
  const names = opts.products || {};
  const describe = (handle: string) => ({ handle, title: names[handle]?.title || handle, image: names[handle]?.image || '', section: sectionOf(cuts[handle] || '') });
  const sortSizes = (m: Record<string, number>) => Object.entries(m).sort((a, b) => sizeOrder(a[0], b[0]));
  const aiSources: Record<string, Visit[]> = {};
  for (const v of all) if (v.ai) (aiSources[v.ai] ||= []).push(v);

  return {
    sample,
    days,
    currency: sample ? 'GBP' : opts.currency,
    minOrders: MIN_ORDERS,
    totals: { visits: all.length, visitors: everyone.length, events: rows.length },
    usage: {
      visits: on.length,
      usedVisits: usedVisits.length,
      visitors: onPeople.length,
      usedVisitors: usedPeople.length,
      actionsPerUsedVisit: usedVisits.length ? sum(usedVisits.map((v) => v.actions)) / usedVisits.length : null,
      returningUsers: usedPeople.filter((p) => p.visits > 1).length,
      features: FEATURES.map(([key, label, event]) => {
        const withIt = on.filter((v) => v.flags.has(key));
        return {
          key,
          label,
          visits: withIt.length,
          uses: counts[event] || 0,
          addRate: withIt.length ? withIt.filter((v) => v.added).length / withIt.length : null,
          orderRate: withIt.length ? withIt.filter((v) => v.orders > 0).length / withIt.length : null,
        };
      }),
      funnel: [
        ['Visits that could see the agent', on.length],
        ['Used the agent', usedVisits.length],
        ['Checked size and colour', on.filter((v) => v.flags.has('advice')).length],
        ['Tried something on', on.filter((v) => v.flags.has('tryon')).length],
        ['Added to bag', on.filter((v) => v.added).length],
        ['Ordered', on.filter((v) => v.orders > 0).length],
      ],
      tryon: {
        started: counts.tryon_start || 0,
        finished: counts.tryon_done || 0,
        failed: counts.tryon_fail || 0,
        avgSeconds: tryDone ? tryMs / tryDone / 1000 : null,
        savedImages: tryCached,
        kinds: tryKinds,
      },
    },
    test: {
      on: onStats,
      off: offStats,
      enough,
      verdict,
      detectable,
      conversion,
      revenuePerVisitor: perVisitor,
      extraRevenue: enough && perVisitor ? { value: perVisitor.diff * onStats.visitors, low: perVisitor.low * onStats.visitors, high: perVisitor.high * onStats.visitors } : null,
      netPerVisitor: netDiff,
      extraNet: netDiff ? { value: netDiff.diff * onStats.visitors, low: netDiff.low * onStats.visitors, high: netDiff.high * onStats.visitors } : null,
      refunds: refundDiff,
      avoidedReturns: refundDiff ? { value: refundDiff.diff * onStats.orders, low: refundDiff.low * onStats.orders, high: refundDiff.high * onStats.orders } : null,
    },
    // start and end in ms: the plan fee is charged for the exact length of the period.
    period: { days: series.days.length, from: series.days[0] || null, to: series.days[series.days.length - 1] || null, start: first, end },
    series,
    users: { used: usedStats, notUsed: stats(notUsedVisits, notUsedPeople) },
    cost: {
      total: totalCost,
      byFeature: Object.entries(costByFeature)
        .map(([feature, c]) => ({ feature, calls: c.calls, usd: c.usd, avgSeconds: c.calls ? c.ms / c.calls / 1000 : null, failed: c.failed }))
        .sort((a, b) => b.usd - a.usd),
      perUsedVisit: usedVisits.length ? totalCost / usedVisits.length : null,
      perAgentOrder: usedStats.orders ? totalCost / usedStats.orders : null,
      per1000Visits: on.length ? (totalCost / on.length) * 1000 : null,
      revenueFromUsedVisits: usedStats.revenue,
      setupCost: sample ? null : setupCost,
    },
    products: [...products.entries()]
      .filter(([, s]) => s.checks + s.tryons + s.agentAdds > 0)
      .sort((a, b) => b[1].checks + b[1].tryons + b[1].agentAdds - (a[1].checks + a[1].tryons + a[1].agentAdds))
      .slice(0, 12)
      .map(([handle, s]) => ({ ...describe(handle), ...s })),
    sizes: {
      recommended: Object.fromEntries(Object.entries(recommended).map(([section, m]) => [section, sortSizes(m)])),
      added: Object.fromEntries(Object.entries(addedSizes).map(([section, m]) => [section, sortSizes(m)])),
      soldOut: Object.values(soldOut)
        .sort((a, b) => b.n - a.n)
        .slice(0, 8)
        .map((s) => ({ ...describe(s.handle), size: s.size, n: s.n })),
      confidence,
      lowConfidence: Object.entries(lowConfidence)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([handle, n]) => ({ ...describe(handle), n })),
      noGuide: Object.entries(noGuide)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([handle, n]) => ({ ...describe(handle), n })),
      avgColour: colourN ? colourSum / colourN : null,
      avgShape: shapeN ? shapeSum / shapeN : null,
      checks: counts.advice_shown || 0,
    },
    questions: {
      total: questions.length,
      top: groupQuestions(questions.map((q) => q.text)),
      passedTotal: passedOn.length,
      passedOn: groupQuestions(passedOn),
    },
    ai: Object.entries(aiSources)
      .map(([source, vs]) => ({
        source,
        visits: vs.length,
        usedShare: vs.filter((v) => v.used).length / vs.length,
        orders: sum(vs.map((v) => v.orders)),
        conversionVisit: vs.filter((v) => v.orders > 0).length / vs.length,
      }))
      .sort((a, b) => b.visits - a.visits),
    allVisitsConversion: all.length ? all.filter((v) => v.orders > 0).length / all.length : null,
    // How it fitted, from buyers: the learning loop. Products with the most answers first.
    fit: {
      answers: sum(Object.values(fitVotes).map((f) => f.n)),
      products: Object.entries(fitVotes)
        .sort((a, b) => b[1].n - a[1].n)
        .slice(0, 8)
        .map(([handle, f]) => ({ ...describe(handle), ...f })),
    },
    copyTest: copyTest(copy),
  };
}

export function visitList(sample: boolean, hosts: string[], limit = 30) {
  const where = scope(sample, hosts);
  const visits = db
    .prepare(
      `select session, min(ts) start, max(ts) last, max(grp) grp, max(source) source, max(shop) shop, count(*) n
       from events where ${where.sql} group by session having sum(event not in ('page_view', 'order')) > 0
       order by last desc limit ?`
    )
    .all(...where.args, limit) as any[];
  const stmt = db.prepare('select event, props, ts, page from events where session = ? order by ts');
  return visits.map((v) => ({
    ...v,
    events: (stmt.all(v.session) as any[]).map((e) => ({ event: e.event, page: e.page, ts: e.ts, props: safeJson(e.props) })),
    calls: calls
      .filter((c) => c.session === v.session)
      .map(({ time, feature, model, costUsd, ms, ok }) => ({ time, feature, model, costUsd, ms, ok })),
  }));
}
