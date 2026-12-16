// Makes the landing page's dashboard graphic with Nano Banana 3 (two variants to pick from).
// The figures are the sample dashboard's own (Insights with sample data, which no longer ages): keep them in step.
// Writes brand/landing/dashboard-graphic-1.png and -2.png. The key comes from .env and is never printed.
// Usage: node brand/make-dashboard-graphic.ts
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, callCost } from '../server/gemini.ts';

const MODEL = 'gemini-nano-banana-3';
const OUT = join(ROOT, 'brand', 'landing');
mkdirSync(OUT, { recursive: true });

const PROMPT =
  "A clean flat UI illustration of one analytics dashboard card for a Shopify app called 'fitloom', in a modern SaaS style. " +
  'A white rounded card with a soft shadow on a very light lavender page (#F6F5FF). ' +
  "Inside the card, top left, the heading 'Return on investment' in dark navy (#16123A). Below it, in grey, the label 'Net gain from the agent, last 30 days'. " +
  "Below that, a very large bold number '+£3,357' in dark navy, and next to it a small grey rounded tag with the words 'Sample data'. " +
  'In the lower half of the card, a wide line chart: a smooth violet (#5B47FB) line rising gently from left to right inside a pale violet shaded band, ' +
  'and a thin flat coral (#FF6A4D) line near the bottom. ' +
  "Under the chart, three small stat boxes in one row with these exact words: 'Extra revenue +£5,249', 'Returns avoided +£335', 'Agent cost -£128'. " +
  'Crisp vector style, sharp readable text spelled exactly as given, generous white space, landscape. No browser window, no people, no logos, no other text.';

async function make(i: number) {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY || '' },
    body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: PROMPT }] }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'], imageConfig: { aspectRatio: '4:3' } } }),
  });
  const body: any = await res.json();
  if (!res.ok) throw new Error(`variant ${i}: Gemini ${res.status} ${body.error?.message || ''}`);
  const image = (body.candidates?.[0]?.content?.parts || []).find((p: any) => p.inlineData?.data);
  if (!image) throw new Error(`variant ${i}: no image (${body.candidates?.[0]?.finishReason || 'no reason'})`);
  const u = body.usageMetadata || {};
  const imageTokens = (u.candidatesTokensDetails || []).filter((d: any) => d.modality === 'IMAGE').reduce((a: number, d: any) => a + (d.tokenCount || 0), 0) || 1120;
  const ext = String(image.inlineData.mimeType).includes('jpeg') ? 'jpg' : 'png';
  writeFileSync(join(OUT, `dashboard-graphic-${i}.${ext}`), Buffer.from(image.inlineData.data, 'base64'));
  return { variant: i, file: `brand/landing/dashboard-graphic-${i}.${ext}`, usd: Number(callCost(MODEL, u.promptTokenCount || 0, (u.candidatesTokenCount || 0) + (u.thoughtsTokenCount || 0), imageTokens).toFixed(4)) };
}

console.log(JSON.stringify(await Promise.all([1, 2].map(make)), null, 1));
