// Optional: suggest skin tone and undertone from the photo, only with the shopper's consent.
import { generate, MODELS, parseJson } from './gemini.ts';
import { dataUrlToPart } from './images.ts';

const PROMPT = `Estimate this person's skin tone and undertone, for clothing colour advice only.
Return only JSON: {"skinTone":"very light|light|medium|tan|brown|deep","undertone":"warm|cool|neutral","note":"<one short sentence>"}
If the face or skin is not clear, set "undertone" to "neutral" and say so in the note. Describe nothing else about the person.`;

export async function detectTone(body: { photo?: string; consent?: boolean }) {
  if (!body.consent) throw new Error('Tone detection needs your consent.');
  if (!body.photo) throw new Error('Add your photo first.');
  const result = await generate('tone from photo', MODELS.text, [{ text: PROMPT }, dataUrlToPart(body.photo)], {
    json: true,
    temperature: 0.1,
  });
  return { ...parseJson(result.text), costUsd: result.costUsd, ms: result.ms };
}
