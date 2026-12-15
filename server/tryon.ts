// Try-on: one product, a pair, or a full outfit, shown on the shopper's photo.
import { generate, MODELS } from './gemini.ts';
import type { Part } from './gemini.ts';
import { dataUrlToPart, imageSize, imageUrlToPart, nearestPortraitRatio } from './images.ts';

type Item = { title: string; image: string; colour?: string; size?: string };

export async function tryOn(body: { photo?: string; items?: Item[]; note?: string }) {
  const items = (body.items || []).filter((item) => item?.image).slice(0, 4);
  if (!body.photo) throw new Error('Add your photo in the fit profile first.');
  if (!items.length) throw new Error('There is no product image to try on.');

  const list = items
    .map((item, n) => `${n + 1}. ${item.title}${item.colour ? `, colour ${item.colour}` : ''}${item.size ? `, size ${item.size}` : ''}`)
    .join('\n');
  // Edit the shopper's own photo: a new photo would redraw the person and lose their likeness.
  const prompt = [
    'Virtual try-on. Edit the first image, which is a real photo of the shopper.',
    'Keep the person exactly as they are: the same face, facial features, expression, skin tone, head and hair, beard, glasses, age, body shape, body size, height and pose.',
    'Do not create a new person, do not change or beautify the face, and do not change the body.',
    `Change only their clothes: dress them in ${items.length > 1 ? 'all of these products together as one outfit' : 'this product'}, shown in the next images in this order:`,
    list,
    "Keep each product's exact colour, pattern, print, fabric, buttons, length and cut. Ignore any person shown in the product images and use only the products.",
    'A product replaces the clothing it covers. All other clothing stays as it is in the photo.',
    'Add nothing that is not one of the products: no scarves, flowers, bags, jewellery or props from the product photos.',
    'Keep the original background, light and framing, with the whole body from head to feet in frame. No text, logos or watermarks.',
    body.note ? `Note: ${body.note}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const productParts = await Promise.all(items.map((item) => imageUrlToPart(item.image)));
  const photoPart = dataUrlToPart(body.photo);
  const aspectRatio = nearestPortraitRatio('inlineData' in photoPart ? imageSize(photoPart.inlineData.data) : null);
  const parts: Part[] = [{ text: prompt }, photoPart, ...productParts];
  const result = await generate(items.length > 1 ? 'outfit try-on' : 'try-on', MODELS.image, parts, {
    image: true,
    temperature: 0.3,
    aspectRatio,
  });

  const image = result.images[0];
  if (!image) {
    const why = result.text ? `: ${result.text.slice(0, 160)}` : '';
    const reason = result.finishReason && result.finishReason !== 'STOP' ? ` (${result.finishReason})` : '';
    throw new Error(`No image came back${why}${reason}.`);
  }
  return { image: `data:${image.mimeType};base64,${image.data}`, costUsd: result.costUsd, ms: result.ms, model: MODELS.image };
}
