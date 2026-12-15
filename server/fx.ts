// Exchange rate to compare model costs (billed in US dollars) with store revenue.
// Source: European Central Bank reference rates, through the free frankfurter.dev service. Cached 12 hours.
type Rate = { rate: number; date: string; source: string };
const cache = new Map<string, Rate & { at: number }>();

export async function usdTo(currency: string): Promise<Rate | null> {
  if (!currency || currency === 'USD') return { rate: 1, date: '', source: 'none needed' };
  const saved = cache.get(currency);
  if (saved && Date.now() - saved.at < 12 * 60 * 60 * 1000) return saved;
  try {
    const res = await fetch(`https://api.frankfurter.dev/v1/latest?base=USD&symbols=${encodeURIComponent(currency)}`, {
      signal: AbortSignal.timeout(4000),
    });
    const data: any = await res.json();
    const rate = Number(data?.rates?.[currency]);
    if (!rate) return null;
    const entry = { rate, date: String(data.date || ''), source: 'European Central Bank', at: Date.now() };
    cache.set(currency, entry);
    return entry;
  } catch {
    return null;
  }
}
