// Local database (Node's built-in SQLite): shopper events, product details, settings, store token.
// No photos, measurements, gender or skin tones are ever stored here.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './gemini.ts';

const dir = process.env.VERCEL ? '/tmp' : join(ROOT, 'server', 'data');
mkdirSync(dir, { recursive: true });
export const db = new DatabaseSync(join(dir, 'agent.db'));
db.exec(`
  create table if not exists events (id integer primary key, ts integer, shop text, session text, grp text, source text, event text, page text, props text);
  create index if not exists events_session on events(session);
  create index if not exists events_shop on events(shop, ts);
  create table if not exists enrichment (handle text primary key, data text, status text, updated integer);
  create table if not exists settings (key text primary key, value text);
  create table if not exists tokens (shop text primary key, token text, scope text, obtained integer);
`);
// Visitor: a random browser ID, so the store can count people as well as visits.
if (!(db.prepare('pragma table_info(events)').all() as any[]).some((c) => c.name === 'visitor')) {
  db.exec('alter table events add column visitor text');
}
db.exec('create index if not exists events_visitor on events(visitor)');

export const safeJson = (text: unknown) => {
  try {
    return JSON.parse(String(text || '{}'));
  } catch {
    return {};
  }
};

const ALLOWED_EVENTS = new Set([
  'page_view', 'panel_open', 'badge_shown', 'advice_shown', 'tryon_start', 'tryon_done', 'tryon_fail',
  'match_request', 'match_shown', 'match_click', 'add_to_cart', 'outfit_build', 'question', 'answer',
  'exchange_start', 'exchange_book', 'profile_saved', 'profile_deleted', 'order', 'model_cost',
  // Added Dec 16: one-tap size, fit hints, looks, sharing, offers, support and fit feedback.
  'size_quick', 'hint_shown', 'nudge_shown', 'look_add', 'look_share', 'offer_apply', 'order_lookup', 'handoff', 'fit_feedback',
]);

type EventInput = { ts?: number; shop?: string; session?: string; visitor?: string; group?: string; source?: string; event?: string; page?: string; props?: unknown };

export function addEvent(e: EventInput) {
  if (!e.event || !ALLOWED_EVENTS.has(e.event) || !e.session) return false;
  const props = JSON.stringify(e.props || {}).slice(0, 4000);
  db.prepare('insert into events (ts, shop, session, visitor, grp, source, event, page, props) values (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
    Number(e.ts) || Date.now(),
    String(e.shop || 'unknown').slice(0, 120),
    String(e.session).slice(0, 80),
    e.visitor ? String(e.visitor).slice(0, 80) : null,
    e.group === 'holdout' ? 'holdout' : 'agent',
    String(e.source || '').slice(0, 20),
    e.event,
    String(e.page || '').slice(0, 300),
    props
  );
  return true;
}

// An order can change after it is placed (refunds), so each sync replaces the order's event.
export function saveOrderEvent(e: EventInput & { props: { orderId: string } }) {
  const existing = db.prepare("select id from events where event = 'order' and json_extract(props, '$.orderId') = ?").get(e.props.orderId);
  db.prepare("delete from events where event = 'order' and json_extract(props, '$.orderId') = ?").run(e.props.orderId);
  addEvent({ ...e, event: 'order' });
  return !existing;
}

export function getSetting<T>(key: string, fallback: T): T {
  const row = db.prepare('select value from settings where key = ?').get(key) as { value: string } | undefined;
  return row ? (safeJson(row.value) as T) : fallback;
}
export function setSetting(key: string, value: unknown) {
  db.prepare('insert into settings (key, value) values (?, ?) on conflict(key) do update set value = excluded.value').run(key, JSON.stringify(value));
}

