// Seller-side actions on the store: product list, widget install, order sync for revenue proof.
import { graphql, shopDomain } from './shopify.ts';
import { allEnrichment, saveOrderEvent, setSetting } from './db.ts';

export async function listProducts() {
  const data = await graphql<any>(`{
    products(first: 250, sortKey: TITLE) {
      nodes { id handle title productType tags status totalInventory description(truncateAt: 800) priceRangeV2 { minVariantPrice { amount currencyCode } } options(first: 3) { name optionValues { name } } featuredMedia { preview { image { url } } } }
    }
  }`);
  const details = allEnrichment();
  return data.products.nodes.map((p: any) => ({
    id: p.id,
    handle: p.handle,
    title: p.title,
    type: p.productType,
    tags: p.tags || [],
    sizes: (p.options || []).find((o: any) => /size/i.test(o.name))?.optionValues?.map((v: any) => v.name) || [],
    status: p.status,
    stock: p.totalInventory,
    price: p.priceRangeV2?.minVariantPrice ? `${p.priceRangeV2.minVariantPrice.amount} ${p.priceRangeV2.minVariantPrice.currencyCode}` : '',
    description: p.description,
    image: p.featuredMedia?.preview?.image?.url || '',
    details: details[p.handle] || null,
  }));
}

async function mainTheme() {
  const data = await graphql<any>('{ themes(first: 5, roles: [MAIN]) { nodes { id name } } }');
  const theme = data.themes.nodes[0];
  if (!theme) throw new Error('No published theme found on the store.');
  return theme as { id: string; name: string };
}

async function readThemeFiles(themeId: string, filenames: string[]) {
  const data = await graphql<any>(
    `query($id: ID!, $files: [String!]) { theme(id: $id) { files(filenames: $files) { nodes { filename body { ... on OnlineStoreThemeFileBodyText { content } } } } } }`,
    { id: themeId, files: filenames }
  );
  return Object.fromEntries((data.theme.files.nodes || []).map((f: any) => [f.filename, f.body?.content ?? '']));
}

async function upsertThemeFiles(themeId: string, files: { filename: string; value: string }[]) {
  const data = await graphql<any>(
    `mutation($id: ID!, $files: [OnlineStoreThemeFilesUpsertFileInput!]!) {
      themeFilesUpsert(themeId: $id, files: $files) { upsertedThemeFiles { filename } userErrors { field message } }
    }`,
    { id: themeId, files: files.map((f) => ({ filename: f.filename, body: { type: 'TEXT', value: f.value } })) }
  );
  const errors = data.themeFilesUpsert.userErrors;
  if (errors?.length) throw new Error(errors.map((e: any) => e.message).join('; '));
}

const RENDER_TAG = "{% render 'fit-agent' %}";

export async function widgetStatus() {
  const theme = await mainTheme();
  const files = await readThemeFiles(theme.id, ['layout/theme.liquid', 'snippets/fit-agent.liquid']);
  const snippet = files['snippets/fit-agent.liquid'] || '';
  return {
    theme: theme.name,
    installed: String(files['layout/theme.liquid'] || '').includes(RENDER_TAG) && !!snippet,
    serverInSnippet: (snippet.match(/src="([^"]+)\/widget\.js/) || [])[1] || null,
  };
}

export async function installWidget(serverUrl: string) {
  const theme = await mainTheme();
  const files = await readThemeFiles(theme.id, ['layout/theme.liquid']);
  let layout = String(files['layout/theme.liquid'] || '');
  if (!layout) throw new Error('Could not read layout/theme.liquid.');
  if (!layout.includes(RENDER_TAG)) {
    if (!layout.includes('</body>')) throw new Error('The theme layout has no </body> tag.');
    layout = layout.replace('</body>', `  ${RENDER_TAG}\n</body>`);
  }
  const snippet = `{%- comment -%} Fit and try-on agent. Remove the render tag in theme.liquid to switch it off. {%- endcomment -%}\n<script src="${serverUrl}/widget.js" defer></script>\n`;
  await upsertThemeFiles(theme.id, [
    { filename: 'snippets/fit-agent.liquid', value: snippet },
    { filename: 'layout/theme.liquid', value: layout },
  ]);
  return widgetStatus();
}

