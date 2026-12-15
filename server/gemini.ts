// Model calls for every feature: Gemini's own API, or any provider that speaks the OpenAI chat format
// (OpenRouter, OpenAI and others). Also the cost estimates and the call log behind the backend view.
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { currentContext } from './context.ts';
import { CATALOGUE, PROVIDERS, providerOf } from './model-catalogue.ts';

export const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
try {
  process.loadEnvFile(join(ROOT, '.env'));
} catch {
  // On a host such as Vercel, the key comes from the project settings.
}

// The defaults: the cheapest Gemini models that do the job. The seller pages can switch to another
// model whose provider has a key; .env (TEXT_MODEL, IMAGE_MODEL) sets the start-up choice.
export const DEFAULT_MODELS = { text: 'gemini-3.1-flash-lite', image: 'gemini-3.1-flash-image' };
let choice: { text?: string; image?: string } = {};
export function setModelChoice(next: { text?: string; image?: string }) {
  choice = { ...next };
}
export const MODELS = {
  get text() {
    return choice.text || process.env.TEXT_MODEL || DEFAULT_MODELS.text;
  },
  // The Flash image model keeps the shopper's likeness and adds no props; the Lite one copied props from product photos.
  get image() {
    return choice.image || process.env.IMAGE_MODEL || DEFAULT_MODELS.image;
  },
};

// Backup models, tried in order when a model is busy, slow or unavailable. Another provider's model
// falls back to Gemini, so a failed cheap model never leaves the shopper without an answer.
const GEMINI_BACKUPS: Record<string, string[]> = {
  'gemini-3.1-flash-lite': ['gemini-3.5-flash-lite', 'gemini-flash-lite-latest'],
  'gemini-3.1-flash-image': ['gemini-3.1-flash-lite-image', 'gemini-2.5-flash-image'],
};
function backupsFor(model: string, image: boolean) {
  if (GEMINI_BACKUPS[model]) return GEMINI_BACKUPS[model];
  const fallback = image ? DEFAULT_MODELS.image : DEFAULT_MODELS.text;
  return providerOf(model) !== 'gemini' && process.env.GEMINI_API_KEY && model !== fallback ? [fallback] : [];
}

// Estimated USD per 1M tokens for Gemini backups outside the catalogue (Google's price page, Dec 15).
// The alias gemini-flash-lite-latest bills as the model behind it; the higher Flash-Lite price is used.
const PRICES: Record<string, { input: number; output: number; imageOutput?: number }> = {
  'gemini-flash-lite-latest': { input: 0.3, output: 2.5 },
  'gemini-2.5-flash-image': { input: 0.3, output: 2.5, imageOutput: 30 },
};
const FALLBACK_PRICE = { input: 0.5, output: 3, imageOutput: 60 };
const priceOf = (model: string) => CATALOGUE.find((m) => m.id === model)?.price || PRICES[model] || FALLBACK_PRICE;
// The cost of one call from its tokens. Output tokens include the image tokens, which have their own rate.
export function callCost(model: string, inputTokens: number, outputTokens: number, imageTokens = 0) {
  const p: { input: number; output: number; imageOutput?: number } = priceOf(model);
  return (inputTokens * p.input + (outputTokens - imageTokens) * p.output + imageTokens * (p.imageOutput ?? p.output)) / 1e6;
}

export type Part = { text: string } | { inlineData: { mimeType: string; data: string } };

export type CallLog = {
  time: string;
  feature: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  // Gemini image output tokens, billed at the image rate (part of outputTokens).
  imageTokens?: number;
  images: number;
  costUsd: number;
  ms: number;
  ok: boolean;
  note?: string;
  shop?: string;
  session?: string;
};

const DATA_DIR = process.env.VERCEL ? '/tmp' : join(ROOT, 'server', 'data');
const LOG_FILE = join(DATA_DIR, 'calls.jsonl');
try {
  mkdirSync(DATA_DIR, { recursive: true });
} catch {
  // Read-only host: keep the log in memory only.
}

export const calls: CallLog[] = existsSync(LOG_FILE)
  ? readFileSync(LOG_FILE, 'utf8').split('\n').filter(Boolean).slice(-500).map((line) => JSON.parse(line))
  : [];

function record(entry: CallLog) {
  const context = currentContext();
  if (context.shop) entry.shop = context.shop;
  if (context.session) entry.session = context.session;
  calls.push(entry);
  if (calls.length > 500) calls.shift();
  try {
    appendFileSync(LOG_FILE, JSON.stringify(entry) + '\n');
  } catch {
    // Read-only host: the in-memory log is enough.
  }
}

