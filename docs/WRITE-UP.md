# Fitloom: the fitting room a brand would choose over the free agent

Agentic shopping case, Davood Torabzadeh, Dec 2026. Prototype: https://www.fitloom.live (site and dashboard) and the demo store, https://zigttj-8r.myshopify.com (logins in the email). Repo: https://github.com/davoodtr/fitloom.

In one sentence: Fitloom lets your shoppers see your clothes on themselves, in their size, before they buy, and shows you what that earns.

## 1. What I built, and why it ships first

Shopify now gives away the catalogue, the cart and the checkout, and its free agent answers questions. So an agent on the brand's site cannot win on answers. The free agents leave one job undone: which size fits this shopper, and how the item looks on them, from the brand's own data. Fashion loses money on that job: 52.9% of UK fashion returns are for size or fit, and one return costs £14-37 with markdown (Ingrid 2026).

Fitloom is a Shopify app that gives the agent on each product page a fitting room. It runs on a paid Shopify store with 84 real products from Lucy & Yak and Shopify's Horizon demo store, with stock and prices. One tap on their usual size gives the shopper their size in this product. They see the item on their own photo in the chat in 6-9 seconds, then the pieces that go with it, and one tap adds the whole look in their size. The agent also answers delivery, returns and order questions, and hands off to the store's team. The brand sees the lift against a 10% comparison group, with refunds taken off.

It ships first because it is the smallest product that does a job the free agent cannot, at a cost the brand can see. The price follows try-ons: the step that carries almost all the cost, and the step where the shopper decides.

## 2. The shopper's path, and what is real

A new shopper reaches the bag in 5 taps:

1. Their usual size, in the fit line. Their size for this product and a fit hint show on the page.
2. "See it on me", next to the size.
3. Choose a photo.
4. "Use this photo". The try-on starts by itself.
5. "Add M to bag".

The whole look takes 6 taps: under the photo, up to 3 pieces that go with it appear, each in stock in the shopper's size, then "See together on me" and "Add the look to bag". A returning shopper sees their size with no tap and needs 2 taps.

Against the free agent, on the same hoodie and the same four questions: Shopify Inbox's agent could not use a photo, would not turn a UK 38 coat size into a hoodie size, and twice offered the store team. Fitloom started a try-on, gave size M with its reasons, and said plainly that the store does not state the fit (`docs/research/INBOX-VS-FITLOOM.md`).

| Flow | State |
|---|---|
| Discovery: "Goes with this", "Similar to this", "Try on" on collection pages | Built end to end |
| Fit and try-on: size with reasons, colour and shape match, one item, a pair, the outfit from the bag | Built end to end |
| Cart: the whole look in one tap, "Build the outfit" in the bag and the cart drawer | Built end to end |
| Checkout | Left out on purpose |
| After purchase: "How did it fit?", order status | Built; no real order to test yet |
| Exchange ("It doesn't fit") | Stub: a labelled demo order |
| Selling to support: policy answers, a hand-off to the store's chat app | Built |

## 3. What I did not build, on purpose

- Checkout in the chat. Shopify owns that step, and a second checkout adds risk with no fit value.
- A real exchange. It needs Shopify's returns access and a returns app such as Loop.
- One fit profile across brands, and shopper accounts. The profile and the photo stay on the shopper's device.
- A Chrome extension, and the public App Store app: the custom app already proves that a merchant can install it.

## 4. The assumptions that carry the most weight

- One size the shopper knows is enough for a first answer. Gender, measurements and skin tone only sharpen it.
- The photo stays on the shopper's device. The server sends it to the model for one request and keeps no copy.
- Merchants accept that 1 visitor in 10 never sees the agent. That is the price of proof.
- The cheapest models are good enough: Gemini 3.1 Flash-Lite for text, Nano Banana 3 for try-on. Nano Banana 3 kept the likeness of one made-up shopper; a blind test is still to do.

All dated assumptions are in `BUILD-BRIEF.md`.

## 5. What the research showed

- The free floor is high. Shopify Inbox's free agent answers sizing and returns questions and checks out in the chat. Google gives free try-on on the shopper's photo in 18 countries. Shopify lists eligible stores in ChatGPT, Copilot, Gemini and Meta by default.
- Paid try-on apps sell images. FITS AI, which I tried, shows one item on the shopper's photo with the same Google model, from $19 a month for 200 try-ons, and gives no size. The closest, GenLook, adds size advice (beta) from $29 for 300. None of the size or try-on apps I read mentions a comparison group. None of the try-on apps I read shows the outfit from the bag on the shopper.
- Size advice works, but less than vendors say. Zalando's size advice raised conversion by 2.1% in relative terms, in A/B tests with more than 300,000 shoppers in each group (KDD 2021). Fit Analytics reports +4-6%.
- Siena's public Shopping Agent page shows no fit or try-on, although Siena customers such as Spanx, FIGS and Comfrt sell clothing.

