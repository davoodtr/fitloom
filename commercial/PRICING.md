# Fitloom pricing

Draft, Dec 16. Prices are in US dollars a month, because Shopify bills apps in US dollars. On Dec 16 the plan prices came down to answer GenLook (see "How the price compares").

## Summary

Fitloom charges a small monthly plan by store size, with some try-ons included, and a fee for each extra try-on. Size advice, colour and cut ratings, matching, chat and the dashboard have no limit in any plan.

| Plan | Price a month | Visitors a month | Try-ons included | Each extra try-on |
|---|---:|---:|---:|---:|
| Free trial | $0 for 14 days | Any | 100 | None |
| Starter | $39 | Up to 20,000 | 300 | $0.12 |
| Growth | $149 | Up to 150,000 | 1,500 | $0.10 |
| Scale | From $599, billed yearly | More than 150,000 | 6,000 | From $0.08 |

Two promises come with every plan:
- **A cap on extra try-ons.** The merchant sets a monthly limit for extra try-on fees. At the limit, try-on pauses until the next month, and size advice goes on.
- **Proof or refund.** We refund the plan fees for the first 60 days live if the dashboard's comparison test shows a loss in that time. A loss means that the whole 95% range of the net gain is below zero.

## Why try-ons are the unit we charge for

- **Try-on is the cost.** One try-on image costs about $0.041 with Nano Banana 3, the live model since Dec 16 (the earlier model cost $0.068). A text answer costs $0.0003-0.001, so text features can be unlimited.
- **The bill follows use.** On-site assistants reach few visitors: 0.2-0.8% for chat assistants in vendor data. A big flat fee would charge a store with low use as much as one with high use. A small plan fee plus try-ons keeps the merchant's break-even at about the same lift for any level of use.
- **Try-on is the moment of value.** It is the step where a shopper sees the item on themselves, and it leads to the outfit and the add to bag.
- **The merchant controls it.** The cap and the plan size keep the bill predictable. Repeat views of the same try-on are free, because the shopper's device keeps them.

## What it costs us to serve

Measured on the live agent, Dec 15-16.

| Item | Cost |
|---|---:|
| One try-on, Nano Banana 3 with minimal thinking (live since Dec 16; live test $0.041) | $0.040-0.042 |
| One try-on, gemini-3.1-flash-image (the earlier model) | $0.068 |
| One size, colour and cut check | $0.00087 |
| One "goes with this" or "similar" search | $0.00101 |
| One chat answer | $0.0003 |
| Server per store (planning figure) | $5 a month |

Gross margin per plan, at the Expected benchmarks of the ROI calculator: 4% of visitors use Fitloom, each user makes 0.41 try-ons, and each user costs $0.002 in text calls. The beta will measure the real figures.

| Store | Plan | Try-ons | Revenue | Gross margin |
|---|---|---:|---:|---:|
| 10,000 visitors | Starter | 164 | $39 | 68% |
| 20,000 visitors | Starter | 328 | $42.36 | 53% |
| 50,000 visitors | Growth | 820 | $149 | 71% |
| 100,000 visitors | Growth | 1,640 | $163 | 51% |
| 400,000 visitors | Scale | 6,560 | $643.80 | 53% |

The lower prices cost margin: about 51-53% at the top of each visitor band, and 68-71% lower in the band. Margins rise as model prices fall, and the cap on extra try-ons protects both sides.

## Does it pay for the merchant?

The example store has 100,000 visitors a month, a 2% conversion rate, an average order of £80, a 60% margin and 25% of orders returned. It is on the Growth plan. The ROI calculator works out Fitloom's use and effect from public benchmarks, for three scenarios:

| Scenario | Visitors who use Fitloom | Try-ons a month | More orders from users | Bigger orders | Fewer fit returns | Whole store: more orders | Fitloom cost | Net a month |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Cautious | 1.2% | 288 | 5.5% | 0% | 0% | 0.07% | £116 | −£53 |
| Expected | 4.0% | 1,640 | 12.3% | 2.7% | 5.7% | 0.49% | £127 | +£469 |
| Strong | 9.0% | 5,670 | 27.1% | 7.3% | 12.9% | 2.44% | £441 | +£2,746 |

Each effect is a relative change. For example, 12.3% more orders means 1.123 times the orders that Fitloom users would place without it.

- **Fitloom breaks even when its users buy 3.3% more often** than they would without it, before any gain in order size or returns. For the whole store, that is 0.13% more orders.
- **How the calculator gets these numbers.** It multiplies a funnel: visits that see a product page (40-60%), product-page viewers who use Fitloom (3-15%), and the try-on steps from GenLook's report on 890 stores (41.9% add a photo, about 92% get an image, 1.8 images each). The effects on users start from Zalando's A/B tests and count only a small part of the gap that vendors report between users and non-users, because shoppers choose to use these tools. In the Expected case, the whole store gets 0.49% more orders, below the 2.1% that Zalando's size advice gave its whole test group. The full reasoning is in `ROI-BENCHMARKS.md`.
- **What we still need to learn.** No public source gives an independent effect of try-on on the shopper's own photo, and no source measures how many shoppers click a try-on button. The Fitloom dashboard measures both against a comparison group of 10% of visitors.

## How the price compares

Prices from the Shopify App Store and vendor pages, read Dec 15.