type GenerateOptions = { json?: boolean; image?: boolean; temperature?: number; aspectRatio?: string };

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Tries the model, retries once when it is busy, then moves to the backup models.
export async function generate(feature: string, model: string, parts: Part[], opts: GenerateOptions = {}) {
  const models = [model, ...backupsFor(model, !!opts.image)];
  let lastError: Error = new Error('No model answered.');
  for (const [index, name] of models.entries()) {
    // A busy model moves straight to the next backup; only the last backup gets a second try.
    const tries = index === models.length - 1 ? 2 : 1;
    for (let attempt = 0; attempt < tries; attempt++) {
      try {
        return await generateOnce(feature, name, parts, opts);
      } catch (error) {
        lastError = error as Error;
        const message = lastError.message;
        if (/ 429:/.test(message) && /quota|billing|credit|balance/i.test(message)) {
          if (opts.image && index === models.length - 1) {
            throw new Error(`Image try-on needs billing on the model account (${message.slice(0, 120)}).`);
          }
          break; // This model has no quota or credit left; try the next one.
        }
        const busy = / (429|500|502|503|504):|fetch failed|ECONNRESET|high demand|timed out|overloaded/i.test(message);
        if (!busy && providerOf(name) === providerOf(model)) break;
        if (attempt + 1 < tries) await sleep(1500);
      }
    }
  }
  throw lastError;
}

type Result = { text: string; images: { mimeType: string; data: string }[]; costUsd: number; ms: number; finishReason?: string };

// One model, no backups: the seller pages' test call uses this, so a failure is not hidden by a backup.
export function generateOnce(feature: string, model: string, parts: Part[], opts: GenerateOptions): Promise<Result> {
  const provider = providerOf(model);
  if (provider === 'gemini') return generateGemini(feature, model, parts, opts);
  return generateOpenAIStyle(feature, provider, model, parts, opts);
}

// One fetch with a time limit: text should feel instant, try-on can take longer.
async function post(feature: string, model: string, url: string, headers: Record<string, string>, payload: unknown, image: boolean) {
  const timeoutMs = image ? 90_000 : 12_000;
  const started = Date.now();
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(payload), signal: AbortSignal.timeout(timeoutMs) });
    const body: any = await res.json().catch(() => ({}));
    return { res, body, started };
  } catch (error) {
    const timedOut = (error as Error).name === 'TimeoutError' || (error as Error).name === 'AbortError';
    record({ time: new Date().toISOString(), feature, model, inputTokens: 0, outputTokens: 0, images: 0, costUsd: 0, ms: Date.now() - started, ok: false, note: timedOut ? `timed out after ${timeoutMs / 1000}s` : (error as Error).message });
    throw new Error(timedOut ? `${model} timed out after ${timeoutMs / 1000}s` : `fetch failed: ${(error as Error).message}`);
  }
}

async function generateGemini(feature: string, model: string, parts: Part[], opts: GenerateOptions): Promise<Result> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY is missing. Add it to the .env file.');
  const generationConfig: Record<string, unknown> = { temperature: opts.temperature ?? 0.4 };
  if (opts.json) generationConfig.responseMimeType = 'application/json';
  if (opts.image) {
    generationConfig.responseModalities = ['TEXT', 'IMAGE'];
    // Without a fixed ratio, an edit keeps the shopper photo's own shape and framing.
    if (opts.aspectRatio) generationConfig.imageConfig = { aspectRatio: opts.aspectRatio };
  }
  // Per-model settings from the catalogue, for example less thinking on an image model.
  Object.assign(generationConfig, CATALOGUE.find((m) => m.id === model)?.extra || {});
  const { res, body, started } = await post(
    feature, model, `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    { 'x-goog-api-key': key }, { contents: [{ role: 'user', parts }], generationConfig }, !!opts.image
  );
  const ms = Date.now() - started;
  const usage = body.usageMetadata || {};
  const candidate = body.candidates?.[0];
  const outParts: any[] = candidate?.content?.parts || [];
  const text = outParts.filter((p) => typeof p.text === 'string' && !p.thought).map((p) => p.text).join('');
  const images = outParts.filter((p) => p.inlineData?.data).map((p) => ({ mimeType: String(p.inlineData.mimeType), data: String(p.inlineData.data) }));
  // Google bills image output tokens at their own rate. The response splits output tokens by
  // modality; without the split, a 1K image counts as 1,120 tokens (Google's figure).
  const inputTokens = usage.promptTokenCount || 0;
  const candidates = usage.candidatesTokenCount || 0;
  const details: any[] = usage.candidatesTokensDetails || [];
  const split = details.filter((d) => d.modality === 'IMAGE').reduce((a, d) => a + (d.tokenCount || 0), 0);
  const imageTokens = details.length ? split : Math.min(candidates, 1120 * images.length);
  const outputTokens = candidates + (usage.thoughtsTokenCount || 0);
  const costUsd = callCost(model, inputTokens, outputTokens, imageTokens);
  record({
    time: new Date().toISOString(), feature, model, inputTokens, outputTokens, imageTokens, images: images.length, costUsd, ms, ok: res.ok,
    note: res.ok ? candidate?.finishReason : String(body.error?.message || res.status).slice(0, 160),
  });
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${body.error?.message || 'request failed'}`);
  return { text, images, costUsd, ms, finishReason: candidate?.finishReason as string | undefined };
}

