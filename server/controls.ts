// Merchant controls, store answers, size charts and the fit hint. Everything here is the merchant's own
// data, kept in the settings table. Nothing here stores shopper photos, sizes or skin tones.
import { generate, MODELS, parseJson } from './gemini.ts';
import { dataUrlToPart } from './images.ts';
import { bumpCounter, fitFeedback, getEnrichment, getSetting, monthKey, setSetting } from './db.ts';

// ---------- controls: what the merchant can change without code ----------
export const GROUPS = ['tops', 'bottoms', 'dresses', 'outerwear', 'shoes', 'accessories'];
export type Controls = {
  launcherText: string; // the button on product pages
  copyTestB: string; // a second button text to test against the first; empty = no test
  position: 'right' | 'left';
  tryonOff: string[]; // product groups with no try-on
  hidden: string[]; // product handles with no try-on
  tryonCap: number; // try-ons a month; 0 = no cap
  collectionButtons: boolean; // "Try on" on product cards in collections
  offerCode: string; // a discount code the merchant made in Shopify, offered after a look try-on
  offerText: string;
  klaviyo: boolean; // send Fitloom events to Klaviyo when the store runs it
  contactUrl: string; // where "Talk to the team" goes when no chat app is on the page
};
export const DEFAULT_CONTROLS: Controls = {
  launcherText: 'Find my size',
  copyTestB: '',
  position: 'right',
  tryonOff: [],
  hidden: [],
  tryonCap: 0,
  collectionButtons: true,
  offerCode: '',
  offerText: '',
  klaviyo: true,
  contactUrl: '/pages/contact',
};
const text = (x: unknown, max: number) => String(x ?? '').replace(/[<>]/g, '').trim().slice(0, max);
export const getControls = (): Controls => ({ ...DEFAULT_CONTROLS, ...getSetting<Partial<Controls>>('controls', {}) });
export function saveControls(body: any): Controls {
  const handles = (x: unknown) =>
    (Array.isArray(x) ? x : String(x || '').split(/[\s,]+/)).map((h) => String(h).trim().toLowerCase()).filter((h) => /^[a-z0-9][a-z0-9-]{0,200}$/.test(h)).slice(0, 300);
  const contact = text(body.contactUrl, 300);
  const next: Controls = {
    launcherText: text(body.launcherText, 28) || DEFAULT_CONTROLS.launcherText,
    copyTestB: text(body.copyTestB, 28),
    position: body.position === 'left' ? 'left' : 'right',
    tryonOff: (Array.isArray(body.tryonOff) ? body.tryonOff : []).filter((g: string) => GROUPS.includes(g)),
    hidden: handles(body.hidden),
    tryonCap: Math.max(0, Math.min(1_000_000, Math.round(Number(body.tryonCap) || 0))),
    collectionButtons: body.collectionButtons !== false,
    offerCode: text(body.offerCode, 40).replace(/[^A-Za-z0-9_-]/g, ''),
    offerText: text(body.offerText, 80),
    klaviyo: body.klaviyo !== false,
    // A path on the store, or a full https address.
    contactUrl: /^(\/[^\s]*|https:\/\/[^\s]+)$/.test(contact) ? contact : DEFAULT_CONTROLS.contactUrl,
  };
  setSetting('controls', next);
  return next;
}

// Launch: until the merchant launches, only staff see the agent (with ?fit_agent=on). An existing install counts as launched.
export const isLaunched = () => getSetting<boolean>('launched', true);

// ---------- the monthly try-on cap ----------
export const tryonsThisMonth = () => getSetting<number>(`tryons:${monthKey()}`, 0);
export function checkTryonCap() {
  const cap = getControls().tryonCap;
  if (cap > 0 && tryonsThisMonth() >= cap) {
    throw new Error('Try-on is resting until next month. I can still check your size and find what goes with it.');
  }
}
export const countTryon = () => bumpCounter(`tryons:${monthKey()}`);

// ---------- store answers: the merchant corrects an answer once, and the agent uses it from then on ----------
export type Correction = { id: string; q: string; a: string; at: number };
export const getCorrections = () => getSetting<Correction[]>('corrections', []);
export function addCorrection(q: unknown, a: unknown) {
  const question = text(q, 300);
  const answer = text(a, 600);
  if (!question || !answer) throw new Error('Write the question and the right answer.');
  const list = [{ id: Math.random().toString(36).slice(2, 10), q: question, a: answer, at: Date.now() }, ...getCorrections()].slice(0, 40);
  setSetting('corrections', list);
  return list;
}
export function removeCorrection(id: unknown) {
  const list = getCorrections().filter((c) => c.id !== String(id));
  setSetting('corrections', list);
  return list;
}