| Product | What it sells | Price a month |
|---|---|---|
| GenLook | Try-on, plus size advice with reasons and outfits (beta, from Growth) | Free for 10 try-ons; $19.99 for 100, $29 for 300, $79 for 1,000, then $0.17-0.08 each |
| Antla | Try-on | $19.99-199.99 for 100-2,000 try-ons, then $0.16-0.10 each |
| FITS AI | Try-on (Nano Banana), analytics, email capture | Free for 20 try-ons; $19 for 200; $100 for 1,000 (listing read Dec 16) |
| Tryvio | Try-on with a bundle offer | $39-399; extra try-ons $0.22-0.11, capped at $200-500; plus 1% of upsell orders |
| FASHN API | Try-on model only | $0.075 an image |
| Google Vertex AI Virtual Try-On | Try-on model only | $0.06 an image |
| Kiwi Sizing | Size charts and size advice | Free-$26.99; the top plans add fees by order volume |
| Easysize | Size advice from orders and returns | $29-249, plus $0.15 for each add to cart after a size recommendation |
| True Fit | Fit profiles and a fit agent | $1,000 for up to 150,000 orders a year |
| Rep AI | AI sales assistant | $19-46 for 3,000 sessions, or $12 for each 1,000 sessions |
| Zipchat | AI sales assistant | Free for about 50 chats; $80, $300 or $600 for about 300, 1,250 or 2,500 chats |
| Gorgias AI Agent | Support and shopping assistant | Helpdesk $10-900, plus $0.90-1.00 for each automated interaction |
| Siena AI | Support platform with a Shopping Agent | Per ticket, plus a fee for each agent task; no public rates |
| Shopify Inbox agent | On-site AI sales assistant | Free |

What this means:
- **The fee for an extra try-on ($0.12-0.08) sits inside the try-on apps' range ($0.22-0.08).**
- **The plans cost more than try-on-only apps,** because they add size advice, outfits and the dashboard with its comparison test. They cost far less than True Fit.
- **The free Shopify Inbox agent sets the floor for chat.** Fitloom charges for fit and try-on, which the free agent does not do.
- **GenLook is the closest match, so the prices came down on Dec 16.** GenLook charges $29 a month for 300 try-ons with size advice (beta); Fitloom Starter is now $39 for 300. At 1,500 try-ons a month, GenLook costs $119 (Pro plus extra try-ons) against $149 for Fitloom Growth. The gap of about 25-35% pays for the outfit from the cart, the product details the merchant approves, and the comparison test that proves the effect.
- **Billing changes cause most of Kiwi Sizing's recent low reviews,** so the plans and the cap must stay simple.

## How Siena would sell it

Siena prices its platform per ticket and each agent per unit of work. Fitloom fits that model as one more agent, priced per try-on. Siena's Shopping Agent has no fit or try-on today, while many of its customers sell clothing, for example Spanx, FIGS and Comfrt. For a Siena customer, Fitloom could come as an add-on with the same try-on fee and no extra plan fee.

## Options I rejected

- **A share of revenue from orders that used Fitloom.** The merchant would pay for orders that would have happened anyway. Most AI assistants count any order 1-3 days after a chat. A share of the measured extra revenue is fairer, but the comparison group is too small to read it reliably in most months.
- **A large flat fee.** A store where few shoppers use Fitloom would pay as much as a busy one, and the break-even would move with use.
- **Usage only, with no plan fee.** Bills would move every month, and a quiet month would not cover support and hosting.
- **A free plan.** Every try-on costs money, so a free plan has a real cost per store. The 14-day trial and free development stores for testing do the same job.

## How billing works in Shopify

- In the App Store, all charges go through Shopify App Pricing. It supports monthly and yearly plans, free trials and usage charges, with up to 8 public plans. A usage charge has a cap for each 30-day cycle, and Shopify tells the app when use reaches 90% of the cap. Merchants pay on their Shopify invoice.
- Shopify takes 0% of the first $1,000,000 of lifetime app revenue and 15% above that, plus a 2.9% processing fee on all billing.
- Today's app is a custom app for one store, which cannot use Shopify billing. During the beta it stays free, as the landing page says.

## What would change these prices

- **Measured use in the beta.** The share of visitors who use Fitloom, and the try-ons for each user.
- **Model prices.** A cheaper try-on model lowers the fee for each extra try-on.
- **The measured effect.** If the comparison test shows a large gain, the plan fees can move up.

## Sources

- Shopify billing: [Shopify App Pricing](https://shopify.dev/docs/apps/launch/billing/managed-pricing), [usage-based subscriptions](https://shopify.dev/docs/apps/launch/billing/manual-pricing/subscription-billing/create-usage-based-subscriptions), [revenue share](https://shopify.dev/docs/apps/launch/distribution/revenue-share).
- App prices: Shopify App Store listings for [GenLook](https://apps.shopify.com/genlook-virtual-try-on), [Antla](https://apps.shopify.com/antla), [Tryvio](https://apps.shopify.com/tryvio), [Kiwi Sizing](https://apps.shopify.com/kiwi-sizing), [Easysize](https://apps.shopify.com/fit-quiz), [True Fit](https://apps.shopify.com/truefit), [Rep AI](https://apps.shopify.com/rep-ai-sales-associate), [Zipchat](https://apps.shopify.com/zipchat) and [Shopify Inbox](https://apps.shopify.com/chat); [FASHN API](https://fashn.ai/products/api); [Vertex AI pricing](https://cloud.google.com/vertex-ai/generative-ai/pricing); [Gorgias pricing](https://www.gorgias.com/pricing); [Siena pricing](https://siena.cx/pricing).
- Effects: [Zalando size advice A/B tests, KDD 2021](https://arxiv.org/abs/2106.03532); [FindMine complete-the-look case study](https://www.casestudies.com/company/findmine/case-study/adorn-yourself-with-complete-the-look); [Fit Analytics ARMEDANGELS case study](https://fitanalytics.com/case-studies/armedangels).
- Use: [alby](https://alby.com/?p=924) and [Alhena](https://alhena.ai/blog/llm-engagement-rate-ecommerce-channel-benchmarks/) engagement data.
