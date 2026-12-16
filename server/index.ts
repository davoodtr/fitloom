// Agent server. Run: npm start
// Website: / (landing), /pricing, /roi, /privacy, /terms, /assets/*. Accounts: /signup, /login, /logout, /invite.
// Shopper side: /widget.js and /api/{tryon, advise, match, chat, tone, fit, order, events}.
// Seller side: /app pages (signed in), /admin pages (embedded in Shopify admin), /api/admin/*, /api/team/*,
// /api/account/*. Shopify sign-in: /auth/start and /auth/callback.
import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { DEFAULT_MODELS, MODELS, ROOT, calls, generateOnce, setModelChoice } from './gemini.ts';
import { CATALOGUE, PROVIDERS, estimateUsd, providerOf } from './model-catalogue.ts';
import { requestContext } from './context.ts';
import { tryOn } from './tryon.ts';
import { advise } from './advise.ts';
import { match } from './match.ts';
import { chat } from './chat.ts';
import { detectTone } from './tone.ts';
import { addEvent, getSetting, setSetting } from './db.ts';
import { insights, visitList } from './insights.ts';
import { renderPage } from './pages.ts';
import { appClientId, authorizeUrl, connectionStatus, exchangeCode, shopDomain, verifyHmac, verifySessionToken } from './shopify.ts';
import { installWidget, listProducts, productMap, removeWidget, storeInfo, syncOrders, widgetStatus } from './store-admin.ts';
import { usdTo } from './fx.ts';
import { approveDetails, enrichProducts } from './enrich.ts';
import {
  GROUPS, addCorrection, checkTryonCap, countTryon, fitHint, getControls, getCorrections, getSizeCharts, isLaunched, readChartImage,
  removeCorrection, saveControls, saveSizeChart, tryonsThisMonth,
} from './controls.ts';
import { orderStatus } from './support.ts';
import { addSurveyResponse, allEnrichment, listSurveyResponses } from './db.ts';
import { cleanSurvey } from './controls.ts';
import {
  atLeast, changeRole, createInvite, normEmail, passwordMatches, passwordProblem, readSession, removeMember, revokeInvite, setName,
  sessionCookie, setPassword, startSession, storeWorkspace, switchWorkspace, team, validEmail, workspacesFor,
} from './auth.ts';
import type { Role, User, Workspace } from './auth.ts';
import {
  handleInvite, handleLogin, handleLogout, handleSignup, invitePage, isSecure, loginPage, sameOrigin, sendResult, signupPage,
} from './account.ts';

const PORT = Number(process.env.PORT || 8787);
// The monthly try-on cap is checked before the image model runs, and only finished try-ons count.
const tryOnCapped = async (body: any) => {
  checkTryonCap();
  const out = await tryOn(body);
  countTryon();
  return out;
};
const agentRoutes: Record<string, (body: any) => Promise<unknown>> = {
  tryon: tryOnCapped, advise, match, chat, tone: detectTone, fit: async (body) => fitHint(body), order: orderStatus,
};
const signInStates = new Set<string>();

function baseUrl(req: IncomingMessage) {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/$/, '');
  const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0];
  return `${proto}://${req.headers['x-forwarded-host'] || req.headers.host}`;
}

function send(res: ServerResponse, status: number, data: unknown, type = 'application/json', extra: Record<string, string> = {}) {
  res.writeHead(status, {
    'content-type': type,
    'access-control-allow-origin': '*',
    'access-control-allow-headers': 'content-type',
    'access-control-allow-methods': 'GET,POST,OPTIONS',
    'access-control-allow-private-network': 'true',
    ...extra,
  });
  res.end(type === 'application/json' ? JSON.stringify(data) : String(data ?? ''));
}

async function readBody(req: IncomingMessage) {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 25_000_000) throw new Error('The request is too large.');
    chunks.push(chunk as Buffer);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