**What shoppers told me, and what it changed.** Eight shoppers answered a seven-question survey on Dec 16 (seven women, one man). Fit was part of 4 of the 7 returns they described, and fabric or the look part of 4. Seven use the store's size guide, and five their usual size. One would add a photo, one only for a brand she knows, and five would not: "I wouldn't trust it." So Fitloom now gives the size first: the button says "Find my size", and "See it on me" comes right after the size, with the privacy promise beside it.

## 6. Where I went deep

**The moat, and the competitor I worry about most.** Everyone has the same models and plumbing, so the moat is data and proof. Fitloom learns how each product fits from the details the brand approves (saved to Shopify), from buyers' "How did it fit?" answers and, later, from returns. From 5 answers, the fit hint and the size advice follow the buyers. Without a person, the dashboard lists the sold-out sizes that shoppers needed, pages with no size guide and questions for the team. I worry most about Shopify, which owns the store, the free agent and the feed that AI assistants read. My answer: hold the fit data that Shopify does not keep for each brand, and publish it into Shopify's own surfaces.

**Proof, and the attribution argument.** 1 visitor in 10, chosen at random per browser, never sees Fitloom. Cart tags link each order to its visit, and refunds come off. The dashboard compares revenue per visitor in the two groups with a 95% range, from 30 orders in each group. No order counts as "influenced" because a chat came before it. So the promise is strong: a loss in the first 60 days, with the whole range below zero, refunds the plan fees.

**Pricing.** Self-serve plans by store size with try-ons included, then a fee for each extra try-on: Starter $39 a month, Growth $149, Scale from $599. During the beta, we connect each store with the brand. Text features have no limit, because an answer costs $0.0003-0.001 and a try-on about $0.041; the merchant caps extra try-ons. For a store with 100,000 visitors a month, 2% conversion, £80 orders, a 60% margin and 25% returned, the calculator's expected case costs £127 a month and nets +£469. It breaks even when Fitloom's users buy 3.3% more often than they would without it. A Siena customer could add Fitloom at the same fee per try-on, with no plan fee.

**The three numbers.** For the shopper: the share who add to bag after a size check or a try-on. For the brand: revenue per visitor with and without the agent. For Siena: model cost per shopper helped, about 2 US cents in the expected case. A feature goes if, after four weeks, fewer than 2% of the shoppers who see it use it.

**Where it sits in Siena.** Siena supports after the order; Fitloom sells fit before it. They meet at "It doesn't fit", where support ends in an exchange for the right size, shown on the shopper (a demo today).

**Models, speed and cost.** Gemini 3.1 Flash-Lite answers in about 1-2 seconds; Nano Banana 3 with minimal thinking makes a try-on in 6-9 seconds, with progress steps on screen. The fit hint needs no model call, and advice is cached on the device, so both feel instant. For production, I would blind-test two image models at about $0.016-0.018 an image on 20-30 shopper photos, and switch only if the face and body hold and the photos may lawfully go to their regions. The text model stays: a cheaper one saves only about $2 per 1,000 visits.

**What I skipped.** Theming shows in the build: on local copies of Horizon and Lucy & Yak, the agent took each store's font and colours. Shopper identity waits, because nothing asks for a login.

## 7. The next 18 months, in my view

I expect AI assistants to do more of the searching, while shoppers decide and check out on the brand's own site. So the brand's agent must meet a shopper from ChatGPT or Gemini at the fit decision, give the fit answer the assistant could not, and publish fit data where assistants read it. Fitloom does the first two today; for the third, the approved fit details sit in Shopify metafields with storefront access. The risk is Google's free try-on on brand pages. Try-on alone then becomes a commodity, and the size, the outfit and the proof stay defensible.

## 8. Roadmap

- 30 days after launch: the public app with a theme app embed and Shopify billing, the real exchange, and the weekly email.
- 90 days: try-on on a model of the shopper's size, for shoppers who will not add a photo; more than one angle; the image-model blind test; consent-based analytics for many stores.
- 12 months: returns reasons in the size advice, fit data for AI assistants, outfits that the brand approves, and interface languages.
- Rip out first: the theme-file edit, the single-store database, and the 99 KB widget file.

<p class="src"><b>Sources.</b> Ingrid, Return Economics 2026 (quoting Business of Fashion). Zalando, KDD 2021. Fit Analytics. Shopify Inbox help and Editions. Google try-on help. GenLook listing, Dec 16. Siena Shopping Agent page, Dec 15. Links are in the repo.</p>