export function getEnrichment(handles: string[]): Record<string, any> {
  const out: Record<string, any> = {};
  const stmt = db.prepare('select data, status from enrichment where handle = ?');
  for (const handle of handles) {
    const row = stmt.get(handle) as { data: string; status: string } | undefined;
    if (row) out[handle] = { ...safeJson(row.data), status: row.status };
  }
  return out;
}
export function allEnrichment(): Record<string, any> {
  const rows = db.prepare('select handle, data, status, updated from enrichment').all() as any[];
  return Object.fromEntries(rows.map((r) => [r.handle, { ...safeJson(r.data), status: r.status, updated: r.updated }]));
}
export function saveEnrichment(handle: string, data: unknown, status: 'draft' | 'approved') {
  db.prepare(
    'insert into enrichment (handle, data, status, updated) values (?, ?, ?, ?) on conflict(handle) do update set data = excluded.data, status = excluded.status, updated = excluded.updated'
  ).run(handle, JSON.stringify(data), status, Date.now());
}
export function setEnrichmentStatus(handle: string, status: 'draft' | 'approved') {
  db.prepare('update enrichment set status = ?, updated = ? where handle = ?').run(status, Date.now(), handle);
}

export function getStoredToken(shop: string) {
  return db.prepare('select token, scope, obtained from tokens where shop = ?').get(shop) as { token: string; scope: string; obtained: number } | undefined;
}
export function saveStoredToken(shop: string, token: string, scope: string) {
  db.prepare('insert into tokens (shop, token, scope, obtained) values (?, ?, ?, ?) on conflict(shop) do update set token = excluded.token, scope = excluded.scope, obtained = excluded.obtained').run(
    shop,
    token,
    scope,
    Date.now()
  );
}

// What buyers said about the fit after they bought: the learning loop behind fit hints and size advice.
// Counts per product of "too small", "just right" and "too big", from fit_feedback events.
export function fitFeedback(handles: string[] = [], shops: string[] = []): Record<string, { n: number; small: number; right: number; large: number }> {
  // Sample data never feeds a real store's hints or advice.
  const where: string[] = ["event = 'fit_feedback'", "shop != 'sample'"];
  const args: string[] = [];
  if (shops.length) {
    where.push(`shop in (${shops.map(() => '?').join(', ')})`);
    args.push(...shops);
  }
  const rows = db.prepare(`select props from events where ${where.join(' and ')}`).all(...args) as { props: string }[];
  const wanted = new Set(handles);
  const out: Record<string, { n: number; small: number; right: number; large: number }> = {};
  for (const row of rows) {
    const p = safeJson(row.props);
    if (!p.handle || (handles.length && !wanted.has(p.handle))) continue;
    const f = (out[p.handle] ||= { n: 0, small: 0, right: 0, large: 0 });
    if (p.verdict === 'small') f.small++;
    else if (p.verdict === 'right') f.right++;
    else if (p.verdict === 'large') f.large++;
    else continue;
    f.n++;
  }
  return out;
}

// Simple counters in the settings table, for example try-ons this month.
export const monthKey = (t = Date.now()) => new Date(t).toISOString().slice(0, 7);
export function bumpCounter(key: string, by = 1) {
  const next = getSetting<number>(key, 0) + by;
  setSetting(key, next);
  return next;
}

// Shopper research: answers to the questionnaire at /survey. No IP address and no cookie are kept;
// the email is optional and only for a follow-up call.
db.exec('create table if not exists survey (id integer primary key, ts integer, answers text, email text)');
export function addSurveyResponse(answers: Record<string, unknown>, email: string) {
  db.prepare('insert into survey (ts, answers, email) values (?, ?, ?)').run(Date.now(), JSON.stringify(answers), email || null);
}
export function listSurveyResponses() {
  const rows = db.prepare('select id, ts, answers, email from survey order by ts desc').all() as { id: number; ts: number; answers: string; email: string | null }[];
  return rows.map((r) => ({ id: r.id, ts: r.ts, email: r.email || '', ...safeJson(r.answers) }));
}
