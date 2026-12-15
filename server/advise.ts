// Size advice with reasons, colour match and shape match for one product.
import { generate, MODELS, parseJson } from './gemini.ts';
import type { Part } from './gemini.ts';
import { imageUrlToPart } from './images.ts';
import { getEnrichment } from './db.ts';

const RULES = `You are the fit assistant of an online clothing store. You advise one shopper about one product.
Rules:
- Rate how this product's colour and cut work for the shopper. Never comment on the shopper's body, weight or looks, and never judge what they choose to wear.
- Use warm, plain words. Each reason has at most 20 words.
- Use only the sizes and colours that this product has.
- Recommend the size that fits the shopper best, even if it is sold out. Never pick a size only because it is in stock; the store shows sold-out sizes separately.
- When a rating is below 3, suggest a better colour or size that this product has in stock.
- Sizes: use the shopper's measurements first, then their usual size ("size"), their UK size ("ukSize") and their sizes in other brands ("usualSizes"). For shoes, use their UK shoe size ("shoeSize"); UK shoe sizes use one scale for men and women.
- Cut: find who the product is cut for (womenswear, menswear or unisex) from catalogueDetails.cut, or from the title, product type, tags, description, size labels and photo. Compare it with the shopper's gender.
- If the product is cut for another gender, convert the size and say so in one reason. Women's cuts are narrower at the shoulders and chest and shorter in the sleeve than men's cuts with the same label, so a man usually needs one or two sizes up. A woman in a men's cut usually takes one size down.
- If the shopper is non-binary, prefers not to say, or gives no gender, use only their measurements and sizes.
- For colour, use the shopper's skin tone and undertone. Warm undertones suit warm, golden and earthy shades. Cool undertones suit blue-based, jewel and icy shades. Neutral undertones suit most shades. Deep or very light skin suits strong contrast.
- The shape score says how well the cut, as designed, fits this shopper's frame: shoulders, chest, waist, hips, sleeve and body length against their height and measurements, the stretch, and their fit preference.
- A cut made for another gender's frame scores 3 at most, also when it is oversized or relaxed, and 2 at most when it is slim, fitted or tailored. A unisex cut has no limit. Name the part that will fit differently, for example the shoulders or the sleeves.
- Compare measurements with the size guide when one is given. With no size guide, use the shopper's sizes and the store's size labels (for example "M (UK 12-14)"), and set confidence to low or medium.
- If information is missing, say what you assumed in one reason.
Return only JSON in this shape:
{"size":{"recommended":"<size exactly as the store writes it>","confidence":"high|medium|low","reasons":["...","..."]},
 "colour":{"score":<1-5>,"reason":"...","betterColour":"<a colour from this product, or null>"},
 "shape":{"score":<1-5>,"reason":"...","betterOption":"<a size or fit option from this product, or null>"},
 "summary":"<one line, at most 18 words: the size to choose and the one thing to know>"}`;

// A cut made for another gender's frame scores 3 at most for shape, and 2 at most when it is slim.
function capCrossCut(advice: any, gender: string, details: any) {
  const cut = String(details?.cut || '');
  const other = (gender === 'man' && cut === 'womenswear') || (gender === 'woman' && cut === 'menswear');
  if (!other || !advice?.shape) return;
  const cap = details?.fit === 'slim' ? 2 : 3;
  if (Number(advice.shape.score) <= cap) return;
  advice.shape.score = cap;
  const frame = cut === 'womenswear' ? "a women's frame" : "a men's frame";
  if (!/women|men|shoulder|sleeve/i.test(String(advice.shape.reason || ''))) {
    advice.shape.reason = `Cut for ${frame}, so the shoulders and sleeves fit differently. ${advice.shape.reason || ''}`.trim();
  }
}

export async function advise(body: { product?: any; sizeGuide?: string; profile?: any }) {
  if (!body.product?.title) throw new Error('No product found on this page.');
  const shopper = { ...(body.profile || {}) };
  delete shopper.photo;
  // Details the merchant approved in the Catalogue page (fit, stretch, fit notes) sharpen the advice.
  const details = getEnrichment([body.product.handle])[body.product.handle];
  const product = details ? { ...body.product, catalogueDetails: details } : body.product;

  const parts: Part[] = [
    {
      text: `${RULES}\n\nProduct:\n${JSON.stringify(product)}\n\nSize guide from the page:\n${body.sizeGuide || 'none found'}\n\nShopper:\n${JSON.stringify(shopper)}`,
    },
  ];
  if (body.product.image) {
    try {
      parts.push(await imageUrlToPart(body.product.image, 512));
    } catch {
      // The text alone is enough to answer.
    }
  }
  const result = await generate('size, colour and shape', MODELS.text, parts, { json: true, temperature: 0.2 });
  const advice = parseJson(result.text);
  // Without a size guide, the agent must not claim high confidence.
  if (!body.sizeGuide && advice?.size?.confidence === 'high') advice.size.confidence = 'medium';
  capCrossCut(advice, String(shopper.gender || ''), details);
  return { ...advice, costUsd: result.costUsd, ms: result.ms };
}
