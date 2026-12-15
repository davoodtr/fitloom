// Free-text chat. The model answers and can start one action in the extension.
import { generate, MODELS, parseJson } from './gemini.ts';

const RULES = `You are the shopping assistant inside an online store. You speak for the store, warm and brief: at most 60 words.
You can start one action per reply when the shopper asks for it:
- "advise": check size, colour match and shape match for the current product
- "tryon": show the current product on the shopper; set "size" if the shopper names one
- "goes_with": find products that go with the current product; set "want" to the kind of item if the shopper names one, for example "trousers"
- "similar": find products similar to the current product
- "add_to_cart": add the current product to the bag; set "size" if the shopper names one
- "build_outfit": build an outfit from the items in the bag
- "exchange": the shopper already bought something that does not fit; set "size" to the size they want instead, if they say it
Rules:
- Use only the product and store data given. Never invent stock, prices, delivery times or policies.
- If you do not know an answer about a policy or an order, say you will pass it to the store's team.
- Never comment on the shopper's body, weight or looks.
Return only JSON: {"reply":"...","action":null} or {"reply":"...","action":{"type":"...","want":"...","size":"..."}}`;

export async function chat(body: { messages?: { role: string; text: string }[]; page?: any; profile?: any }) {
  const messages = (body.messages || []).slice(-10);
  if (!messages.length) throw new Error('Type a message first.');
  const shopper = { ...(body.profile || {}) };
  delete shopper.photo;
  const conversation = messages.map((m) => `${m.role === 'user' ? 'Shopper' : 'Assistant'}: ${m.text}`).join('\n');

  const result = await generate(
    'chat',
    MODELS.text,
    [
      {
        text: `${RULES}\n\nPage:\n${JSON.stringify(body.page || {})}\n\nShopper profile:\n${JSON.stringify(shopper)}\n\nConversation:\n${conversation}\n\nReply as the assistant.`,
      },
    ],
    { json: true, temperature: 0.5 },
  );
  const out = parseJson<{ reply?: string; action?: any }>(result.text);
  return { reply: out.reply || '', action: out.action || null, costUsd: result.costUsd, ms: result.ms };
}
