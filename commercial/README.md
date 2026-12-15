# Commercial kit

Draft, Dec 15. The logo, colours and type get a refresh before these files are final. Every page takes its look from `brand.css`, so the refresh changes one file.

| File | What it is |
|---|---|
| [PRICING.md](PRICING.md) | Pricing: plans, unit costs and margins, the merchant's break-even, price benchmarks, options I rejected, and Shopify billing |
| [roi-calculator.html](roi-calculator.html) | ROI calculator for a sales call: the merchant's own numbers, three effect scenarios with sources, the break-even, and a link that keeps the numbers |
| [one-pager.html](one-pager.html) and [one-pager.pdf](one-pager.pdf) | The seller asset: one A4 page for a brand |
| `brand.css`, `assets/` | Brand tokens and images for all three |

Open the HTML files in a browser, or serve the folder with `python3 -m http.server 8799 --directory commercial`.

Plan prices appear in three places: PRICING.md, the `PLANS` constant in roi-calculator.html, and the pricing box in one-pager.html. A price change goes into all three.
