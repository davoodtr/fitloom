// Try-on quality test. Each argument is one look: product handles joined with "+".
// Example: npm run tryon-test -- lucyandyak.com "top-handle+trouser-handle" "dress-handle"
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { ROOT } from '../gemini.ts';
import { tryOn } from '../tryon.ts';

const [store = 'lucyandyak.com', ...looks] = process.argv.slice(2);
const own = join(ROOT, 'test', 'photos', 'me.jpg');
const synthetic = ['png', 'jpg', 'jpeg', 'webp'].map((e) => join(ROOT, 'test', 'photos', `synthetic-model.${e}`)).find(existsSync);
const photoPath = existsSync(own) ? own : synthetic;
if (!photoPath) throw new Error('No photo found. Add test/photos/me.jpg or run: npm run test-photo');
const ext = extname(photoPath).slice(1).replace('jpg', 'jpeg');
const photo = `data:image/${ext};base64,${readFileSync(photoPath).toString('base64')}`;
mkdirSync(join(ROOT, 'test', 'results'), { recursive: true });

let total = 0;
for (const look of looks) {
  const handles = look.split('+').filter(Boolean);
  const items = [];
  for (const handle of handles) {
    const res = await fetch(`https://${store}/products/${handle}.js`, { headers: { 'user-agent': 'Mozilla/5.0' } });
    const product: any = await res.json();
    const image = product.featured_image || product.images?.[0] || '';
    items.push({ title: product.title, image: image.startsWith('//') ? `https:${image}` : image });
  }
  try {
    const result = await tryOn({ photo, items });
    total += result.costUsd;
    const type = result.image.slice(11, result.image.indexOf(';')).replace('jpeg', 'jpg');
    const file = join(ROOT, 'test', 'results', `${handles.join('+').slice(0, 90)}.${type}`);
    writeFileSync(file, Buffer.from(result.image.split(',')[1], 'base64'));
    console.log(`OK   ${handles.length} item(s)  $${result.costUsd.toFixed(4)}  ${(result.ms / 1000).toFixed(1)}s  ${file}`);
  } catch (error) {
    console.log(`FAIL ${handles.join(' + ')}  ${(error as Error).message}`);
  }
}
console.log(`Photo: ${photoPath}\nEstimated total: $${total.toFixed(4)}`);
