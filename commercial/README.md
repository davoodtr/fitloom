# Commercial kit

Dec 16, in the Loom brand (see `brand/README.md`). Every page takes its look from `brand.css`. The pricing and the ROI calculator are also live on the website: https://www.fitloom.live/pricing and https://www.fitloom.live/roi.

| File | What it is |
|---|---|
| [PRICING.md](PRICING.md) | Pricing: plans, unit costs and margins, the merchant's break-even, price benchmarks, options I rejected, and Shopify billing |
| [roi-calculator.html](roi-calculator.html) | ROI calculator: the merchant enters store numbers, and Fitloom's use and effect come from benchmarks in three scenarios, with the break-even, payback and a link that keeps the numbers |
| [ROI-BENCHMARKS.md](ROI-BENCHMARKS.md) | Where each calculator number comes from, the whole-store check, and what we took from competitor calculators |
| [one-pager.html](one-pager.html) and [one-pager.pdf](one-pager.pdf) | The seller asset: one A4 page for a brand |
| `brand.css`, `assets/` | Brand tokens and images for all three |

Open the HTML files in a browser, or serve the folder with `python3 -m http.server 8799 --directory commercial`.

Plan prices appear in these places: PRICING.md; roi-calculator.html (the `PLANS` constant and the "How Fitloom is priced" box); the pricing box in one-pager.html; and on the website `server/web/pricing.html` (plan cards and the quick estimate) and `server/web/index.html` (the cost answer in the FAQ). After a change, run `node tools/build-roi-page.mjs` to rebuild `server/web/roi.html`, then deploy.