// A request through the public address (a tunnel or a host) carries forwarding headers.
function isRemote(req: IncomingMessage) {
  // LOCAL_OPEN=0 makes this machine behave like the public site (for testing sign-in locally).
  if (process.env.LOCAL_OPEN === '0') return true;
  const h = req.headers;
  if (h['cf-ray'] || h['cf-connecting-ip'] || h['x-forwarded-for'] || h['x-forwarded-host']) return true;
  const host = String(h.host || '').replace(/:\d+$/, '');
  return !['localhost', '127.0.0.1', '[::1]'].includes(host);
}
const passwordOk = (auth: string) =>
  !!process.env.ADMIN_PASSWORD && auth.startsWith('Basic ') && Buffer.from(auth.slice(6), 'base64').toString().split(':').slice(1).join(':') === process.env.ADMIN_PASSWORD;

// Who is asking: this Mac (development), Shopify admin (session token), ADMIN_PASSWORD, or a signed-in user.
type Access = { kind: 'local' | 'shopify' | 'password' | 'user'; role: Role; shop: string | null; user?: User; workspace?: Workspace };
function access(req: IncomingMessage): Access | null {
  if (!isRemote(req)) return { kind: 'local', role: 'owner', shop: shopDomain() };
  const auth = String(req.headers.authorization || '');
  if (auth.startsWith('Bearer ')) {
    const claims = verifySessionToken(auth.slice(7));
    if (claims) return { kind: 'shopify', role: 'admin', shop: new URL(claims.dest).hostname };
  }
  if (passwordOk(auth)) return { kind: 'password', role: 'owner', shop: shopDomain() };
  const session = readSession(req);
  if (session) return { kind: 'user', role: session.role, shop: session.workspace.shop, user: session.user, workspace: session.workspace };
  return null;
}
// The store's data belongs to the workspace connected to this store.
const hasStore = (a: Access | null) => !!a && !!a.shop && a.shop === shopDomain();
function me(a: Access) {
  return {
    kind: a.kind,
    role: a.role,
    storeConnected: hasStore(a),
    user: a.user ? { name: a.user.name, email: a.user.email } : null,
    workspace: a.workspace ? { id: a.workspace.id, name: a.workspace.name } : null,
    workspaces: a.user ? workspacesFor(a.user.id).map((w) => ({ id: w.id, name: w.name })) : [],
  };
}

// Through the public address anyone can reach the shopper routes, so each address gets an hourly limit
// and calls must name this store, to keep the model bill safe.
const HOURLY_LIMIT: Record<string, number> = { tryon: 30, tone: 30, advise: 300, match: 200, chat: 200, fit: 1000, order: 20, survey: 10 };
const hits = new Map<string, number[]>();
function overLimit(req: IncomingMessage, route: string) {
  const address = String(req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  const key = `${route}|${address}`;
  const now = Date.now();
  const recent = (hits.get(key) || []).filter((t) => now - t < 60 * 60 * 1000);
  const over = recent.length >= (HOURLY_LIMIT[route] ?? 100);
  if (!over) recent.push(now);
  hits.set(key, recent);
  return over;
}

// The website's pages and files (server/web). Assets are cached for a day.
const WEB = join(ROOT, 'server', 'web');
const SITE: Record<string, string> = { '/': 'index.html', '/pricing': 'pricing.html', '/roi': 'roi.html', '/privacy': 'privacy.html', '/terms': 'terms.html', '/survey': 'survey.html' };
const TYPES: Record<string, string> = {
  html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp', woff2: 'font/woff2',
  jpg: 'image/jpeg', ico: 'image/x-icon', mp4: 'video/mp4', webm: 'video/webm', js: 'application/javascript; charset=utf-8',
};
function sendFile(res: ServerResponse, file: string, maxAge: number) {
  const type = TYPES[file.split('.').pop()?.toLowerCase() || ''];
  if (!type || !existsSync(file)) return send(res, 404, 'Not found', 'text/plain');
  res.writeHead(200, {
    'content-type': type,
    'cache-control': `public, max-age=${maxAge}`,
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'strict-origin-when-cross-origin',
    ...(type.startsWith('text/html') ? { 'x-frame-options': 'DENY' } : {}),
  });
  res.end(readFileSync(file));
}

// The widget calls back the address it was loaded from, so a store can load it from any of our names
// (www.fitloom.live, or the server's IP-based sslip.io name where a network blocks the new domain).
// Caddy only passes requests for our own names, so the Host header is always one of them.
function requestOrigin(req: IncomingMessage) {
  const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0];
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '');
  return host ? `${proto}://${host}` : baseUrl(req);
}

