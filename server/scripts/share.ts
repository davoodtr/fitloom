// Opens a public https address for the agent server with a Cloudflare quick tunnel (no account),
// then points the store's theme at it, so the agent works on any device and inside Shopify admin.
// The address changes each time this runs. When it stops, the theme goes back to this Mac.
// Usage: npm run share   (keep it running; Ctrl-C closes the address)
import { spawn } from 'node:child_process';
import { installWidget } from '../store-admin.ts';
import { setSetting } from '../db.ts';

const PORT = Number(process.env.PORT || 8787);
const LOCAL = `http://localhost:${PORT}`;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const health = await fetch(`${LOCAL}/health`).catch(() => null);
if (!health?.ok) {
  console.log(`Start the agent server first (npm start). Nothing answers on port ${PORT}.`);
  process.exit(1);
}

const tunnel = spawn('cloudflared', ['tunnel', '--no-autoupdate', '--url', LOCAL], { stdio: ['ignore', 'pipe', 'pipe'] });
let publicUrl = '';

async function announce(url: string) {
  publicUrl = url;
  setSetting('publicUrl', url);
  console.log(`\nOpening ${url} ...`);
  // A new address takes a few seconds to reach the internet's name servers.
  let reachable = false;
  for (let i = 0; i < 30 && !reachable; i++) {
    await wait(i ? 2000 : 5000);
    reachable = await fetch(`${url}/health`).then((r) => r.ok).catch(() => false);
  }
  if (!reachable) console.log('The address does not answer yet. The steps below still apply; try them in a minute.');
  const widget = await installWidget(url).then(() => 'The store theme now loads the agent from this address.').catch((e) => `Theme not updated: ${(e as Error).message}`);
  console.log(`
Public address: ${url}
${widget}

To open the seller pages inside Shopify admin, in Shopify's Dev Dashboard:
  1. Open your app, then Versions, then Create a version.
  2. App URL:                 ${url}/admin
  3. Embed app in Shopify admin: on
  4. Allowed redirection URL:  ${url}/auth/callback
  5. Release the version, then open the app from your store admin (Apps).

Keep this tab open. Ctrl-C closes the address.`);
}

const read = (chunk: Buffer) => {
  const found = chunk.toString().match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
  if (found && !publicUrl) announce(found[0]);
};
tunnel.stdout.on('data', read);
tunnel.stderr.on('data', read);

let closing = false;
async function close(code = 0) {
  if (closing) return;
  closing = true;
  tunnel.kill('SIGINT');
  // The public address is gone: the theme loads the agent from this Mac again.
  await installWidget(LOCAL).then(() => console.log(`\nAddress closed. The store theme loads the agent from ${LOCAL} again.`)).catch(() => {});
  setSetting('publicUrl', '');
  process.exit(code);
}
tunnel.on('exit', (code) => {
  if (!closing) console.log(`The tunnel stopped (code ${code}).`);
  close(code ?? 0);
});
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(signal, () => close(0));
