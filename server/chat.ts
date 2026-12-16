// Free-text chat. The model answers and can start one action in the widget. It sells (size, try-on,
// matches, outfits) and supports (delivery, returns, order status, a hand-off to the store's team).
import { generate, MODELS, parseJson } from './gemini.ts';
import { getCorrections } from './controls.ts';
import { getEnrichment } from './db.ts';

const RULES = `You are the shopping assistant inside an online store. You speak for the store, warm and brief: at most 60 words.
Reply in the language the shopper writes in.
You can start one action per reply when the shopper asks for it:
- "advise": check size, colour match and shape match for the current product
- "tryon": show the current product on the shopper; set "size" if the shopper names one
- "goes_with": find products that go with the current product; set "want" to the kind of item if the shopper names one, for example "trousers"
- "similar": find products similar to the current product
- "add_to_cart": add the current product to the bag; set "size" if the shopper names one
- "build_outfit": build an outfit from the items in the bag
- "exchange": the shopper already bought something that does not fit; set "size" to the size they want instead, if they say it
- "order_status": the shopper asks where their order is, when it arrives, or for tracking. Say you can check it with their order number and email
- "contact": the shopper asks for a person, or you cannot answer from the data given
Rules:
- Use only the product, catalogue details, store policy and store answer data given. Never invent stock, prices, delivery times, order details or policies.
- Fit, cut, stretch and fabric: use only the catalogue details and the product description. If they do not say, say so plainly, and offer to show it on the shopper ("tryon") or to check their size ("advise"). Never guess a fit such as "regular" or "oversized".
- Delivery and returns: answer from the store's policies when they are given, and say it comes from the store's policy. If the policy does not answer it, use "contact".
- When the store wrote an answer to the same question, give that answer.
- Never comment on the shopper's body, weight or looks.
Return only JSON: {"reply":"...","action":null} or {"reply":"...","action":{"type":"...","want":"...","size":"..."}}`;

export async function chat(body: { messages?: { role: string; text: string }[]; page?: any; profile?: any; policies?: { shipping?: string; returns?: string } }) {
  const messages = (body.messages || []).slice(-10);
  if (!messages.length) throw new Error('Type a message first.');
  const shopper = { ...(body.profile || {}) };
  delete shopper.photo;
  const conversation = messages.map((m) => `${m.role === 'user' ? 'Shopper' : 'Assistant'}: ${m.text}`).join('\n');
  const policies = body.policies || {};
  const policyText = [
    policies.shipping ? `Delivery policy: ${String(policies.shipping).slice(0, 2500)}` : 'Delivery policy: not given',
    policies.returns ? `Returns policy: ${String(policies.returns).slice(0, 2500)}` : 'Returns policy: not given',
  ].join('\n');
  // Fit details the merchant approved for this product, so fit answers come from the brand's own data.
  const handle = body.page?.product?.handle;
  const details = handle ? getEnrichment([handle])[handle] : null;
  const fitDetails =
    details && details.status === 'approved'
      ? Object.fromEntries(Object.entries({ cut: details.cut, fit: details.fit, stretch: details.stretch, fabric: details.fabric, length: details.length, fitNotes: details.fitNotes, sizing: details.sizing }).filter(([, v]) => v && v !== 'unknown'))
      : {};
  const answers = getCorrections()
    .slice(0, 30)
    .map((c) => `Q: ${c.q}\nA: ${c.a}`)
    .join('\n');

  const result = await generate(
    'chat',
    MODELS.text,
    [
      {
        text: `${RULES}\n\nPage:\n${JSON.stringify(body.page || {})}\n\nCatalogue details for this product:\n${Object.keys(fitDetails).length ? JSON.stringify(fitDetails) : 'none'}\n\nStore policies:\n${policyText}\n\nAnswers the store wrote:\n${answers || 'none'}\n\nShopper profile:\n${JSON.stringify(shopper)}\n\nConversation:\n${conversation}\n\nReply as the assistant.`,
      },
    ],
    { json: true, temperature: 0.5 },
  );
  const out = parseJson<{ reply?: string; action?: any }>(result.text);
  return { reply: out.reply || '', action: out.action || null, costUsd: result.costUsd, ms: result.ms };
}
