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