// The OpenAI chat format: OpenRouter, OpenAI and other providers. Photos go as data URLs. Image
// models answer with images in the message (OpenRouter's image output).
async function generateOpenAIStyle(feature: string, provider: string, id: string, parts: Part[], opts: GenerateOptions): Promise<Result> {
  const p = PROVIDERS[provider];
  if (!p) throw new Error(`Unknown model provider "${provider}".`);
  const key = process.env[p.keyName];
  if (!key) throw new Error(`${p.keyName} is missing. Add it to the .env file.`);
  const model = id.slice(provider.length + 1);
  const entry = CATALOGUE.find((m) => m.id === id);
  const content = parts.map((part) =>
    'text' in part ? { type: 'text', text: part.text } : { type: 'image_url', image_url: { url: `data:${part.inlineData.mimeType};base64,${part.inlineData.data}` } }
  );
  const payload: Record<string, unknown> = { model, messages: [{ role: 'user', content }], temperature: opts.temperature ?? 0.4, ...(entry?.extra || {}) };
  if (opts.json && entry?.jsonMode !== false) payload.response_format = { type: 'json_object' };
  if (opts.image) {
    payload.modalities = ['image', 'text'];
    if (opts.aspectRatio) payload.image_config = { aspect_ratio: opts.aspectRatio };
  }
  // OpenRouter: report the real cost, and use only providers that do not store or train on prompts.
  if (provider === 'openrouter') {
    payload.usage = { include: true };
    payload.provider = { data_collection: 'deny' };
  }
  const headers: Record<string, string> = { authorization: `Bearer ${key}` };
  if (provider === 'openrouter') {
    headers['x-title'] = 'Fitloom';
    headers['http-referer'] = 'https://www.fitloom.live';
  }
  const { res, body, started } = await post(feature, id, `${p.baseUrl}/chat/completions`, headers, payload, !!opts.image);
  const ms = Date.now() - started;
  const usage = body.usage || {};
  const inputTokens = usage.prompt_tokens || 0;
  const outputTokens = usage.completion_tokens || 0;
  const price = priceOf(id);
  const costUsd = typeof usage.cost === 'number' ? usage.cost : (inputTokens * price.input + outputTokens * price.output) / 1e6 + (price.perImage || 0) * (opts.image ? 1 : 0);
  const message = body.choices?.[0]?.message || {};
  const text = typeof message.content === 'string' ? message.content : Array.isArray(message.content) ? message.content.map((c: any) => c.text || '').join('') : '';
  const images = (message.images || [])
    .map((im: any) => String(im.image_url?.url || im.url || ''))
    .map((url: string) => url.match(/^data:([^;]+);base64,(.+)$/))
    .filter(Boolean)
    .map((m: RegExpMatchArray) => ({ mimeType: m[1], data: m[2] }));
  const finishReason = body.choices?.[0]?.finish_reason as string | undefined;
  record({
    time: new Date().toISOString(), feature, model: id, inputTokens, outputTokens, images: images.length, costUsd, ms, ok: res.ok,
    note: res.ok ? finishReason : String(body.error?.message || res.status).slice(0, 160),
  });
  if (!res.ok) throw new Error(`${p.name} ${res.status}: ${body.error?.message || 'request failed'}`);
  return { text, images, costUsd, ms, finishReason };
}

export function parseJson<T = any>(text: string): T {
  try {
    return JSON.parse(text);
  } catch {
    const match = text.match(/\{[\s\S]*\}/);
    if (match) return JSON.parse(match[0]);
    throw new Error('The model did not return JSON.');
  }
}
