// The models the seller pages can switch between, their providers and their list prices.
// A model id is "provider:model". Gemini models have no prefix. Prices are USD per 1M tokens,
// plus a fixed price per image where the provider charges one. Check each price page before a launch.

export type ModelEntry = {
  id: string;
  kind: 'text' | 'image';
  label: string;
  // USD per 1M tokens: input, text and thinking output, image output (Gemini bills image tokens apart).
  // perImage: a fixed price per image where a provider charges one.
  price: { input: number; output: number; imageOutput?: number; perImage?: number };
  // Accepts response_format json_object (OpenAI chat format only).
  jsonMode?: boolean;
  // Extra request fields for this model, for example reasoning_effort.
  extra?: Record<string, unknown>;
  note?: string;
};

export const PROVIDERS: Record<string, { name: string; baseUrl: string; keyName: string; keyPage: string }> = {
  gemini: { name: 'Google Gemini', baseUrl: 'https://generativelanguage.googleapis.com', keyName: 'GEMINI_API_KEY', keyPage: 'https://aistudio.google.com/apikey' },
  openrouter: { name: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', keyName: 'OPENROUTER_API_KEY', keyPage: 'https://openrouter.ai/settings/keys' },
  openai: { name: 'OpenAI', baseUrl: 'https://api.openai.com/v1', keyName: 'OPENAI_API_KEY', keyPage: 'https://platform.openai.com/api-keys' },
};

export const providerOf = (id: string) => (id.includes(':') ? id.split(':')[0] : 'gemini');

// Prices from each provider's price page, read Dec 15, 2026 (docs/MODEL-OPTIONS.md).
export const CATALOGUE: ModelEntry[] = [
  { id: 'gemini-3.1-flash-lite', kind: 'text', label: 'Gemini 3.1 Flash-Lite', price: { input: 0.25, output: 1.5 }, note: "Today's default." },
  { id: 'gemini-3.5-flash-lite', kind: 'text', label: 'Gemini 3.5 Flash-Lite', price: { input: 0.3, output: 2.5 }, note: 'Newer, and costs more.' },
  { id: 'openai:gpt-6-luna', kind: 'text', label: 'GPT-6 Luna', price: { input: 0.1, output: 0.5 }, jsonMode: true, extra: { reasoning_effort: 'none' }, note: 'Needs an OpenAI key. Does not train on API data unless you opt in.' },
  { id: 'gemini-3.1-flash-image', kind: 'image', label: 'Gemini 3.1 Flash Image', price: { input: 0.5, output: 3, imageOutput: 60 }, note: "Today's default. Keeps the shopper's likeness." },
  // Minimal thinking: in our Dec 15 test it cut the time to 10-13 s and the cost to about USD 0.04, with the likeness kept.
  { id: 'gemini-nano-banana-3', kind: 'image', label: 'Gemini Nano Banana 3', price: { input: 1.5, output: 7.5, imageOutput: 30 }, extra: { thinkingConfig: { thinkingLevel: 'MINIMAL' } }, note: 'Same key. Kept the likeness in our test, about 10-13 s.' },
  { id: 'gemini-nano-banana-2.1', kind: 'image', label: 'Gemini Nano Banana 2.1', price: { input: 1.5, output: 7.5, imageOutput: 30 }, note: 'Same key and price as Nano Banana 3. Kept the likeness in our test, but slower: 16-18 s.' },
  { id: 'gemini-3.1-flash-lite-image', kind: 'image', label: 'Gemini 3.1 Flash-Lite Image', price: { input: 0.25, output: 1.5, imageOutput: 30 }, note: 'Cheapest Gemini image model, but it copied props from product photos in our tests.' },
];

// Our measured average sizes, for the price of one call: an advice answer, and one try-on image
// (about 2,000 input tokens for the photos and prompt, a 1K image of 1,120 image tokens on Gemini,
// and about 400 text and thinking tokens, as measured on Dec 15).
export const TYPICAL = { text: { input: 2300, output: 200, image: 0 }, image: { input: 2000, output: 400, image: 1120 } };
export function estimateUsd(entry: ModelEntry) {
  const t = TYPICAL[entry.kind];
  const p = entry.price;
  const imageTokens = entry.kind === 'image' && !p.perImage ? t.image * (p.imageOutput ?? p.output) : 0;
  return (t.input * p.input + t.output * p.output + imageTokens) / 1e6 + (entry.kind === 'image' ? p.perImage || 0 : 0);
}
