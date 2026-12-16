# How the ROI calculator works out Fitloom's numbers

Dec 16. The calculator is `roi-calculator.html` (also live at https://www.fitloom.live/roi). Sources are in the key at the end.

## Summary

- The merchant enters only store numbers: visitors, conversion, order value, margin and returns. The calculator works out Fitloom's use and effect from public benchmarks, in three scenarios.
- It keeps three layers apart, like the best competitor calculators: who uses Fitloom, what it does for them, and a check of the whole-store result against independent tests.
- In the Expected case, 4% of visitors use Fitloom and make 0.41 try-ons each, and they buy 12.3% more often. That is 0.49% more orders for the whole store, below the 2.1% that Zalando's size advice gave its whole test group.
- A merchant with real data can switch to "Use my own numbers".

## Layer 1: who uses Fitloom

| Step | Cautious | Expected | Strong | Basis |
|---|---:|---:|---:|---|
| Visits that see a product page | 40% | 50% | 60% | About 1 in 3 visits starts on a product page [Contentsquare]; funnel guides say 40-60% [Elogic] |
| Product-page viewers who use Fitloom | 3% | 8% | 15% | Size tools reach 3-6% on luxury sites [Measmerize]; 7.3% of ordered items used a size finder [JIK 2025]; vendors claim 25-40% [Yoursizer]. Fitloom's fit line sits on every product page, which helps shoppers find it |
| Product-page viewers who click try-on | 2% | 5% | 10% | No measurement exists; a vendor calls 8-15% "healthy" [TryOn Virtual]. This is the weakest step |
| Clickers who add a photo | 30% | 40% | 45% | 41.9% across 330,000+ sessions [GenLook] |
| Photo adders who get an image | 85% | 92% | 95% | About 92% [GenLook] |
| Images per shopper who tries on | 1.4 | 1.8 | 2.2 | 1.8, and 34% make 2 or more [GenLook] |

What the calculator derives:
- Visitors who use Fitloom = product-page share × use share: 1.2%, 4.0% and 9.0%.
- Users who try on = click × photo × image ÷ use share: 17%, 23% and 29%.
- Try-ons per user: 0.24, 0.41 and 0.63. These drive the try-on cost.

For a cross-check, GenLook's stores made 282,000 try-ons in about 20 million sessions: 1.4 for each 100 sessions. The Expected case gives 1.6 for each 100 visits.

## Layer 2: what Fitloom does for its users

Effects are relative changes for Fitloom users. Size advice applies to every user; users who try on get an extra effect.

| Effect | Cautious | Expected | Strong | Basis |
|---|---:|---:|---:|---|
| Size advice: more orders | 5% | 10% | 20% | Zalando's A/B tests: +2.1% for the whole test group, with exposure not reported [Zalando KDD]. Vendors report users buying 2-4 times as often as non-users [True Fit, Easysize], but shoppers choose to use the tools. Bold Metrics' own calculator counts only 35% of such a gap |
| Try-on: extra orders | 3% | 10% | 25% | Users add to cart at 33.3% against 11.3% for non-users, which GenLook says is not causal [GenLook]. No randomised test exists |
| Size advice: bigger orders | 0% | 2% | 5% | Zalando's revenue per visit rose by the same 2.1% as conversion, so order value stayed flat [Zalando KDD] |
| Try-on: extra order value | 0% | 3% | 8% | Median order $64 against $52 for non-users, descriptive only [GenLook] |
| Size advice: fewer size returns | 0% | 5% | 10% | Personal size advice cut size returns by less than 0.5% (not significant); "runs small or large" flags cut them 3.8-6.6% [Zalando KDD]; Zalando's size tools prevented 8% of size-related returns in 2025 [Zalando 2026] |
| Try-on: extra fewer returns | 0% | 3% | 10% | Try-on shows the look more than the fit; Zalando reports pilots with up to 40% fewer returns, with no method [Zalando 2026] |

What the calculator derives for each user: 5.5%, 12.3% and 27.1% more orders; 0%, 2.7% and 7.3% bigger orders; 0%, 5.7% and 12.9% fewer size and fit returns.

## Layer 3: the whole-store check

The calculator shows use × effect as a whole-store figure, so a merchant can compare it with tests of whole stores.

| | Cautious | Expected | Strong |
|---|---:|---:|---:|
| Whole store: more orders | 0.07% | 0.49% | 2.44% |

- The only independent test of this kind, Zalando's, found +2.1% for the whole test group [Zalando KDD].
- Vendors report more: +6% revenue after returns in an A/B test at The ICONIC [Fit Analytics], an average of +4-6% conversion [Fit Analytics], and 1-6% or more [True Fit].
- Expected stays well below all of these. Strong sits near the low end of the vendor range.

## What we took from competitor calculators

- **Bold Metrics** keeps use (5% of sessions), effect (users convert 4 times as often) and a realism discount (35% of the lift) apart. We keep the same three layers.
- **Zipchat** names the study and the dates behind each default. We give a basis for each step on the page.
- **Rebuy** shows Low, Average and High. We show Cautious, Expected and Strong.
- **CommerceGurus** shows payback. We show how many days it takes to pay back each month's cost.
- We avoid three common faults. Gorgias makes the merchant type the uplift, and iAdvize adds 15% to every order. Bold Metrics values an avoided return at the full order value. We count a return at its handling cost only, and we leave out the sale a return would lose.
- No competitor shows a confidence range. Fitloom's dashboard measures the real effect against 10% of visitors who never see it.

## Gaps

- No randomised test exists for try-on on the shopper's own photo, or for outfit features.
- No source measures how many product-page viewers click a try-on button.
- The Gallino and Moreno field study found that a virtual fit tool raised conversion and order value and cut returns, but its effect sizes sit behind a paywall [Gallino and Moreno].
- The product-page share comes from data across all industries, not from fashion alone.

## Source key

- [Contentsquare] Digital Experience Benchmark 2026, 6,500+ sites: contentsquare.com/blog/digital-experience-benchmark-statistics-2026/
- [Elogic] Funnel guidance, cited at metricuno.com/funnel-benchmarks
- [Measmerize] Whitepaper on sizing: measmerize.com/whitepapers/solving-sizing
- [JIK 2025] Patel, Karlsson and Oghazi, Journal of Innovation & Knowledge, 2025, 496,365 items at a Swedish retailer (observational)
- [Yoursizer] yoursizer.com/blog/driving-adoption-of-your-size-recommender (vendor)
- [TryOn Virtual] tryonvirtual.com/blog/shopify-virtual-try-on-roi-guide (vendor targets)
- [GenLook] State of Virtual Try-On, Q3 2026, 890 stores: genlook.app/reports/state-of-virtual-try-on (vendor; users against non-users)
- [Zalando KDD] Nestler et al., KDD 2021, A/B tests with 180,000-720,000 customers per group: arxiv.org/abs/2106.03532
- [Zalando 2026] corporate.zalando.com/en/technology/how-zalando-uses-technology-help-customers-find-right-size (company statement, Jun 22)
- [Fit Analytics] fitanalytics.com/case-studies/the-iconic and fitanalytics.com/fit-finder (vendor)
- [True Fit] truefit.com/fit-intelligence-spec (vendor)
- [Easysize] apps.shopify.com/fit-quiz (vendor; users against non-users)
- [Gallino and Moreno] Manufacturing & Service Operations Management 20(4), 2018: doi.org/10.1287/msom.2017.0686
- Competitor calculators: boldmetrics.com/fit-returns-calculator, zipchat.ai/roi-calculator, rebuyengine.com/get-started, apps.commercegurus.com/roi-calculator, gorgias.com/shopping-assistant-roi-calculator, iadvize.com/en/roi-calculator
