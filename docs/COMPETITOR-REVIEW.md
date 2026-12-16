# Fitloom against its competitors: gaps and what to build next

Dec 15. Sources are in the key at the end. "(vendor)" marks a vendor's own claim.

## Summary

- **Fitloom's combination is rare, but one app is close.** GenLook (5.0, 41 reviews, launched Sep 26, 2025) now sells try-on on the shopper's photo, size advice from the size chart "with the reason behind it" (beta) and outfits from the catalogue, from $29 a month for 300 try-ons (listing read Dec 16). It has no outfit from the cart and no comparison test of the effect. The other apps that combine two of these have 0-1 reviews.
- **The free one grew a lot in 2026.**
  - Shopify's Inbox agent is free and runs on the brand's own site. It answers sizing and returns questions, uses Shop sizes for signed-in shoppers, and checks out from the chat.
  - Google gives free try-on on the shopper's photo in 18 countries. Chrome also shows it on some brands' own product pages, but how widely is not clear.
  - Shopify lists eligible stores in ChatGPT, Copilot, Gemini and Meta by default.
- **The free one leaves five things undone.** Fitloom should sell exactly these five:
  - fit advice from the brand's own size and returns data
  - a whole outfit from the cart, on the shopper
  - a swap when an item does not fit
  - proof of the effect on revenue and refunds
  - shopper data that stays with the brand
- **The six biggest gaps, in order:**
  1. Merchant onboarding. There is no self-serve install, the widget goes in by a theme file edit, and there is no setup guide. Rivals say they go live in minutes.
  2. A low-effort size path. Today a size needs a gender and a usual size, and the fit line on the product page also needs a skin tone. Rivals ask for one garment the shopper owns, or for nothing.
  3. A learning loop. True Fit and Easysize learn from orders and returns. Fitloom does not yet.
  4. Try-on speed and trust. Fitloom takes 10-18 s. Rivals claim 9-13 s and say in the widget what happens to the photo.
  5. Hooks after a try-on: share, email, Klaviyo events, a bundle offer.
  6. Support basics: order status and returns answers, with a hand-off to the brand's support agent. Siena's "supports and sells" needs them.

## Build status, Dec 16

Of the 20 changes in sections 4 and 5, 11 are built, 8 are partly built and 1 is not built. "Partly" says what is missing. The 6 biggest gaps now stand as follows: onboarding partly built; the low-effort size path, the learning loop, photo trust and support basics built; try-on speed and the after-try-on hooks partly built.

**Shopper side**

| # | Change | Status | What is built, and what is missing |
|---|---|---|---|
| 1 | Size with one question | Built | The fit line asks "What do you usually wear?" with 6 size buttons. One tap gives the size on the product page, with no gender, measurements or skin tone. A typed size ("UK 12", "M at Zara") also works. Colour shows only when the shopper adds a skin tone. |
| 2 | A fit hint for every shopper | Built | Every product page says how the item runs, from the approved catalogue details. From 5 buyer answers, the hint comes from buyers. A size-guide click, or two size switches, opens a "Find my size" nudge. |
| 3 | Faster try-on | Partly | Nano Banana 3 takes 6-8 s in tests, with progress steps on screen. The try-on the shopper asked for starts as soon as the photo is saved. Missing: a fast first image. |
| 4 | Photo trust at upload | Built | The privacy line sits next to every photo upload. |
| 5 | Buy the whole look in one tap | Built | After a pair or outfit try-on, each piece shows with its size filled in, from the profile or from Fitloom's own size advice (for example waist sizes). One button adds the look. The reason for the pairing shows under the image. |
| 6 | After the try-on | Partly | Share: the phone's share sheet with the image and links; on a computer, the image saves, the link copies, and the shopper can email it to themselves. The merchant's look offer: a Shopify discount code, applied to the bag, with Shopify's own answer on whether it applies. Missing: "email me this look" sent by Fitloom, which needs an email service and stored consent. |
| 7 | A real exchange | Not built | Needs the write_returns access scope and a returns app. "It doesn't fit" stays a labelled demo. |
| 8 | Support basics | Built | Delivery and returns answers from the store's own policy pages. Order status from the order number and the order's email: both must match, and nothing is stored. "Talk to the team" opens the store's chat app (Shopify Inbox, Gorgias, Zendesk, Intercom, Tidio or Crisp), or its contact page. The demo store has no orders yet, so a found order is not tested on real data. |
| 9 | Languages | Partly | Answers, size reasons and match reasons follow the shopper's language or the page language. Missing: buttons and labels in other languages. |
| 10 | More places | Built | "Try on" on product cards in collections. "Build the outfit" in the slide-out cart. "How did it fit?" on a later visit, for items Fitloom put in the bag. Missing: the same question by email after delivery. |
| 11 | Fit data for AI agents | Partly | The approved fit details now have a Shopify metafield definition with storefront access, so Shopify's own search and agents can read them. Missing: a direct feed to ChatGPT or Google. |

