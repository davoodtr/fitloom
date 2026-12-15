// Loads real products (titles, photos, sizes, colours, prices) from a public Shopify catalogue into
// the demo store, with stock levels, and publishes them to the online store.
// Usage: node server/scripts/import-products.ts lucyandyak.com 60 "Demo Store"
//        node server/scripts/import-products.ts theme-horizon-demo.myshopify.com 24 "Demo Store" "^Mens Apparel"
// The optional last argument keeps only source product types that match it.
// Keep the demo store password-protected: the product content belongs to the source brand.
import { graphql, shopDomain } from '../shopify.ts';

const SOURCE = process.argv[2] || 'lucyandyak.com';
const COUNT = Number(process.argv[3] || 60);
const VENDOR = process.argv[4] || 'Demo Store';
const ONLY = process.argv[5] ? new RegExp(process.argv[5], 'i') : null;
const WANTED =
  /^(tops|tees|t-shirts|long sleeve t-shirts|sweatshirts|hoodies|shirts|polo shirts|blouses|trousers|chinos|jeans|joggers|dungarees|dresses|jumpsuits|skirts|shorts|jackets|coats|fleeces|knitwear|jumpers|cardigans)$/i;

// Some catalogues use type paths such as "Mens Apparel : Tees : SS Tees". The demo store gets a plain
// type such as "Men's T-Shirts", so shoppers, the agent and the catalogue details all read the section.
function cleanType(type: string, title: string) {
  if (!type.includes(' : ')) return type;
  const parts = type.split(' : ').map((s) => s.trim());
  const section = /^mens/i.test(parts[0]) ? "Men's " : /^womens/i.test(parts[0]) ? "Women's " : '';
  const path = parts.slice(1).join(' / ').toLowerCase();
  const kind = /jacket/i.test(title) ? 'Jackets'
    : /coats/.test(path) ? 'Coats'
    : /jackets/.test(path) ? 'Jackets'
    : /denim bottoms/.test(path) ? 'Jeans'
    : /chinos/.test(path) ? 'Chinos'
    : /sweatpants/.test(path) ? 'Joggers'
    : /trousers|pants/.test(path) ? 'Trousers'
    : /cardigans/.test(path) ? 'Cardigans'
    : /sweaters/.test(path) ? 'Jumpers'
    : /hoodies/.test(path) ? 'Hoodies'
    : /sweatshirts/.test(path) ? 'Sweatshirts'
    : /polos/.test(path) ? 'Polo Shirts'
    : /ls tees/.test(path) ? 'Long Sleeve T-Shirts'
    : /tees/.test(path) ? 'T-Shirts'
    : /shirts|denim tops/.test(path) ? 'Shirts'
    : '';
  return kind ? section + kind : '';
}
// The Horizon demo shop keeps season copies of a product ("-324", "-424-1"). One copy is enough.
const cleanHandle = (handle: string) => handle.replace(/-[34]24(-\d+)?$/, '');

if (!shopDomain()) throw new Error('SHOPIFY_SHOP is missing in .env.');

const products: any[] = [];
for (let page = 1; page <= 4; page++) {
  const res = await fetch(`https://${SOURCE}/products.json?limit=250&page=${page}`, { headers: { 'user-agent': 'Mozilla/5.0' } });
  const batch = ((await res.json()) as any).products || [];
  products.push(...batch);
  if (batch.length < 250) break;
}

// A balanced mix: take products type by type, so tops, bottoms and outerwear all appear.
const byType = new Map<string, any[]>();
const seen = new Set<string>();
for (const p of products) {
  if (ONLY && !ONLY.test(p.product_type || '')) continue;
  const type = cleanType(p.product_type || '', p.title || '');
  if (!WANTED.test(type.replace(/^(Men's|Women's) /, '')) || !p.images?.length) continue;
  if ((p.options || []).some((o: any) => o.name === 'Title')) continue;
  const handle = cleanHandle(p.handle);
  const key = String(p.title || '').trim().toLowerCase();
  if (p.handle.startsWith('test-') || seen.has(handle) || seen.has(key)) continue;
  seen.add(handle).add(key);
  if (!byType.has(type)) byType.set(type, []);
  byType.get(type)!.push({ ...p, handle, product_type: type });
}
const picked: any[] = [];
while (picked.length < COUNT && [...byType.values()].some((list) => list.length)) {
  for (const list of byType.values()) if (list.length && picked.length < COUNT) picked.push(list.shift());
}

