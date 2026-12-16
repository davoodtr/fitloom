// Makes the brand-direction images with Nano Banana 3 (Gemini). One logo and one mood image per
// direction, saved in brand/directions/<direction>/. The key comes from .env and is never printed.
// Usage: node brand/make-images.ts [direction] [logo|hero]
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, callCost } from '../server/gemini.ts';

const MODEL = 'gemini-nano-banana-3';

const LOGO_RULES =
  'Flat vector logo, crisp edges, no gradients, no shadows, no mockup, no extra words, centered with generous empty margins. ' +
  "The only text in the image is the word 'fitloom', spelled exactly f-i-t-l-o-o-m, all lowercase.";

const DIRECTIONS: Record<string, { logo: string; hero: string }> = {
  atelier: {
    logo:
      "Logo design on a flat linen background (#F3EDE4). A refined wordmark reading 'fitloom' in an elegant high-contrast serif, deep ink navy (#1E2433). " +
      'To its left, a small emblem: a tailor\'s tape measure that curls into the shape of a lowercase letter f, with one small terracotta (#B8502F) stitch. ' +
      LOGO_RULES,
    hero:
      "Editorial still-life photograph for a fashion technology brand: a cream tailor's tape measure loosely coiled on folded linen and wool fabric swatches " +
      'in ink navy, terracotta and sand, a few brass pins, soft window daylight, shallow depth of field, warm and premium, three-quarter top view. No text, no people, no logos.',
  },
  loom: {
    logo:
      "Logo design on a flat off-white background (#F6F5FF). A modern wordmark reading 'fitloom' in a bold rounded geometric sans-serif, midnight indigo (#16123A). " +
      'Before the word, an icon: one continuous violet (#5B47FB) thread that weaves over and under itself to form a lowercase letter f, ending in a small coral (#FF6A4D) dot. ' +
      LOGO_RULES,
    hero:
      'Abstract brand image: glowing threads of violet, coral and mint light weave through deep midnight space and form the shape of a jacket on an invisible body, ' +
      'like a loom made of light, magical and precise, soft bloom, fine detail. No text, no faces, no logos.',
  },
  mirror: {
    logo:
      "Logo design on a flat warm stone background (#ECE7DF). A calm, minimal wordmark reading 'fitloom' in a clean humanist sans-serif, forest green (#1F3B33). " +
      'Next to the word, a simple icon: a tall arched fitting-room mirror outline with a small clay-coloured (#C2826A) check mark inside it. Thin even strokes. ' +
      LOGO_RULES,
    hero:
      'Calm photograph of a bright minimalist fitting room: a tall arched mirror leaning on a warm stone-coloured wall, a linen curtain half open, ' +
      'a wooden stool with a folded garment, soft morning daylight, Scandinavian, with muted forest green and clay accents. No people, no text, no logos.',
  },
};

async function make(direction: string, kind: 'logo' | 'hero') {
  const prompt = DIRECTIONS[direction][kind];
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY is missing from .env');
  const started = Date.now();
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { responseModalities: ['TEXT', 'IMAGE'], imageConfig: { aspectRatio: kind === 'logo' ? '1:1' : '4:3' } },
    }),
  });
  const body: any = await res.json();
  if (!res.ok) throw new Error(`${direction} ${kind}: Gemini ${res.status} ${body.error?.message || ''}`);
  const parts: any[] = body.candidates?.[0]?.content?.parts || [];
  const image = parts.find((p) => p.inlineData?.data);
  if (!image) throw new Error(`${direction} ${kind}: no image (${body.candidates?.[0]?.finishReason || 'no reason'})`);
  const usage = body.usageMetadata || {};
  const details: any[] = usage.candidatesTokensDetails || [];
  const imageTokens = details.filter((d) => d.modality === 'IMAGE').reduce((a, d) => a + (d.tokenCount || 0), 0) || 1120;
  const cost = callCost(MODEL, usage.promptTokenCount || 0, (usage.candidatesTokenCount || 0) + (usage.thoughtsTokenCount || 0), imageTokens);
  const dir = join(ROOT, 'brand', 'directions', direction);
  mkdirSync(dir, { recursive: true });
  const ext = String(image.inlineData.mimeType).includes('jpeg') ? 'jpg' : 'png';
  const file = join(dir, `${kind}.${ext}`);
  writeFileSync(file, Buffer.from(image.inlineData.data, 'base64'));
  return { direction, kind, file: file.replace(ROOT + '/', ''), seconds: (Date.now() - started) / 1000, usd: Number(cost.toFixed(4)) };
}

const [onlyDir, onlyKind] = process.argv.slice(2);
const jobs: Array<[string, 'logo' | 'hero']> = [];
for (const d of Object.keys(DIRECTIONS)) for (const k of ['logo', 'hero'] as const) {
  if ((!onlyDir || onlyDir === d) && (!onlyKind || onlyKind === k)) jobs.push([d, k]);
}
const results = await Promise.allSettled(jobs.map(([d, k]) => make(d, k)));
let total = 0;
for (const r of results) {
  if (r.status === 'fulfilled') { total += r.value.usd; console.log(JSON.stringify(r.value)); }
  else console.log('FAILED', r.reason?.message);
}
console.log(`total USD ${total.toFixed(4)}`);
