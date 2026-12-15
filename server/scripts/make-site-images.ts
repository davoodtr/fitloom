// Makes the landing page images with the same Gemini models the agent uses: two product photos,
// a made-up shopper, and that shopper wearing the products through Fitloom's own try-on code.
// No brand photos and no real people. Raw files go to test/results/site (not committed).
// Usage: node server/scripts/make-site-images.ts
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { generate, MODELS, ROOT } from '../gemini.ts';
import { tryOn } from '../tryon.ts';

const OUT = join(ROOT, 'test', 'results', 'site');
mkdirSync(OUT, { recursive: true });
let total = 0;

async function make(name: string, prompt: string, aspectRatio: string) {
  const file = join(OUT, `${name}.png`);
  if (existsSync(file)) return `data:image/png;base64,${readFileSync(file).toString('base64')}`;
  const result = await generate('site image', MODELS.image, [{ text: prompt }], { image: true, temperature: 0.6, aspectRatio });
  const image = result.images[0];
  if (!image) throw new Error(`No image for ${name}: ${result.text?.slice(0, 160)}`);
  writeFileSync(file, Buffer.from(image.data, 'base64'));
  total += result.costUsd;
  console.log(`made ${name} ($${result.costUsd.toFixed(3)})`);
  return `data:${image.mimeType};base64,${image.data}`;
}

const jacket = await make(
  'jacket',
  'Studio e-commerce product photo of a quilted olive-green field jacket with a corduroy collar, snap buttons and two patch pockets. Front view, neatly laid flat, on a plain warm light-grey background. Soft even light. No person, no mannequin, no logo, no text.',
  '1:1'
);
const trousers = await make(
  'trousers',
  'Studio e-commerce product photo of ecru, off-white, wide-leg cotton twill trousers. Front view, neatly laid flat, on a plain warm light-grey background. Soft even light. No person, no logo, no text.',
  '1:1'
);
const shopper = await make(
  'shopper',
  'A realistic smartphone photo of a young adult woman with shoulder-length dark curly hair, standing relaxed in a bright minimal room with a plain off-white wall and a light wooden floor. She wears a plain white t-shirt, light-blue straight jeans and white trainers. Natural window light, a friendly look at the camera. Her whole body is in frame, from head to feet. She is a made-up person, not anyone real.',
  '3:4'
);

async function wear(name: string, items: { title: string; image: string }[]) {
  const file = join(OUT, `${name}.png`);
  if (existsSync(file)) return;
  const result = await tryOn({ photo: shopper, items });
  writeFileSync(file, Buffer.from(result.image.split(',')[1], 'base64'));
  total += result.costUsd;
  console.log(`made ${name} with Fitloom try-on ($${result.costUsd.toFixed(3)}, ${(result.ms / 1000).toFixed(1)}s)`);
}

await wear('tryon-jacket', [{ title: 'Quilted field jacket in olive', image: jacket }]);
await wear('tryon-outfit', [
  { title: 'Quilted field jacket in olive', image: jacket },
  { title: 'Wide-leg trousers in ecru', image: trousers },
]);
console.log(`Done. Estimated cost $${total.toFixed(3)}. Files in ${OUT}`);