// DRY=1 lists the picks and stops, so a new source can be checked before anything is created.
if (process.env.DRY) {
  for (const p of picked) console.log(`pick  ${p.handle} | ${p.product_type} | ${p.title} | ${p.variants.length} variants`);
  process.exit(0);
}

const meta = await graphql<any>(`{
  locations(first: 5) { nodes { id name isActive } }
  publications(first: 20) { nodes { id name } }
  products(first: 250) { nodes { handle } }
}`);
const location = meta.locations.nodes.find((l: any) => l.isActive) || meta.locations.nodes[0];
const onlineStore = meta.publications.nodes.find((p: any) => /online store/i.test(p.name));
const existing = new Set(meta.products.nodes.map((p: any) => p.handle));
if (!location) throw new Error('The store has no location for stock.');
console.log(`Store ${shopDomain()}: location "${location.name}", ${existing.size} products already there.`);

let created = 0;
for (const [i, p] of picked.entries()) {
  if (existing.has(p.handle)) {
    console.log(`skip  ${p.handle} (already in the store)`);
    continue;
  }
  const options = (p.options || []).map((o: any) => ({ name: o.name, values: o.values }));
  const input = {
    title: p.title,
    handle: p.handle,
    descriptionHtml: p.body_html || '',
    productType: p.product_type,
    vendor: VENDOR,
    tags: [
      ...(Array.isArray(p.tags) ? p.tags : String(p.tags || '').split(',')).slice(0, 10),
      'fit-agent-demo',
      ...(/^Men's /.test(p.product_type) ? ['menswear'] : /^Women's /.test(p.product_type) ? ['womenswear'] : []),
    ],
    status: 'ACTIVE',
    productOptions: options.map((o: any) => ({ name: o.name, values: o.values.map((v: string) => ({ name: v })) })),
    files: p.images.slice(0, 4).map((img: any) => ({ originalSource: img.src, contentType: 'IMAGE' })),
    variants: p.variants.slice(0, 100).map((v: any, n: number) => ({
      optionValues: options.map((o: any, k: number) => ({ optionName: o.name, name: v[`option${k + 1}`] })),
      price: v.price,
      compareAtPrice: v.compare_at_price && Number(v.compare_at_price) > Number(v.price) ? v.compare_at_price : null,
      inventoryItem: { tracked: true, sku: v.sku || null },
      // Real stock pattern: sizes sold out at the source stay sold out here.
      inventoryQuantities: [{ locationId: location.id, name: 'available', quantity: v.available ? 2 + ((n * 7 + i) % 11) : 0 }],
    })),
  };
  try {
    const out = await graphql<any>(
      `mutation($input: ProductSetInput!) { productSet(synchronous: true, input: $input) { product { id handle } userErrors { field message } } }`,
      { input }
    );
    const errors = out.productSet.userErrors;
    if (errors?.length) {
      console.log(`fail  ${p.handle}: ${errors.map((e: any) => `${(e.field || []).join('.')} ${e.message}`).join('; ')}`);
      continue;
    }
    const id = out.productSet.product.id;
    if (onlineStore) {
      await graphql(`mutation($id: ID!, $pub: ID!) { publishablePublish(id: $id, input: [{ publicationId: $pub }]) { userErrors { message } } }`, {
        id,
        pub: onlineStore.id,
      });
    }
    created++;
    console.log(`ok    ${p.handle} (${p.product_type}, ${p.variants.length} variants)`);
  } catch (error) {
    console.log(`fail  ${p.handle}: ${(error as Error).message}`);
  }
}
console.log(`Done: ${created} products created from ${SOURCE}.`);
