// Makes the landing page images with Nano Banana 3: an AI-made shopper and two AI-made products,
// then the two try-on images with Fitloom's own try-on code, so the page shows real Fitloom output.
// Writes brand/landing/*.jpg for review. The key comes from .env and is never printed.
// Usage: IMAGE_MODEL=gemini-nano-banana-3 node brand/make-landing-images.ts [base|tryon]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, callCost } from '../server/gemini.ts';
import { tryOn } from '../server/tryon.ts';

const MODEL = 'gemini-nano-banana-3';
const OUT = join(ROOT, 'brand', 'landing');
mkdirSync(OUT, { recursive: true });

const BASE: Record<string, { prompt: string; ratio: string }> = {
  shopper: {
    ratio: '3:4',
    prompt:
      'A realistic full-length smartphone photo of a woman in her late twenties standing relaxed and facing the camera, arms loosely by her sides, ' +
      'wearing a plain white crew-neck t-shirt, mid-blue straight-leg jeans and white trainers. She stands in front of a plain warm-white wall on a light oak floor, ' +
      'with soft daylight from a window on the left. Natural skin texture, a friendly natural expression, the whole body in frame with space above the head and below the feet. ' +
      'No logos, no text, no other people.',
  },
  jacket: {
    ratio: '1:1',
    prompt:
      'An e-commerce product photo of an olive green quilted field jacket with a dark brown corduroy collar, diamond quilting, snap buttons and two flap pockets, ' +
      'shown front-on on an invisible mannequin, centred on a plain very light grey background, soft even studio light. No model, no hanger, no text, no logo.',
  },
  trousers: {
    ratio: '1:1',
    prompt:
      'An e-commerce product photo of ecru (warm off-white) high-waisted wide-leg trousers with front pleats and a straight full-length leg, ' +
      'shown front-on on an invisible mannequin, centred on a plain very light grey background, soft even studio light. No model, no text, no logo.',
  },
};

async function makeBase(name: string) {
  const { prompt, ratio } = BASE[name];
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY || '' },
    body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'], imageConfig: { aspectRatio: ratio } } }),
  });
  const body: any = await res.json();
  if (!res.ok) throw new Error(`${name}: Gemini ${res.status} ${body.error?.message || ''}`);
  const image = (body.candidates?.[0]?.content?.parts || []).find((p: any) => p.inlineData?.data);
  if (!image) throw new Error(`${name}: no image (${body.candidates?.[0]?.finishReason || 'no reason'})`);
  const u = body.usageMetadata || {};
  const imageTokens = (u.candidatesTokensDetails || []).filter((d: any) => d.modality === 'IMAGE').reduce((a: number, d: any) => a + (d.tokenCount || 0), 0) || 1120;
  writeFileSync(join(OUT, `${name}.jpg`), Buffer.from(image.inlineData.data, 'base64'));
  return { name, usd: Number(callCost(MODEL, u.promptTokenCount || 0, (u.candidatesTokenCount || 0) + (u.thoughtsTokenCount || 0), imageTokens).toFixed(4)) };
}

const dataUrl = (name: string) => `data:image/jpeg;base64,${readFileSync(join(OUT, `${name}.jpg`)).toString('base64')}`;
async function makeTryOn(name: string, items: Array<{ title: string; image: string }>) {
  const out = await tryOn({ photo: dataUrl('shopper'), items });
  writeFileSync(join(OUT, `${name}.jpg`), Buffer.from(out.image.split(',')[1], 'base64'));
  return { name, usd: Number(out.costUsd.toFixed(4)), ms: out.ms, model: out.model };
}

const step = process.argv[2] || 'all';
const results: unknown[] = [];
if (step === 'all' || step === 'base') results.push(...(await Promise.all(Object.keys(BASE).map(makeBase))));
if (step === 'all' || step === 'tryon') {
  const jacket = { title: 'Quilted field jacket, olive', image: dataUrl('jacket') };
  const trousers = { title: 'Wide-leg trousers, ecru', image: dataUrl('trousers') };
  results.push(await makeTryOn('tryon-jacket', [jacket]));
  results.push(await makeTryOn('tryon-outfit', [jacket, trousers]));
}
console.log(JSON.stringify(results, null, 1));