// ---------- size charts per section and category, for product pages with no size guide ----------
export type SizeChart = { text: string; updated: number };
export const chartKey = (cut: string, category: string) => `${cut || 'unknown'}:${category || 'other'}`;
export const getSizeCharts = () => getSetting<Record<string, SizeChart>>('sizeCharts', {});
export function saveSizeChart(key: unknown, chart: unknown) {
  const k = String(key || '');
  if (!/^[a-z]+:[a-z]+$/.test(k)) throw new Error('Choose the section and category.');
  const charts = getSizeCharts();
  const body = String(chart ?? '').trim().slice(0, 4000);
  if (body) charts[k] = { text: body, updated: Date.now() };
  else delete charts[k];
  setSetting('sizeCharts', charts);
  return charts;
}
export function chartFor(handle: string) {
  const d = getEnrichment([handle])[handle];
  if (!d) return null;
  const chart = getSizeCharts()[chartKey(d.cut, d.category)];
  return chart ? { ...chart, key: chartKey(d.cut, d.category) } : null;
}
// Reads a size chart from a photo or screenshot. The merchant checks the table before saving it.
export async function readChartImage(image: unknown) {
  if (!/^data:image\/(png|jpe?g|webp);base64,/.test(String(image || ''))) throw new Error('Choose a PNG or JPG of the size chart.');
  const prompt = `Read the size chart in this image. Return only JSON: {"table":"<the chart as CSV: a header row, then one row per size>","unit":"cm|in|mixed|unknown"}.
Copy the numbers exactly. Do not add sizes or measurements that are not in the image. If there is no size chart, return {"table":"","unit":"unknown"}.`;
  const result = await generate('size chart from image', MODELS.text, [{ text: prompt }, dataUrlToPart(String(image))], { json: true, temperature: 0 });
  const out = parseJson<{ table?: string; unit?: string }>(result.text);
  if (!out.table) throw new Error('No size chart found in that image.');
  return { table: String(out.table).slice(0, 4000), unit: out.unit || 'unknown', costUsd: result.costUsd };
}

// ---------- the fit hint: for every shopper on the product page, with no profile and no model call ----------
// Buyers' own fit feedback wins once 5 have answered. Before that, the approved catalogue details.
export function fitHint(body: { handle?: string }) {
  const handle = String(body.handle || '');
  const feedback = fitFeedback([handle])[handle];
  if (feedback && feedback.n >= 5) {
    const { n, small, right, large } = feedback;
    if (small / n >= 0.4 && small > large) return { sizing: 'runs small', basis: 'buyers', hint: `Runs small: ${small} of ${n} buyers found it too small. Think about one size up.`, feedback };
    if (large / n >= 0.4 && large > small) return { sizing: 'runs large', basis: 'buyers', hint: `Runs large: ${large} of ${n} buyers found it too big. Think about one size down.`, feedback };
    if (right / n >= 0.6) return { sizing: 'true to size', basis: 'buyers', hint: `True to size: ${right} of ${n} buyers say it fits as expected.`, feedback };
  }
  const d = getEnrichment([handle])[handle];
  if (!d || d.status !== 'approved') return { sizing: null, basis: null, hint: null, feedback: feedback || null };
  const stretch = d.stretch === 'high' ? ' Stretchy fabric.' : '';
  let hint = '';
  if (d.sizing === 'runs small') hint = 'Runs small, so think about one size up.';
  else if (d.sizing === 'runs large') hint = 'Runs large, so think about one size down.';
  else if (d.fit === 'oversized') hint = 'Oversized cut: your usual size fits loose. Size down for a closer fit.';
  else if (d.fit === 'relaxed') hint = 'Relaxed cut: your usual size leaves room.';
  else if (d.fit === 'slim') hint = 'Slim cut: between sizes, take the larger one.';
  else if (d.fit === 'regular') hint = 'Regular fit: take your usual size.';
  return { sizing: d.sizing && d.sizing !== 'unknown' ? d.sizing : null, basis: hint ? 'catalogue' : null, hint: hint ? hint + stretch : null, feedback: feedback || null };
}

// ---------- the shopper questionnaire (/survey) ----------
export const SURVEY_OPTIONS: Record<string, string[]> = {
  q1: ['Woman', 'Man', 'Non-binary', 'Prefer not to say'],
  q2: ['Every week', 'A few times a month', 'About once a month', 'A few times a year or less'],
  q4: ["The store's size guide", 'My usual size in that brand', 'Reviews that say it runs small or large', 'I order two sizes and send one back', 'I ask the store'],
  q5: ['Yes, and it helped me decide', 'Yes, but it did not help', 'No'],
  q7: [
    'Finding clothes or ideas', 'Comparing products or prices', 'Choosing my size', 'Styling or putting an outfit together',
    'Questions about fabric, care or quality', 'Questions about delivery or returns', 'I have not used AI to shop for clothes',
  ],
};
export function cleanSurvey(body: any) {
  const pick = (key: string) => (SURVEY_OPTIONS[key].includes(String(body[key] || '')) ? String(body[key]) : '');
  const open = (key: string, max = 1500) => String(body[key] ?? '').replace(/[<>]/g, '').trim().slice(0, max);
  const answers = {
    q1: pick('q1'),
    q2: pick('q2'),
    q3: open('q3'),
    q4: (Array.isArray(body.q4) ? body.q4 : []).map(String).filter((v: string) => SURVEY_OPTIONS.q4.includes(v)),
    q4other: open('q4other', 200),
    q5: pick('q5'),
    q6: open('q6'),
    q7: (Array.isArray(body.q7) ? body.q7 : []).map(String).filter((v: string) => SURVEY_OPTIONS.q7.includes(v)),
    q7text: open('q7text'),
  };
  const filled = Object.values(answers).filter((v) => (Array.isArray(v) ? v.length : v)).length;
  if (filled < 2) throw new Error('Please answer a few questions first.');
  const email = String(body.email || '').trim().slice(0, 200);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('That email does not look right. Leave it empty if you prefer.');
  return { answers, email };
}