**Merchant side**

| # | Change | Status | What is built, and what is missing |
|---|---|---|---|
| 1 | Onboarding in 5 steps | Partly | The dashboard home has the 5-step guide with live status and an action per step: switch on, draft and approve product details, add size charts, preview on a real product, launch. Before launch only staff see Fitloom. The merchant can hide the guide. Missing: install from the Shopify App Store and the theme app embed, which need the public app. |
| 2 | Controls | Built | Button text and position, try-on on or off by product group and by product (or the tag fitloom-no-tryon), a monthly try-on cap that the server enforces, collection-page buttons, the look offer, Klaviyo events and the hand-off link. |
| 3 | A funnel per feature | Built | Built before this review ("From visit to order", and add-to-bag and order rates after each feature). The new features join the table. |
| 4 | Answer quality | Built | The agent's answers show in Conversations with "Correct". A correction becomes a store answer that the agent gives from then on. A staff test chat on the dashboard home. Products can be hidden from try-on. Missing: approving outfits. |
| 5 | Marketing hooks | Partly | Klaviyo events (Fitloom Tried On, Size Checked, Added Look, Shared Look) when the store runs Klaviyo, and the look offer. Missing: email capture by Fitloom. |
| 6 | A weekly email | Partly | The weekly summary is on the dashboard home: use, sold-out sizes, pages with no size guide and questions passed to the team. Missing: sending it by email, which needs an email service. |
| 7 | More tests | Built | A button text test, one text per browser, with a verdict in Insights. |
| 8 | Shopify fit and finish | Partly | The fit-details metafield definition (made on the demo store). The widget is cached for 5 minutes and sent compressed, at about 30 KB. Missing: Shopify Billing with the cap, which needs the public app. |
| 9 | Proof as a promise | Built | The pricing page refunds the first 60 days if the dashboard shows a loss. |

The learning loop (gap 3) has its first version: buyers' fit answers change the fit hint and the size advice, and Insights shows them per product.

## 1. What Fitloom does today

**Shopper side**
- On the product page, a fit line sits above the add-to-cart button. It shows the shopper's size and colour match once they have a profile, or asks them to set one up.
- The panel gives:
  - a size with reasons and a confidence level
  - two scores out of 5, for colour and cut, with a better pick when a score is low
  - "See it on me"
  - "Goes with this" and "Similar to this", in their size and in stock
  - chat
- In the cart, "Build the outfit" shows up to 4 chosen items on the shopper. "It doesn't fit" runs a demo exchange with a sample order.
- Shoppers who arrive from an AI assistant get a welcome line. Try-on is off for underwear, shapewear and swimwear. The panel takes the store's font and button colour.
- Photos, sizes and skin tone stay on the shopper's device. English only.

**Merchant side**
- The website has a landing page, sign-up, log-in, invites and roles. A new workspace shows sample data and "Store connections open soon".
- Inside Shopify admin, the custom app for one store has five pages. Setup switches Fitloom on (by a theme file edit), sets the comparison group and syncs orders. Insights shows ROI first, agent on vs off over time, use, cost, products, sizes, sold-out sizes and questions. Conversations, Catalogue (AI details to approve, saved to Shopify) and Model calls complete the set.

## 2. The free one

