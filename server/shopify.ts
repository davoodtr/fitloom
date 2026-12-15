// Shopify Admin API access for the seller side.
// First choice: the client credentials grant (a 24-hour token for a store in the app's organization).
// Backup: Shopify's standard sign-in (authorization code grant), which stores a long-lived token.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { getStoredToken, saveStoredToken } from './db.ts';

const API_VERSION = process.env.SHOPIFY_API_VERSION || '2026-10';
export const SCOPES =
  'read_products,write_products,read_inventory,write_inventory,read_locations,read_orders,read_themes,write_themes,read_publications,write_publications';

export function shopDomain() {
  const shop = (process.env.SHOPIFY_SHOP || '').trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (!shop) return '';
  return shop.includes('.') ? shop : `${shop}.myshopify.com`;
}
const clientId = () => process.env.SHOPIFY_CLIENT_ID || '';
const clientSecret = () => process.env.SHOPIFY_CLIENT_SECRET || '';

let shortToken: { token: string; expires: number } | null = null;

export async function accessToken(): Promise<string> {
  const shop = shopDomain();
  if (!shop) throw new Error('SHOPIFY_SHOP is missing in .env.');
  const stored = getStoredToken(shop);
  if (stored) return stored.token;
  if (shortToken && shortToken.expires > Date.now() + 60_000) return shortToken.token;
  if (!clientId() || !clientSecret()) throw new Error('SHOPIFY_CLIENT_ID or SHOPIFY_CLIENT_SECRET is missing in .env.');

  const res = await fetch(`https://${shop}/admin/oauth/access_token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
    body: new URLSearchParams({ grant_type: 'client_credentials', client_id: clientId(), client_secret: clientSecret() }),
  });
  const text = await res.text();
  let body: any = {};
  try {
    body = JSON.parse(text);
  } catch {
    body = { error: text.slice(0, 200) };
  }
  if (!res.ok || !body.access_token) {
    const message = body.error_description || body.errors || body.error || `status ${res.status}`;
    throw new Error(`Shopify did not give a token: ${typeof message === 'string' ? message : JSON.stringify(message)}`);
  }
  shortToken = { token: body.access_token, expires: Date.now() + (Number(body.expires_in) || 86_399) * 1000 };
  return shortToken.token;
}

export async function graphql<T = any>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
  const res = await fetch(`https://${shopDomain()}/admin/api/${API_VERSION}/graphql.json`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-shopify-access-token': await accessToken() },
    body: JSON.stringify({ query, variables }),
  });
  const body: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Shopify ${res.status}: ${JSON.stringify(body.errors || body).slice(0, 300)}`);
  if (body.errors?.length) throw new Error(`Shopify: ${body.errors.map((e: any) => e.message).join('; ').slice(0, 300)}`);
  return body.data as T;
}

// ---------- backup: Shopify's standard sign-in ----------
export function authorizeUrl(state: string, redirectUri: string) {
  const params = new URLSearchParams({ client_id: clientId(), scope: SCOPES, redirect_uri: redirectUri, state });
  return `https://${shopDomain()}/admin/oauth/authorize?${params}`;
}

export function verifyHmac(query: URLSearchParams) {
  const given = query.get('hmac') || '';
  const message = [...query.entries()]
    .filter(([key]) => key !== 'hmac' && key !== 'signature')
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join('&');
  const digest = createHmac('sha256', clientSecret()).update(message).digest('hex');
  return given.length === digest.length && timingSafeEqual(Buffer.from(given), Buffer.from(digest));
}

// Shopify admin session token (a JWT, HS256, signed with the app's client secret). App Bridge sends it
// from the app page inside Shopify admin: it proves a signed-in staff member of this store.
export function verifySessionToken(token: string) {
  const [head, body, signature] = String(token || '').split('.');
  if (!head || !body || !signature || !clientSecret()) return null;
  const expected = createHmac('sha256', clientSecret()).update(`${head}.${body}`).digest('base64url');
  if (expected.length !== signature.length || !timingSafeEqual(Buffer.from(expected), Buffer.from(signature))) return null;
  try {
    const header = JSON.parse(Buffer.from(head, 'base64url').toString('utf8'));
    const claims = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    const now = Math.floor(Date.now() / 1000);
    if (header.alg !== 'HS256' || claims.aud !== clientId()) return null;
    if (!(Number(claims.exp) > now - 5) || Number(claims.nbf) > now + 5) return null;
    const dest = new URL(String(claims.dest)).hostname;
    if (dest !== shopDomain() || !String(claims.iss || '').startsWith(`https://${dest}`)) return null;
    return claims as { sub: string; dest: string; sid?: string };
  } catch {
    return null;
  }
}
// The app's client ID is public: App Bridge needs it in the page.
export const appClientId = () => clientId();

export async function exchangeCode(code: string) {
  const res = await fetch(`https://${shopDomain()}/admin/oauth/access_token`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ client_id: clientId(), client_secret: clientSecret(), code }),
  });
  const body: any = await res.json().catch(() => ({}));
  if (!res.ok || !body.access_token) throw new Error(`Shopify sign-in failed: ${JSON.stringify(body).slice(0, 200)}`);
  saveStoredToken(shopDomain(), body.access_token, body.scope || '');
  return body.scope as string;
}

export async function connectionStatus() {
  if (!shopDomain()) return { connected: false, error: 'SHOPIFY_SHOP is missing in .env.' };
  try {
    const data = await graphql<{ shop: any }>('{ shop { name myshopifyDomain currencyCode primaryDomain { url } } }');
    return { connected: true, shop: data.shop, method: getStoredToken(shopDomain()) ? 'Shopify sign-in' : 'client credentials' };
  } catch (error) {
    return { connected: false, error: (error as Error).message };
  }
}
