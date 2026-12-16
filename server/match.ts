// Find a match: "goes with this" and "similar to this", from the same store only.
import { generate, MODELS, parseJson } from './gemini.ts';
import type { Part } from './gemini.ts';
import { imageUrlToPart } from './images.ts';
import { getEnrichment } from './db.ts';

// Catalogue details (category, fit, colour family, occasion, style) help the model pair items.
const brief = (d: any) =>
  d ? { category: d.category, cut: d.cut, fit: d.fit, colourFamily: d.colourFamily, pattern: d.pattern, occasion: d.occasion, styleTags: d.styleTags, pairsWith: d.pairsWith } : undefined;

const RULES = `You pick products from one store's catalogue for a shopper.
Rules:
- Choose only handles from the candidate list. Never choose the anchor product.
- Prefer products that are in stock.
- When the shopper's gender is man or woman, prefer products cut for that gender or unisex (see details.cut).
- Each reason has at most 15 words, in plain words, and speaks to the shopper, in the language given as "language".
Return only JSON: {"picks":[{"handle":"...","reason":"..."}]} with exactly 3 picks, or fewer if fewer candidates fit.`;

type Candidate = { handle: string; title: string; type?: string; price?: number; colours?: string[]; tags?: string[] };

export async function match(body: { anchor?: any; mode?: string; want?: string; candidates?: Candidate[]; profile?: any; language?: string }) {
  const { anchor, mode = 'goes', want = '', candidates = [] } = body;
  if (!anchor?.title) throw new Error('No product found on this page.');
  if (!candidates.length) throw new Error('No other products found in this store.');

  const task =
    mode === 'similar'
      ? `Pick 3 products similar to the anchor: the same kind of item and a close style.${want ? ` The shopper wants them ${want}.` : ''} Each reason names the key difference, such as colour, fit, fabric or price.`
      : `Pick 3 products that go with the anchor to make an outfit.${want ? ` The shopper wants: ${want}. Pick only that kind of item.` : ' Pick items from a different category than the anchor.'} Each reason says why the pair works, for example colour, shape or occasion.`;
  const shopper = body.profile ? { gender: body.profile.gender, fit: body.profile.fit, skinTone: body.profile.skinTone, undertone: body.profile.undertone } : {};
  const details = getEnrichment([anchor.handle, ...candidates.map((c) => c.handle)].filter(Boolean));
  const anchorWithDetails = details[anchor.handle] ? { ...anchor, details: brief(details[anchor.handle]) } : anchor;
  const listWithDetails = candidates.slice(0, 80).map((c) => (details[c.handle] ? { ...c, details: brief(details[c.handle]) } : c));

  const parts: Part[] = [
    {
      text: `${RULES}\n\nlanguage: ${String(body.language || 'en').slice(0, 10)}\n\nTask: ${task}\n\nAnchor product:\n${JSON.stringify(anchorWithDetails)}\n\nShopper:\n${JSON.stringify(shopper)}\n\nCandidates:\n${JSON.stringify(listWithDetails)}`,
    },
  ];
  if (anchor.image) {
    try {
      parts.push(await imageUrlToPart(anchor.image, 512));
    } catch {
      // The text alone is enough to answer.
    }
  }

  const result = await generate(mode === 'similar' ? 'similar to this' : 'goes with this', MODELS.text, parts, {
    json: true,
    temperature: 0.3,
  });
  const known = new Set(candidates.map((c) => c.handle));
  const out = parseJson<{ picks?: { handle: string; reason: string }[] }>(result.text);
  const picks = (out.picks || []).filter((p) => known.has(p.handle) && p.handle !== anchor.handle).slice(0, 3);
  return { picks, costUsd: result.costUsd, ms: result.ms };
}