function widgetScript(req: IncomingMessage) {
  // The merchant's controls travel with the script, so a change reaches the store within the cache time.
  const c = getControls();
  const controls = {
    launcherText: c.launcherText, copyTestB: c.copyTestB, position: c.position, tryonOff: c.tryonOff, hidden: c.hidden,
    collectionButtons: c.collectionButtons, offerCode: c.offerCode, offerText: c.offerText, klaviyo: c.klaviyo, contactUrl: c.contactUrl,
  };
  const config = { server: requestOrigin(req), holdoutPercent: getSetting('holdoutPercent', 10), live: isLaunched(), controls };
  return [
    `window.__FIT_AGENT_CONFIG__ = ${JSON.stringify(config)};`,
    readFileSync(join(ROOT, 'widget', 'env-storefront.js'), 'utf8'),
    readFileSync(join(ROOT, 'extension', 'core.js'), 'utf8'),
  ].join('\n');
}

async function accountApi(path: string, a: Access, req: IncomingMessage, res: ServerResponse) {
  if (req.method === 'GET' && path === 'me') return send(res, 200, me(a));
  if (a.kind !== 'user' || !a.user || !a.workspace) return send(res, 403, { error: 'Log in to fitloom.live to manage the team and your account.' });
  if (req.method === 'GET' && path === 'team') return send(res, 200, { ...team(a.workspace.id), you: a.user.id, role: a.role });
  if (req.method !== 'POST') return send(res, 404, { error: 'Not found' });
  const body = await readBody(req);
  const role = String(body.role || '') as Role;
  switch (path) {
    case 'account/name':
      if (!String(body.name || '').trim()) return send(res, 400, { error: 'Enter your name.' });
      setName(a.user.id, body.name);
      return send(res, 200, { ok: true });
    case 'account/password': {
      if (!passwordMatches(a.user.id, String(body.current || ''))) return send(res, 400, { error: 'Your current password is not right.' });
      const problem = passwordProblem(String(body.next || ''));
      if (problem) return send(res, 400, { error: problem });
      setPassword(a.user.id, String(body.next));
      // Changing the password signs out every session, so start a fresh one here.
      return send(res, 200, { ok: true }, 'application/json', { 'set-cookie': sessionCookie(startSession(a.user.id, a.workspace.id), isSecure(req)) });
    }
    case 'account/workspace':
      return switchWorkspace(req, Number(body.id)) ? send(res, 200, { ok: true }) : send(res, 403, { error: 'You are not in that workspace.' });
    case 'team/invite': {
      const email = normEmail(body.email);
      if (!validEmail(email)) return send(res, 400, { error: 'Enter a valid email address.' });
      if (!['owner', 'admin', 'viewer'].includes(role)) return send(res, 400, { error: 'Choose a role.' });
      if (!atLeast(a.role, 'admin') || (role === 'owner' && a.role !== 'owner')) return send(res, 403, { error: 'Your role cannot give that access.' });
      const token = createInvite(a.workspace.id, email, role, a.user.id);
      return send(res, 200, { link: `${baseUrl(req)}/invite?token=${token}`, expiresDays: 7 });
    }
    case 'team/role':
      if (a.role !== 'owner') return send(res, 403, { error: 'Only an owner can change roles.' });
      if (!['owner', 'admin', 'viewer'].includes(role)) return send(res, 400, { error: 'Choose a role.' });
      return sendProblem(res, changeRole(a.workspace.id, Number(body.userId), role));
    case 'team/remove':
      if (a.role !== 'owner' && Number(body.userId) !== a.user.id) return send(res, 403, { error: 'Only an owner can remove people.' });
      return sendProblem(res, removeMember(a.workspace.id, Number(body.userId)));
    case 'team/revoke':
      if (!atLeast(a.role, 'admin')) return send(res, 403, { error: 'Your role cannot cancel invites.' });
      revokeInvite(a.workspace.id, String(body.id || ''));
      return send(res, 200, { ok: true });
    default:
      return send(res, 404, { error: 'Not found' });
  }
}
// The model choice saved from the seller pages applies from start-up. A model counts only while its provider has a key.
const hasKey = (id: string) => !!process.env[PROVIDERS[providerOf(id)]?.keyName || ''];
setModelChoice(Object.fromEntries(Object.entries(getSetting<Record<string, string>>('models', {})).filter(([, id]) => hasKey(id))));
const modelsView = () => ({
  current: { text: MODELS.text, image: MODELS.image },
  defaults: DEFAULT_MODELS,
  providers: Object.entries(PROVIDERS).map(([id, p]) => ({ id, name: p.name, keyName: p.keyName, keyPage: p.keyPage, hasKey: !!process.env[p.keyName] })),
  models: CATALOGUE.map((m) => ({ ...m, provider: providerOf(m.id), providerName: PROVIDERS[providerOf(m.id)]?.name || providerOf(m.id), hasKey: hasKey(m.id), estimateUsd: estimateUsd(m) })),
});
// Example figures until the merchant saves their own: gross margin, cost to handle one return, Fitloom plan fee per month.
const ROI_EXAMPLE = { marginPct: 60, returnCost: 10, planFee: 0, saved: false };
const roiSettings = () => ({ ...ROI_EXAMPLE, ...getSetting('roi', {}) });
const sendProblem = (res: ServerResponse, problem: string) => (problem ? send(res, 400, { error: problem }) : send(res, 200, { ok: true }));

