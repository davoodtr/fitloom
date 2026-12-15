// Catalogue enrichment: the AI reads each product's photo and text and adds the details the agent
// needs (fit, stretch, fabric, occasion, pairings). The merchant approves them, and they save to Shopify.
import { generate, MODELS, parseJson } from './gemini.ts';
import type { Part } from './gemini.ts';
import { imageUrlToPart } from './images.ts';
import { graphql } from './shopify.ts';
import { getEnrichment, saveEnrichment, setEnrichmentStatus } from './db.ts';

const PROMPT = `You add product details for an online clothing store's shopping assistant.
Use only what the photo and the text show. Write "unknown" when something is not clear.
"cut" is who the garment is designed for. Use the title, type, tags, size labels (women's sizes such as UK 8-26, or men's chest and waist sizes), the description and the photo. Write "unisex" only when the store says so.
Return only JSON:
{"category":"top|bottom|dress|jumpsuit|outerwear|shoes|accessory|other",
 "cut":"womenswear|menswear|unisex|unknown",
 "fit":"slim|regular|relaxed|oversized|unknown",
 "stretch":"none|some|high|unknown",
 "fabric":"<main fabric>",
 "colourFamily":"<one or two words>",
 "pattern":"plain|stripe|check|floral|print|other",
 "occasion":["<up to 3, for example everyday, work, party, outdoor>"],
 "length":"<where it falls on the body, if clear>",
 "fitNotes":"<one sentence on how it fits, from the text only>",
 "pairsWith":["<up to 4 kinds of item that go with it>"],
 "styleTags":["<3 to 5 short style words>"]}`;

export async function enrichProducts(products: { handle: string; title: string; type?: string; tags?: string[]; sizes?: string[]; description?: string; image?: string }[]) {
  const results = [];
  for (const product of products.slice(0, 10)) {
    try {
      const parts: Part[] = [{ text: `${PROMPT}\n\nProduct:\n${JSON.stringify({ title: product.title, type: product.type, tags: product.tags, sizes: product.sizes, description: product.description })}` }];
      if (product.image) parts.push(await imageUrlToPart(product.image, 512));
      const result = await generate('catalogue details', MODELS.text, parts, { json: true, temperature: 0.1 });
      const data = parseJson(result.text);
      saveEnrichment(product.handle, data, 'draft');
      results.push({ handle: product.handle, ok: true });
    } catch (error) {
      results.push({ handle: product.handle, ok: false, error: (error as Error).message });
    }
  }
  return results;
}

// Approved details are written to the product as a metafield (namespace fit_agent, key details).
export async function approveDetails(items: { handle: string; id: string }[]) {
  const stored = getEnrichment(items.map((i) => i.handle));
  const metafields = items
    .filter((i) => stored[i.handle])
    .map((i) => {
      const { status, ...data } = stored[i.handle];
      return { ownerId: i.id, namespace: 'fit_agent', key: 'details', type: 'json', value: JSON.stringify(data) };
    });
  for (let n = 0; n < metafields.length; n += 25) {
    const out = await graphql<any>(
      `mutation($m: [MetafieldsSetInput!]!) { metafieldsSet(metafields: $m) { metafields { id } userErrors { field message } } }`,
      { m: metafields.slice(n, n + 25) }
    );
    const errors = out.metafieldsSet.userErrors;
    if (errors?.length) throw new Error(errors.map((e: any) => e.message).join('; '));
  }
  items.forEach((i) => stored[i.handle] && setEnrichmentStatus(i.handle, 'approved'));
  return { approved: metafields.length };
}
