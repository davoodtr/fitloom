// Development tool: serves a live Shopify store through localhost, so the widget's screens
// can be tested in a plain browser preview. /__ext/ serves the widget, a test environment and
// stand-ins for the browser APIs it uses. Usage: node server/scripts/store-mirror.ts lucyandyak.com 8795
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../gemini.ts';

const STORE = process.argv[2] || 'lucyandyak.com';
const PORT = Number(process.argv[3] || 8795);
// In a preview: load /__ext/shim.js, then /__ext/env.js, then /__ext/core.js.
// Store mode needs nothing here: load the agent server's /widget.js instead.
const LOCAL_FILES: Record<string, string> = {
  '/__ext/shim.js': join(ROOT, 'server', 'scripts', 'preview-shim.js'),
  '/__ext/env.js': join(ROOT, 'server', 'scripts', 'preview-env.js'),
  '/__ext/core.js': join(ROOT, 'extension', 'core.js'),
  // An AI-made person (the website's shopper image), for try-on tests. Never a real person's photo.
  '/__ext/test-person.webp': join(ROOT, 'server', 'web', 'assets', 'shopper.webp'),
};
const DROP = new Set(['content-encoding', 'content-length', 'transfer-encoding', 'content-security-policy', 'strict-transport-security', 'set-cookie', 'location', 'alt-svc']);

createServer(async (req, res) => {
  const path = req.url || '/';
  const local = LOCAL_FILES[path.split('?')[0]];
  if (local) {
    res.writeHead(200, { 'content-type': local.endsWith('.webp') ? 'image/webp' : 'text/javascript; charset=utf-8', 'cache-control': 'no-store' });
    return res.end(readFileSync(local));
  }
  try {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    const headers: Record<string, string> = {
      'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
      accept: String(req.headers.accept || '*/*'),
      'accept-language': 'en-GB,en;q=0.9',
    };
    if (req.headers['content-type']) headers['content-type'] = String(req.headers['content-type']);
    if (req.headers.cookie) headers.cookie = String(req.headers.cookie);
    const hasBody = !['GET', 'HEAD'].includes(req.method || 'GET');
    const upstream = await fetch(`https://${STORE}${path}`, {
      method: req.method,
      headers,
      body: hasBody ? Buffer.concat(chunks) : undefined,
      redirect: 'manual',
    });
    const out: Record<string, string | string[]> = {};
    upstream.headers.forEach((value, key) => {
      if (!DROP.has(key)) out[key] = value;
    });
    const cookies = upstream.headers.getSetCookie();
    if (cookies.length) {
      out['set-cookie'] = cookies.map((c) => c.replace(/;\s*domain=[^;]+/gi, '').replace(/;\s*secure/gi, '').replace(/;\s*samesite=none/gi, '; SameSite=Lax'));
    }
    const location = upstream.headers.get('location');
    if (location) out.location = location.replace(new RegExp(`^https://(www\\.)?${STORE.replace('.', '\\.')}`), '');
    res.writeHead(upstream.status, out);
    res.end(Buffer.from(await upstream.arrayBuffer()));
  } catch (error) {
    res.writeHead(502, { 'content-type': 'text/plain' });
    res.end(`Mirror error: ${(error as Error).message}`);
  }
}).listen(PORT, () => console.log(`Store mirror: http://localhost:${PORT} -> https://${STORE}`));