| Player | What shoppers get | Where | Cost to the merchant | What the merchant controls and sees |
|---|---|---|---|---|
| Shopify Inbox agent | Product, sizing and returns answers; picks from Shop sizes and history; checkout in the chat; staff hand-off; 21 languages | Brand's site | Free | Opt-in; persona and training; little documented analytics |
| Shopify agentic storefronts | Find and buy in ChatGPT, Copilot, Google AI Mode, Gemini, Meta and Shop | Off-site | No add-on fee listed; channel fees possible | On by default; checkout switch per channel; approved store facts for agents |
| Shopify Search & Discovery, Rollouts, Sidekick | Semantic search, complementary items; theme A/B tests; AI product copy | Brand's site and admin | Included | Standard Shopify controls |
| Google try-on | One garment on the shopper's photo or selfie; 18 countries incl. the UK | Google; Chrome on some brand pages | Free | Automatic opt-in; no data to the merchant |
| Microsoft Brand agents | Answers in the brand's voice, sizing, checkout help | Brand's site | Free in beta | Assisted vs organic dashboard; chat data goes to Microsoft |
| ChatGPT, Perplexity, Copilot Checkout, Meta Muse | Shopping research and checkout in the chat | Off-site | Fees vary; a 4% ChatGPT fee was reported in January, current status not verified | Through Shopify Catalog |

What this means:
- **Chat and discovery are free now.** A paid agent cannot win on answering questions or finding products.
- **Fit is where the free one is thin.** Shopify's agent gives sizing answers, but no try-on, outfit, swap or proof. Google's try-on shows one garment with no size, off the brand's site, and the brand gets no data.
- **Shopify ships a new Edition twice a year.** Fitloom's lead must rest on data the free one cannot see. That data is the brand's size charts, fabric details and the shopper's sizes, and in time the brand's returns.

## 3. Paid competitors

| Group | Leaders | What the best do | Price a month |
|---|---|---|---|
| Size and fit | Kiwi Sizing (4.6, 1,255 reviews), Easysize, True Fit, Fit Analytics, Virtusize, Bold Metrics | One question about a garment the shopper owns (True Fit); no body data at all (Easysize); a size hint before the shopper asks (Fit Cues); a profile that learns from purchases and returns (True Fit); 49 languages (Fit Finder) | Free-$249; True Fit $1,000 |
| Try-on | Antla (5.0, 66), GenLook (5.0, 41; now also size advice and outfits, beta), FITS AI (5.0, 7; tried hands-on Dec 16, `docs/research/FITS-TRYON.md`), Tryvio; FASHN and Google Vertex as models | Live in minutes with a theme app embed (GenLook, Antla); about 9 s per image (GenLook, vendor); photo rules stated in the widget; share, email capture, Klaviyo events and discounts after a try-on (Antla, Tryvio) | Free for 20 try-ons (FITS AI); $19-399 with try-ons, then $0.08-0.22 each |
| Outfit | Rebuy (4.8, 857), Glood, Nosto, Stylitics, Dressipi | Complete-the-look on product, collection and editorial pages; outfit builder; many A/B tests; merchant approval of looks | Free-$615; enterprise by quote |
| AI sales assistants | Rep AI, Zipchat (4.8, 215, Built for Shopify), Gorgias, Tidio Lyro (4.8, 1,366), Klaviyo Customer Agent, Envive, Siena | Proactive help on hesitation, such as size-guide views (Rep AI); live in under 30 minutes (Zipchat, vendor); one-click answer fixes (Zipchat); test chats before go-live (Klaviyo, Tidio); a model per brand with tested guardrails (Envive) | Per session, chat or resolution; Siena and Envive by quote |

The two main findings:
- **Proof is rare.** Most assistants count any order within 1-3 days after a chat. Gorgias leaves refunds out. None of the size or try-on apps I read mentions a holdout. Fitloom's 10% comparison group, with refunds netted out, answers the question a merchant asks: "would these sales have happened anyway?"
- **Fit is moving into agents.** True Fit launched an AI shopping agent built on its fit data on Feb 17, and it serves that data to other agents. Siena's Shopping Agent has no fit or try-on, although Spanx, FIGS and Comfrt sell clothing. Envive also sells to Spanx. The fit slot inside Siena's own accounts is open, and others want it.

## 4. Shopper side: what to add or improve

S means up to 1 day of work, M means 2-5 days, and L means 1-3 weeks.

