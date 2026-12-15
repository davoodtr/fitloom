// Turn product image addresses and shopper photos into Gemini image parts.
import type { Part } from './gemini.ts';

// Product images come from store CDNs over https. The public routes pass caller-supplied addresses
// here, so internal and bare-IP addresses are refused (no server-side request forgery).
const BLOCKED_HOST = /^(localhost|.*\.local|.*\.internal|\d{1,3}(\.\d{1,3}){3}|\[.*\])$/i;

export async function imageUrlToPart(url: string, width = 768): Promise<Part> {
  if (url.startsWith('data:')) return dataUrlToPart(url);
  let address = url.startsWith('//') ? `https:${url}` : url;
  try {
    const parsed = new URL(address);
    if (parsed.protocol !== 'https:' || BLOCKED_HOST.test(parsed.hostname)) throw new Error('blocked');
    // Shopify's image CDN resizes on request, which cuts tokens and cost.
    if (parsed.hostname === 'cdn.shopify.com' || parsed.pathname.includes('/cdn/shop/')) {
      parsed.searchParams.set('width', String(width));
      address = parsed.toString();
    }
  } catch {
    throw new Error(`Product images must be https addresses of an image host: ${url.slice(0, 80)}`);
  }
  // Follow up to 3 redirects by hand, checking each new address against the same rules.
  let res: Response | null = null;
  for (let hop = 0; hop < 4; hop++) {
    res = await fetch(address, {
      headers: { accept: 'image/jpeg,image/png,image/webp;q=0.9', 'user-agent': 'Mozilla/5.0' },
      redirect: 'manual',
      signal: AbortSignal.timeout(15_000),
    });
    const next = res.status >= 300 && res.status < 400 ? res.headers.get('location') : null;
    if (!next) break;
    const target = new URL(next, address);
    if (target.protocol !== 'https:' || BLOCKED_HOST.test(target.hostname)) throw new Error('The product image redirected to a blocked address.');
    address = target.toString();
  }
  if (!res) throw new Error('Could not load the product image.');
  if (!res.ok) throw new Error(`Could not load the product image (${res.status}).`);
  const mimeType = (res.headers.get('content-type') || 'image/jpeg').split(';')[0].trim();
  if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(mimeType)) throw new Error(`Unsupported image type: ${mimeType}`);
  return { inlineData: { mimeType, data: Buffer.from(await res.arrayBuffer()).toString('base64') } };
}

// Reads width and height from a JPEG or PNG without decoding it.
export function imageSize(base64: string): { width: number; height: number } | null {
  const bytes = Buffer.from(base64.slice(0, 200_000), 'base64');
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < bytes.length) {
    if (bytes[i] !== 0xff) return null;
    const marker = bytes[i + 1];
    const length = bytes.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { height: bytes.readUInt16BE(i + 5), width: bytes.readUInt16BE(i + 7) };
    }
    i += 2 + length;
  }
  return null;
}

// The supported output shape closest to the shopper's photo, so the whole body stays in frame.
export function nearestPortraitRatio(size: { width: number; height: number } | null) {
  if (!size) return '9:16';
  const ratio = size.width / size.height;
  const options: [string, number][] = [['9:16', 9 / 16], ['2:3', 2 / 3], ['3:4', 3 / 4], ['4:5', 4 / 5], ['1:1', 1]];
  return options.reduce((best, o) => (Math.abs(o[1] - ratio) < Math.abs(best[1] - ratio) ? o : best))[0];
}

export function dataUrlToPart(dataUrl: string | undefined): Part {
  const match = /^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i.exec(dataUrl || '');
  if (!match) throw new Error('The photo is missing or is not an image.');
  return { inlineData: { mimeType: match[1], data: match[2] } };
}
