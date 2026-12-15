// Makes a synthetic test model photo, so the try-on can be tested without a real person's photo.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { generate, MODELS, ROOT } from '../gemini.ts';

const prompt =
  'A photorealistic full-body studio photo of an adult woman standing straight and facing the camera, arms slightly away from her body. ' +
  'She wears a plain white fitted t-shirt, plain grey leggings and white trainers. Plain light grey background, soft even light, head to feet in frame. No text.';

const result = await generate('test photo', MODELS.image, [{ text: prompt }], { image: true });
const image = result.images[0];
if (!image) throw new Error(`No image came back: ${result.text}`);
const ext = image.mimeType.split('/')[1] === 'jpeg' ? 'jpg' : image.mimeType.split('/')[1];
mkdirSync(join(ROOT, 'test', 'photos'), { recursive: true });
const file = join(ROOT, 'test', 'photos', `synthetic-model.${ext}`);
writeFileSync(file, Buffer.from(image.data, 'base64'));
console.log(`Saved ${file}  $${result.costUsd.toFixed(4)}  ${(result.ms / 1000).toFixed(1)}s`);