| # | Change | Who does it | Effort | What it moves |
|---|---|---|---|---|
| 1 | **Size with one question.** Ask "What size do you wear in a brand you own?", and give a size from the size chart and fabric with no profile. Show the size in the fit line without a skin tone, which only colour needs. Skip questions for returning shoppers | True Fit, Easysize, SmartSize | M | Share of product views with a size shown |
| 2 | **A fit hint for every shopper,** for example "Runs small: most shoppers take one size up", from the catalogue details. Open Fitloom when a shopper opens the size chart or switches sizes | Fit Analytics, True Fit, Rep AI; Zalando's "runs small or large" flags cut size returns by 3.8% in relative terms | M | Reach, fit returns |
| 3 | **Faster try-on, under 10 s.** Start when the photo is added, show a fast first image, keep the weave progress | GenLook (about 9 s, vendor), Antla | M | Try-ons finished, add to bag after a try-on |
| 4 | **Photo trust at upload.** One line: the photo stays on your device, the store never sees it, nothing trains on it, delete it any time | GenLook, FASHN, Chrome | S | Photo uploads |
| 5 | **Buy the whole look in one tap,** each item in the shopper's size, with a short reason for the outfit | Recomento, Ustyle, Stylitics | S-M | Order value |
| 6 | **After the try-on.** Share the look, "email me this look" with consent, and an optional bundle offer the merchant sets | Antla, Tryvio | M | Return visits, conversion |
| 7 | **A real exchange.** Connect "It doesn't fit" to Shopify returns or a returns app such as Loop | Siena with Loop (no try-on) | L | Exchanges kept instead of refunds |
| 8 | **Support basics.** Order status, delivery and returns answers, then a hand-off to the brand's support agent | Shopify Inbox, Rep AI, Zipchat, Gorgias | M | Fewer chats left without an answer |
| 9 | **Languages.** English only today | Shopify Inbox (21), Fit Finder (49) | M | Reach outside the UK and US |
| 10 | **More places.** "See it on me" on collection pages, the slide-out cart, and "How did it fit?" after delivery, which also feeds the learning loop | Stylitics, Rebuy | M-L | Reach, fit data |
| 11 | **Fit data for AI agents,** so a shopper who arrives from ChatGPT or Google gets the right size | True Fit, Bold Metrics | L | Conversion of AI-assistant arrivals |

## 5. Merchant side: what to add or improve

| # | Change | Who does it | Effort |
|---|---|---|---|
| 1 | **Onboarding in 5 steps or fewer.** See the flow below | GenLook, Antla, Zipchat; Built for Shopify rules | L |
| 2 | **Controls.** Products and collections, button text and position, try-on on or off by category, the monthly try-on cap | GenLook, Antla | M |
| 3 | **A funnel per feature.** Product view, Fitloom opened, size check, try-on, add to bag, order | GenLook, Antla | S-M |
| 4 | **Answer quality.** Mark an answer wrong and correct it, hide a product from try-on, approve outfits; test chats before launch | Zipchat, Recomento, Klaviyo, Tidio, Envive | M |
| 5 | **Marketing hooks.** Email capture with consent, Klaviyo events such as "tried on", discount rules | Antla, Tryvio | M |
| 6 | **A weekly email.** The ROI result, sold-out sizes, product pages with no size guide, products where advice was unsure | My idea; the data is already in Insights | S-M |
| 7 | **More tests.** A/B tests of placement and copy, on top of the comparison group | Rebuy, Stylitics, Alhena | M |
| 8 | **Shopify fit and finish.** Metafield definitions so approved details show in Shopify admin; Shopify billing with the cap; storefront speed within Shopify's limit | Built for Shopify | M |
| 9 | **Proof as a promise.** "Proof or refund", then a first named case study after the beta | Rebuy (a guarantee with no remedy) | S |

**The onboarding flow I propose**
1. **Install from Shopify.** No second sign-up; the Shopify session is the login.
2. **Switch on the app embed** with one deep link to the theme editor, with no theme file edits.
3. **Approve product details.** Fitloom drafts the top 20 products while the merchant waits, then "Approve all".
4. **Check size charts.** Fitloom lists products with no size guide, and the merchant imports charts from an image or a CSV.
5. **Preview, then launch.** Staff see Fitloom on a real product first. Launch turns on the 10% comparison group, with one line on why.

The home page shows the embed status and the setup progress, and the merchant can close the guide. The goal is live in under 15 minutes. Zipchat says "under 30 minutes" (vendor).

