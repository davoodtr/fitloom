# Commercial kit

Dec 16, in the Loom brand (see `brand/README.md`). Every page takes its look from `brand.css`. The pricing and the ROI calculator are also live on the website: https://www.fitloom.live/pricing and https://www.fitloom.live/roi.

| File | What it is |
|---|---|
| [PRICING.md](PRICING.md) | Pricing: plans, unit costs and margins, the merchant's break-even, price benchmarks, options I rejected, and Shopify billing |
| [roi-calculator.html](roi-calculator.html) | ROI calculator for a sales call: the merchant's own numbers, three effect scenarios with sources, the break-even, and a link that keeps the numbers |
| [one-pager.html](one-pager.html) and [one-pager.pdf](one-pager.pdf) | The seller asset: one A4 page for a brand |
| `brand.css`, `assets/` | Brand tokens and images for all three |

Open the HTML files in a browser, or serve the folder with `python3 -m http.server 8799 --directory commercial`.

Plan prices appear in five places: PRICING.md, the `PLANS` constant in roi-calculator.html, the pricing box in one-pager.html, and on the website in `server/web/pricing.html` and `server/web/roi.html`. A price change goes into all five, then a deploy.