// The seller's home: setup progress, what is live, and a weekly summary from the last 7 days.
async function homeView(req: IncomingMessage) {
  const connection = await connectionStatus();
  const widget = connection.connected ? await widgetStatus().catch(() => null) : null;
  const products = connection.connected ? await listProducts().catch(() => []) : [];
  const details = products.filter((p: any) => p.details).length;
  const approved = products.filter((p: any) => p.details?.status === 'approved').length;
  const charts = await sizeChartView().catch(() => null);
  const store = await storeInfo();
  const domain = connection.connected ? String(connection.shop?.primaryDomain?.url || `https://${shopDomain()}`) : '';
  const previewProduct = products.find((p: any) => p.details?.status === 'approved' && p.stock > 0) || products[0];
  const week = insights({ sample: false, days: 7, hosts: store.hosts, currency: store.currency, products: await productMap().catch(() => ({})) });
  return {
    connection: { connected: connection.connected, shop: connection.connected ? connection.shop.name : null },
    widget,
    products: { total: products.length, details, approved },
    charts: charts ? { needed: charts.sections.length, done: charts.sections.filter((s: any) => s.hasChart).length, noGuide: charts.noGuide.length } : null,
    live: isLaunched(),
    holdoutPercent: getSetting('holdoutPercent', 10),
    guideDismissed: getSetting('guideDismissed', false),
    chartsOnPages: getSetting('chartsOnPages', false),
    preview: previewProduct ? { url: `${domain.replace(/\/$/, '')}/products/${previewProduct.handle}?fit_agent=on`, title: previewProduct.title } : null,
    tryonsThisMonth: tryonsThisMonth(),
    tryonCap: getControls().tryonCap,
    corrections: getCorrections().length,
    week: {
      visitors: week.usage.visitors,
      usedVisitors: week.usage.usedVisitors,
      checks: week.sizes.checks,
      tryons: week.usage.tryon.finished,
      ordersAfterUse: week.users.used.orders,
      soldOut: week.sizes.soldOut.slice(0, 3),
      unsure: week.sizes.lowConfidence.slice(0, 3),
      passedOn: week.questions.passedOn.slice(0, 3),
      noGuide: week.sizes.noGuide.slice(0, 3),
      fitFeedback: week.fit.products.slice(0, 3),
      currency: week.currency,
    },
  };
}

