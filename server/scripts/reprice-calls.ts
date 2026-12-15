// Re-prices the Gemini calls in the call log at today's prices (callCost in server/gemini.ts).
// Older lines have no image-token split, so each image counts as 1,120 tokens (Google's 1K figure).
// Keeps a copy as calls.jsonl.bak. Restart the server afterwards so the seller pages reload the log.
// Usage: node server/scripts/reprice-calls.ts
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, callCost } from '../gemini.ts';

const file = join(ROOT, 'server', 'data', 'calls.jsonl');
if (!existsSync(file)) throw new Error(`No call log at ${file}`);
copyFileSync(file, `${file}.bak`);
let before = 0;
let after = 0;
let changed = 0;
const lines = readFileSync(file, 'utf8').split('\n').filter(Boolean).map((line) => {
  const c = JSON.parse(line);
  before += c.costUsd || 0;
  if (!String(c.model).includes(':') && (c.inputTokens || c.outputTokens)) {
    const imageTokens = c.imageTokens ?? Math.min(c.outputTokens, 1120 * (c.images || 0));
    const cost = callCost(c.model, c.inputTokens, c.outputTokens, imageTokens);
    if (Math.abs(cost - c.costUsd) > 1e-9) changed++;
    c.costUsd = cost;
    c.imageTokens = imageTokens;
  }
  after += c.costUsd || 0;
  return JSON.stringify(c);
});
writeFileSync(file, lines.join('\n') + '\n');
console.log(`${lines.length} calls, ${changed} re-priced. Total before $${before.toFixed(4)}, after $${after.toFixed(4)}.`);