## 6. What to build first

**For the case this week**
1. Size with one question (shopper 1): the clearest visible gain in the demo.
2. Photo trust at upload (shopper 4): small, and it answers the privacy question.
3. The setup guide on the dashboard home, with status, even before the public app.
4. A funnel per feature in Insights.

**For the product, next.** The public app with the theme app embed and preview, the learning loop from "How did it fit?", the real exchange, and the marketing hooks.

**Later.** Languages, fit data for AI agents, and more places on the store.

## 7. A flow to show in the demo

The brief asks to point at a flow of a competitor and show where ours is better. Two flows fit:
- **"Which size should I get?" on the same product.** Shopify's free Inbox agent against Fitloom. Count the taps, and compare the answers: a general sizing answer against a size for this shopper with reasons.
- **"How will it look on me?"** Google's free try-on (one garment, on Google, no size) against Fitloom (the outfit from the bag, on the store, with the size).

Record both on the demo store before the session. Inbox's agent needs the merchant to switch it on in the Inbox app. The first one is recorded (Dec 16): `docs/research/INBOX-VS-FITLOOM.md`.

## Source key

- Shopify: [Fall '26 Edition](https://www.shopify.com/editions/fall2026) (Oct 28); [Spring '26 Edition](https://www.shopify.com/news/spring-26-edition-merchant) (Jun 17); [Inbox AI help](https://help.shopify.com/en/manual/inbox/ai); [Inbox listing](https://apps.shopify.com/chat); [how agentic commerce works](https://www.shopify.com/blog/how-agentic-commerce-works) (Nov 30); [Search & Discovery](https://www.shopify.com/search-and-discovery); [Built for Shopify requirements](https://shopify.dev/docs/apps/launch/built-for-shopify/requirements); [onboarding guidance](https://shopify.dev/docs/apps/design/user-experience/onboarding); [theme app extension deep links](https://shopify.dev/docs/apps/build/online-store/theme-app-extensions/configuration).
- Google: [try-on help](https://support.google.com/googleshopping/answer/16253678); [Chrome try-on](https://support.google.com/chrome/answer/18507944); [Merchant Center try-on](https://support.google.com/merchants/answer/14096369).
- Microsoft: [Brand agents](https://learn.microsoft.com/en-us/clarity/brand-agents/brand-agents-overview) (Jul 17).
- OpenAI: [product discovery in ChatGPT](https://openai.com/index/powering-product-discovery-in-chatgpt/) (Mar 24); [4% fee report](https://www.retailbrew.com/stories/2026/01/29/shopify-merchants-have-to-pay-an-additional-4-fee-if-customers-buy-via-chatgpt) (Jan 29).
- Size and fit: [Kiwi Sizing](https://apps.shopify.com/kiwi-sizing); [Easysize](https://apps.shopify.com/fit-quiz); [True Fit listing](https://apps.shopify.com/truefit) and [AI shopping agent](https://www.truefit.com/post/true-fit-launches-the-first-ai-shopping-agent-built-on-20-years-of-real-fit-data) (Feb 17); [Fit Finder](https://fitanalytics.com/fit-finder); [SmartSize](https://apps.shopify.com/smartsize-ai-fit-recommender).
- Try-on: [Antla](https://apps.shopify.com/antla); [GenLook](https://apps.shopify.com/genlook-virtual-try-on); [Tryvio](https://apps.shopify.com/tryvio); [FASHN API](https://fashn.ai/products/api).
- Outfit: [Rebuy](https://apps.shopify.com/rebuy); [Stylitics](https://stylitics.com/products/outfitting/); [Recomento](https://apps.shopify.com/recomento); [Ustyle](https://apps.shopify.com/ustyle-complete-look).
- AI sales assistants: [Rep AI](https://apps.shopify.com/rep-ai-sales-associate); [Zipchat](https://apps.shopify.com/zipchat); [Gorgias shopping assistant](https://docs.gorgias.com/en-US/shopping-assistant-explained-1216108); [Klaviyo Customer Agent](https://www.klaviyo.com/solutions/ai/customer-agent); [Envive](https://envive.ai); [Siena Shopping Agent](https://siena.cx/shopping-agent).
- Effects: [Zalando size advice A/B tests, KDD 2021](https://arxiv.org/abs/2106.03532).