export async function removeWidget() {
  const theme = await mainTheme();
  const files = await readThemeFiles(theme.id, ['layout/theme.liquid']);
  const layout = String(files['layout/theme.liquid'] || '').replace(`  ${RENDER_TAG}\n`, '').replace(RENDER_TAG, '');
  await upsertThemeFiles(theme.id, [{ filename: 'layout/theme.liquid', value: layout }]);
  return widgetStatus();
}

// Orders carry the cart tags the widget set, so revenue links back to each visit and group.
// Orders the agent's cart tags can link to a visit. Each sync refreshes refunds on known orders.
export async function syncOrders() {
  const data = await graphql<any>(`{
    orders(first: 250, sortKey: CREATED_AT, reverse: true) {
      nodes {
        id name createdAt
        subtotalPriceSet { shopMoney { amount currencyCode } }
        totalPriceSet { shopMoney { amount } }
        totalRefundedSet { shopMoney { amount } }
        customAttributes { key value }
        lineItems(first: 20) { nodes { quantity variantTitle product { handle } } }
      }
    }
  }`);
  let added = 0;
  let linked = 0;
  for (const order of data.orders.nodes) {
    const attrs = Object.fromEntries((order.customAttributes || []).map((a: any) => [a.key, a.value]));
    if (!attrs._fit_agent_session) continue;
    linked++;
    const money = order.subtotalPriceSet?.shopMoney || order.totalPriceSet.shopMoney;
    const isNew = saveOrderEvent({
      ts: Date.parse(order.createdAt),
      shop: shopDomain(),
      session: attrs._fit_agent_session,
      visitor: attrs._fit_agent_visitor || undefined,
      group: attrs._fit_agent_group,
      source: 'shopify',
      props: {
        orderId: order.id,
        name: order.name,
        // Order value: items after discounts, before shipping (and with tax where prices include it).
        value: Number(money.amount),
        total: Number(order.totalPriceSet.shopMoney.amount),
        currency: order.subtotalPriceSet?.shopMoney?.currencyCode || '',
        refunded: Number(order.totalRefundedSet?.shopMoney?.amount || 0),
        usedAgent: attrs._fit_agent_used === 'yes',
        items: (order.lineItems?.nodes || []).map((li: any) => ({ handle: li.product?.handle || '', size: li.variantTitle || '', qty: li.quantity })),
      },
    });
    if (isNew) added++;
  }
  setSetting('ordersSyncedAt', Date.now());
  return { checked: data.orders.nodes.length, linked, added };
}

// The store's web addresses and currency, so Insights counts only this store's own visits.
let storeCache: { hosts: string[]; currency: string; at: number } | null = null;
export async function storeInfo() {
  if (storeCache && Date.now() - storeCache.at < 10 * 60 * 1000) return storeCache;
  const hosts = [shopDomain()].filter(Boolean);
  let currency = 'GBP';
  try {
    const data = await graphql<any>('{ shop { currencyCode primaryDomain { host } } }');
    currency = data.shop.currencyCode || currency;
    if (data.shop.primaryDomain?.host) hosts.push(data.shop.primaryDomain.host);
  } catch {
    // Not connected: count the myshopify address only.
  }
  storeCache = { hosts: [...new Set(hosts)], currency, at: Date.now() };
  return storeCache;
}

// Product names and photos for the Insights tables.
let productCache: { map: Record<string, { title: string; image: string; type: string }>; at: number } | null = null;
export async function productMap() {
  if (productCache && Date.now() - productCache.at < 10 * 60 * 1000) return productCache.map;
  const map: Record<string, { title: string; image: string; type: string }> = {};
  for (const p of await listProducts()) map[p.handle] = { title: p.title, image: p.image, type: p.type };
  productCache = { map, at: Date.now() };
  return map;
}