// Size charts by section and category, from the approved catalogue details, and the product pages
// where shoppers checked a size but the page showed no size guide.
async function sizeChartView() {
  const charts = getSizeCharts();
  const details = allEnrichment();
  const PLURAL: Record<string, string> = { top: 'tops', bottom: 'trousers, jeans and skirts', dress: 'dresses', jumpsuit: 'jumpsuits and dungarees', outerwear: 'jackets and coats', shoes: 'shoes' };
  const label = (cut: string, category: string) => `${cut === 'womenswear' ? "Women's" : cut === 'menswear' ? "Men's" : cut === 'unisex' ? 'Unisex' : 'Other'} ${PLURAL[category] || category}`;
  const sections: Record<string, { key: string; label: string; count: number; examples: string[]; hasChart: boolean; chart: string }> = {};
  for (const [handle, d] of Object.entries(details)) {
    if (!d.category || ['accessory', 'other'].includes(d.category)) continue;
    const key = `${d.cut || 'unknown'}:${d.category}`;
    const s = (sections[key] ||= { key, label: label(d.cut, d.category), count: 0, examples: [], hasChart: !!charts[key], chart: charts[key]?.text || '' });
    s.count++;
    if (s.examples.length < 2) s.examples.push(handle);
  }
  const store = await storeInfo();
  const week = insights({ sample: false, days: 90, hosts: store.hosts, currency: store.currency, products: await productMap().catch(() => ({})) });
  return { sections: Object.values(sections).sort((a, b) => b.count - a.count), noGuide: week.sizes.noGuide };
}

async function sellerApi(path: string, req: IncomingMessage, res: ServerResponse, url: URL) {
  const sample = url.searchParams.get('sample') === '1';
  const a = access(req);
  if (!a) return send(res, 401, { error: 'Log in to see this.' });
  // A signed-in user's form or script must come from this site.
  if (a.kind === 'user' && req.method === 'POST' && !sameOrigin(req)) return send(res, 403, { error: 'This request did not come from Fitloom.' });
  if (path === 'me' || path === 'team' || path.startsWith('team/') || path.startsWith('account/')) return await accountApi(path, a, req, res);
  const sampleRead = sample && req.method === 'GET' && (path === 'insights' || path === 'sessions');
  if (!sampleRead && !hasStore(a)) return send(res, 403, { error: 'Connect your Shopify store to see this. Sample data is on the Insights page.', code: 'no_store' });
  if (req.method === 'POST' && !atLeast(a.role, 'admin')) return send(res, 403, { error: 'Your role can view reports but not change settings.' });
  if (req.method === 'GET' && path === 'log') {
    return send(res, 200, { count: calls.length, totalUsd: calls.reduce((s, c) => s + c.costUsd, 0), calls: calls.slice(-100).reverse() });
  }
  if (req.method === 'GET' && path === 'insights') {
    const store = await storeInfo();
    // Orders arrive from Shopify: refresh them at most every 5 minutes when the page loads.
    if (!sample && Date.now() - getSetting('ordersSyncedAt', 0) > 5 * 60 * 1000) await syncOrders().catch(() => null);
    const products = await productMap().catch(() => ({}));
    const days = Number(url.searchParams.get('days') ?? 30);
    const data = insights({ sample, days: Number.isFinite(days) ? days : 30, hosts: store.hosts, currency: store.currency, products });
    return send(res, 200, { ...data, fx: await usdTo(data.currency), roi: roiSettings() });
  }
  if (req.method === 'GET' && path === 'sessions') return send(res, 200, visitList(sample, (await storeInfo()).hosts));
  if (req.method === 'GET' && path === 'admin/status') {
    const connection = await connectionStatus();
    const widget = connection.connected ? await widgetStatus().catch(() => null) : null;
    return send(res, 200, {
      connection,
      widget,
      publicUrl: baseUrl(req),
      settings: { holdoutPercent: getSetting('holdoutPercent', 10) },
      canSignIn: !!(shopDomain() && process.env.SHOPIFY_CLIENT_ID && process.env.SHOPIFY_CLIENT_SECRET),
    });
  }
  if (req.method === 'GET' && path === 'admin/products') return send(res, 200, await listProducts());
  if (req.method === 'GET' && path === 'admin/models') return send(res, 200, modelsView());
  if (req.method === 'GET' && path === 'admin/home') return send(res, 200, await homeView(req));
  if (req.method === 'GET' && path === 'admin/controls') return send(res, 200, { controls: getControls(), groups: GROUPS, tryonsThisMonth: tryonsThisMonth() });
  if (req.method === 'GET' && path === 'admin/corrections') return send(res, 200, getCorrections());
  if (req.method === 'GET' && path === 'admin/size-charts') return send(res, 200, await sizeChartView());
  if (req.method === 'GET' && path === 'admin/survey') return send(res, 200, listSurveyResponses());
  if (req.method !== 'POST') return send(res, 404, { error: 'Not found' });

  const body = await readBody(req);
  switch (path) {
    case 'admin/enrich': {
      const products = await listProducts();
      // refresh: re-read products whose details were made before the agent knew about the cut.
      const todo = products.filter((p: any) => !p.details || (body.refresh && !p.details.cut)).slice(0, Math.min(20, Number(body.count) || 20));
      const results = await enrichProducts(todo);
      return send(res, 200, { done: results.filter((r) => r.ok).length, results });
    }
    case 'admin/approve': {
      const products = await listProducts();
      const items = products.filter((p: any) => p.details?.status === 'draft').map((p: any) => ({ handle: p.handle, id: p.id }));
      return send(res, 200, await approveDetails(items));
    }
    case 'admin/widget/install':
      return send(res, 200, await installWidget(baseUrl(req)));
    case 'admin/widget/remove':
      return send(res, 200, await removeWidget());
    case 'admin/settings':
      setSetting('holdoutPercent', Math.max(0, Math.min(50, Number(body.holdoutPercent) || 0)));
      return send(res, 200, { ok: true });
    case 'admin/models': {
      // Switch the text or the try-on model. An empty value goes back to the default.
      const next: Record<string, string> = { ...getSetting<Record<string, string>>('models', {}) };
      for (const kind of ['text', 'image'] as const) {
        const id = body[kind];
        if (id === undefined) continue;
        if (!id) {
          delete next[kind];
          continue;
        }
        const entry = CATALOGUE.find((m) => m.id === id && m.kind === kind);
        if (!entry) return send(res, 400, { error: `Unknown ${kind} model.` });
        if (!hasKey(id)) return send(res, 400, { error: `Add ${PROVIDERS[providerOf(id)].keyName} to the server's .env file first.` });
        next[kind] = id;
      }
      setSetting('models', next);
      setModelChoice(next);
      return send(res, 200, { ok: true, ...modelsView() });
    }
    case 'admin/models/test': {
      // A tiny text call (a fraction of a cent) proves that the key and the model answer.
      const id = String(body.id || '');
      const entry = CATALOGUE.find((m) => m.id === id && m.kind === 'text');
      if (!entry) return send(res, 400, { error: 'Only text models have a test call.' });
      if (!hasKey(id)) return send(res, 400, { error: `Add ${PROVIDERS[providerOf(id)].keyName} to the server's .env file first.` });
      try {
        const out = await generateOnce('model test', id, [{ text: 'Reply with this JSON only: {"ok": true}' }], { json: true, temperature: 0 });
        return send(res, 200, { ok: true, reply: out.text.slice(0, 80), ms: out.ms, costUsd: out.costUsd });
      } catch (e) {
        return send(res, 200, { ok: false, error: (e as Error).message.slice(0, 200) });
      }
    }
    case 'admin/roi': {
      // The merchant's own figures for the return on investment. Shares are percentages.
      const clamp = (x: unknown, max: number) => Math.max(0, Math.min(max, Number(x) || 0));
      setSetting('roi', { marginPct: clamp(body.marginPct, 100), returnCost: clamp(body.returnCost, 1000), planFee: clamp(body.planFee, 100000), saved: true });
      return send(res, 200, { ok: true, roi: roiSettings() });
    }
    case 'admin/sync-orders':
      return send(res, 200, await syncOrders());
    case 'admin/controls':
      return send(res, 200, { ok: true, controls: saveControls(body) });
    case 'admin/launch':
      // Launch: every shopper sees Fitloom, and 1 visitor in 10 forms the comparison group. Pause: staff preview only.
      setSetting('launched', !!body.live);
      if (body.live && !getSetting('holdoutPercent', 10)) setSetting('holdoutPercent', 10);
      return send(res, 200, { ok: true, live: isLaunched() });
    case 'admin/guide':
      if ('dismissed' in body) setSetting('guideDismissed', !!body.dismissed);
      if ('chartsOnPages' in body) setSetting('chartsOnPages', !!body.chartsOnPages);
      return send(res, 200, { ok: true });
    case 'admin/test-chat': {
      const products = await listProducts();
      const p = products.find((x: any) => x.handle === body.handle) || products[0];
      if (!p) return send(res, 400, { error: 'The store has no products yet.' });
      const product = { handle: p.handle, title: p.title, type: p.type, tags: p.tags, sizes: p.sizes, description: String(p.description || '').slice(0, 1200), stock: p.stock, price: p.price };
      const out = await requestContext.run({ shop: 'admin-test' }, () => chat({ messages: body.messages, page: { kind: 'product', store: 'staff test', product } }));
      return send(res, 200, { ...out, product: { handle: p.handle, title: p.title } });
    }
    case 'admin/correction':
      return send(res, 200, addCorrection(body.q, body.a));
    case 'admin/correction/delete':
      return send(res, 200, removeCorrection(body.id));
    case 'admin/size-chart':
      saveSizeChart(body.key, body.chart);
      return send(res, 200, await sizeChartView());
    case 'admin/size-chart/read':
      return send(res, 200, await readChartImage(body.image));
    default:
      return send(res, 404, { error: 'Not found' });
  }
}

createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host}`);
  const path = url.pathname;
  const started = Date.now();
  try {
    if (req.method === 'OPTIONS') return send(res, 204, '', 'text/plain');
    if (req.method === 'GET' && path === '/health') return send(res, 200, { ok: true, models: MODELS });
    if (req.method === 'GET' && path === '/widget.js') {
      // Five minutes of browser cache keeps product pages fast; settings changes arrive within that time.
      return send(res, 200, widgetScript(req), 'application/javascript; charset=utf-8', { 'cache-control': 'public, max-age=300' });
    }
    // The shopper questionnaire: open to anyone, with an hourly limit per address.
    if (req.method === 'POST' && path === '/api/survey') {
      if (isRemote(req) && overLimit(req, 'survey')) return send(res, 429, { error: 'Thank you, I already have your answers.' });
      try {
        const { answers, email } = cleanSurvey(await readBody(req));
        addSurveyResponse(answers, email);
        return send(res, 200, { ok: true });
      } catch (e) {
        return send(res, 400, { error: (e as Error).message });
      }
    }
    if (req.method === 'POST' && path === '/api/events') {
      const ok = addEvent(await readBody(req));
      return send(res, 200, { ok });
    }

    const agentRoute = path.match(/^\/api\/(\w+)$/)?.[1];
    if (req.method === 'POST' && agentRoute && agentRoutes[agentRoute]) {
      const body = await readBody(req);
      if (isRemote(req)) {
        if (!(await storeInfo()).hosts.includes(String(body._shop || ''))) return send(res, 403, { error: 'This agent serves its own store only.' });
        if (overLimit(req, agentRoute)) return send(res, 429, { error: 'Too many requests from this address. Try again in an hour.' });
      }
      const out = await requestContext.run({ shop: body._shop, session: body._session }, () => agentRoutes[agentRoute](body));
      console.log(`${new Date().toLocaleTimeString()}  ${agentRoute}  ok  ${((Date.now() - started) / 1000).toFixed(1)}s`);
      return send(res, 200, out);
    }

    // Shopify sign-in (backup when the client credentials grant is not allowed for the store).
    if (path === '/auth/start') {
      const state = randomBytes(16).toString('hex');
      signInStates.add(state);
      return send(res, 302, '', 'text/plain', { location: authorizeUrl(state, `${baseUrl(req)}/auth/callback`) });
    }
    if (path === '/auth/callback') {
      const q = url.searchParams;
      if (!signInStates.has(q.get('state') || '') || !verifyHmac(q)) return send(res, 400, 'Sign-in check failed. Start again from Setup.', 'text/plain');
      signInStates.delete(q.get('state') || '');
      await exchangeCode(q.get('code') || '');
      return send(res, 302, '', 'text/plain', { location: '/app/setup' });
    }

    // ---------- the website ----------
    if (req.method === 'GET' && SITE[path]) return sendFile(res, join(WEB, SITE[path]), 300);
    if (req.method === 'GET' && /^\/assets\/[a-z0-9][a-z0-9._-]*$/i.test(path)) return sendFile(res, join(WEB, 'assets', path.slice(8)), 86400);
    if (req.method === 'GET' && path === '/robots.txt') {
      return send(res, 200, `User-agent: *\nDisallow: /app\nDisallow: /admin\nDisallow: /api\nDisallow: /invite\nSitemap: ${baseUrl(req)}/sitemap.xml\n`, 'text/plain');
    }
    if (req.method === 'GET' && path === '/sitemap.xml') {
      const urls = ['/', '/pricing', '/roi', '/privacy', '/terms'].map((u) => `<url><loc>${baseUrl(req)}${u}</loc></url>`).join('');
      return send(res, 200, `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`, 'application/xml');
    }

    // ---------- accounts ----------
    if (path === '/signup' || path === '/login' || path === '/logout' || path === '/invite') {
      if (req.method === 'POST' && !sameOrigin(req)) return sendResult(res, { status: 403, html: 'This form did not come from Fitloom.' });
      if (req.method === 'POST') {
        const handler = { '/signup': handleSignup, '/login': handleLogin, '/logout': handleLogout, '/invite': handleInvite }[path]!;
        return sendResult(res, await handler(req));
      }
      if (path === '/invite') return sendResult(res, { status: 200, html: invitePage(url.searchParams.get('token') || '', req) });
      if (path === '/logout') return sendResult(res, { status: 303, headers: { location: '/' } });
      if (readSession(req)) return sendResult(res, { status: 303, headers: { location: '/app' } });
      return sendResult(res, { status: 200, html: path === '/signup' ? signupPage() : loginPage('', url.searchParams.get('next') || '/app') });
    }

    // ---------- seller pages ----------
    // /app: the dashboard for signed-in users. /admin: the same pages inside Shopify admin.
    if (req.method === 'GET' && (path === '/app' || path.startsWith('/app/') || path === '/admin' || path.startsWith('/admin/'))) {
      const inAdmin = path === '/admin' || path.startsWith('/admin/');
      const name = path.replace(/^\/(app|admin)\/?/, '') || 'home';
      const embedded = inAdmin && (url.searchParams.get('embedded') === '1' || url.searchParams.has('host') || req.headers['sec-fetch-dest'] === 'iframe');
      if (inAdmin && !embedded) return send(res, 302, '', 'text/plain', { location: `/app${name === 'home' ? '' : `/${name}`}${url.search}` });
      let who: ReturnType<typeof me> | undefined;
      if (!embedded) {
        const a = access(req);
        if (!a) return send(res, 302, '', 'text/plain', { location: `/login?next=${encodeURIComponent(path + url.search)}` });
        who = me(a);
        // A workspace without a store sees the sample data until the store is connected.
        if (!who.storeConnected && (name === 'insights' || name === 'conversations') && url.searchParams.get('sample') !== '1') {
          const q = new URLSearchParams(url.search);
          q.set('sample', '1');
          return send(res, 302, '', 'text/plain', { location: `${path}?${q}` });
        }
      }
      const html = renderPage(name, { embedded, apiKey: appClientId(), base: embedded ? '/admin' : '/app', me: who });
      // Only this store's admin may show the pages in a frame; the standalone app may not be framed at all.
      const frame = embedded ? `frame-ancestors ${shopDomain() ? `https://${shopDomain()} ` : ''}https://admin.shopify.com;` : "frame-ancestors 'none';";
      return html
        ? send(res, 200, html, 'text/html; charset=utf-8', { 'content-security-policy': frame, 'cache-control': 'no-store' })
        : send(res, 404, 'Not found', 'text/plain');
    }
    if (path.startsWith('/api/')) return await sellerApi(path.slice(5), req, res, url);
    send(res, 404, { error: 'Not found' });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.log(`${new Date().toLocaleTimeString()}  ${path}  error  ${message}`);
    send(res, 500, { error: message });
  }
}).listen(PORT, () => {
  // The connected store has its own workspace; its owner joins it with server/scripts/grant-access.ts.
  if (shopDomain()) storeWorkspace(shopDomain());
  console.log(`Agent server: http://localhost:${PORT}  (text ${MODELS.text}, image ${MODELS.image})`);
  console.log(`Website: http://localhost:${PORT}/  Dashboard: http://localhost:${PORT}/app`);
});
