# Shopping agent with try-on: build brief

## Goal

Shopify now gives every store free agent plumbing: catalogue search, cart, checkout and store questions. A brand will pay for an agent only if it does what the free one cannot. This agent sells fit confidence. It shows each shopper themselves in the product, says which size fits and why, and helps when an item does not fit.

## Constraints

1. It runs on a real store, with real products, stock and prices.
2. Try-on is a flow inside the agent. The shopper asks, sees themselves in the item, decides, and the agent moves them forward.
3. A merchant could deploy it. The merchant installs the app on a Shopify store and switches the agent on in Setup, which adds one line to the theme. In production this becomes a theme app extension.

## Stores

- The demo store is a paid Shopify store with the agent installed, kept password-protected. It holds 84 products: 60 womenswear products from Lucy & Yak and 24 menswear products from Shopify's Horizon theme demo shop, so a man and a woman can both demo the agent on clothes cut for them. The menswear prices are the source's dollar amounts, shown in pounds.
- Lucy & Yak (Shopify) supplied the womenswear. It sells colourful clothing with many tops, trousers and dungarees, which suits try-on, colour match and "goes with this".
- Spanx runs Siena's chat, but its storefront is a custom build on Shopify without the standard storefront endpoints. A page-reading mode for custom storefronts, and for stores not on Shopify such as Zara, is a stretch.

## Features in the first version

| # | Feature | Where | What the shopper gets |
|---|---|---|---|
| 1 | Try-on in the chat | Product page | One photo, then each product they ask about is shown on them |
| 2 | Size advice with reasons | Product page | A size, with the reasons behind it |
| 3 | Colour match and shape match | Product page | Two ratings out of 5, each with a reason, and a better option when a rating is low |
| 4 | Find a match | Product page | "Goes with this" (for example trousers for this top) and "Similar to this", 3 options each, in their size and in stock |
| 5 | Build the outfit | Cart page | They pick up to 4 cart items, press "Build" and see one image of the outfit on them |
| 6 | "It doesn't fit" exchange | Chat | Try on the next size, then book the exchange (a labelled demo scenario) |
| 7 | Arrival greeting | Product page | Shoppers who arrive from an AI assistant get fit, stock and returns answers without asking again |
| 8 | Brand styling | All pages | The panel takes the store's colours, fonts and tone |
| 9 | Backend view | Server | What the agent knew, which tools it called, and the cost and time of each step |

### Colour match and shape match

- Colour match uses the shopper's skin tone and undertone, and the garment colour. The shopper picks the tone from swatches, or opts in to detection from their photo.
- Shape match uses the shopper's measurements and fit preference, the garment's size chart, and its cut and stretch.
- Each rating is out of 5, with one reason. When a rating is below 3, the agent offers a better colour or size that is in stock.
- The agent rates the garment for the shopper. It never rates the shopper's body or looks.

### Find a match

- Matches always come from the same store.
- A one-time tagging pass labels each product image with colour, pattern, formality, occasion and shape.

### Build the outfit

- Clothing starts ticked. Items that cannot be worn are greyed out.
- The agent warns only about items that cannot be worn together, for example two pairs of trousers.

### Seller side

- Insights: how many visitors used the agent and which features; a fair test of agent on vs agent off (conversion per visitor and per visit, add to bag, average order value, revenue per visitor, refunded orders, with a 95% range and the smallest gap the test can find); visitors who used it vs did not; cost per visit, per order and as a share of revenue; the products shoppers explored; sizes recommended by section; sold-out sizes shoppers needed; pages without a size guide; questions; and visits from AI assistants.
- Conversations: each visit step by step, with the model calls and their cost.
- Catalogue: AI details per product (category, fit, stretch, fabric, colour family, occasion, pairings). The merchant approves them and they save to Shopify as metafields. The agent uses them for size advice and matching.
- Setup: store connection, agent on or off, size of the comparison group, order sync.
- Three numbers: for the shopper, the share who added to bag after a size check or try-on; for the brand, revenue per visitor with and without the agent; for Siena, model cost per shopper helped.

## Not in the first version

- Checkout inside the chat. The agent hands over to the store's checkout page.
- Voice, extra languages and loyalty.
- A fit profile that moves across brands.
- A fit check before an order ships.

## Real and sample data

| Part | Real or sample |
|---|---|
| Products, prices, stock | Real, read live from the store |
| Try-on images | Real, made from the shopper's photo |
| Cart | Real, the store's own cart |
| Checkout | Real page; the agent never places an order on a live store |
| Exchange | Sample order, with a real product, real stock and a real try-on |
| Reasons behind size advice | Real review text where available; support-ticket and return reasons are labelled sample data |

## Architecture

- `extension/core.js` is the widget. The store's theme loads it from the agent server, with `widget/env-storefront.js` for storage, server calls and tracking. It finds product and cart pages and adds the agent panel inside a Shadow DOM. It reads the store's public product and cart endpoints, and it adds items through the store's own cart. The shopper profile (photo, measurements, skin tone) stays in the browser's local storage.
- `server/` is Node and TypeScript on Vercel. It holds the Gemini key and runs the agent, try-on, ratings, matching and catalogue tagging. It logs model, tokens, cost and time for every call. It also serves the agent profile that Shopify's store tools ask for.
- The server uses the cheapest Gemini Flash tier that works for chat and tagging, and a Gemini Flash image model for try-on. If try-on quality is too low, a dedicated try-on model is the fallback.

## Privacy

- The shopper's photo stays on the device. The server sends it to the model for one request and does not keep it.
- Skin tone is sensitive data. The shopper picks it or opts in to detection, and the result stays on the device.
- The profile has one button that deletes everything.

## Cost

The build stays under about USD 20. The widget caches try-on images and advice on the shopper's device, by photo, product and size, so the server keeps nothing personal.

## Milestones

1. Try-on quality test: 10 products, 5 pairs and 3 full looks. This test decides between Gemini and a dedicated try-on model.
2. Product page: panel, try-on, size advice, colour match and shape match.
3. Find a match.
4. Build the outfit.
5. Exchange scenario, arrival greeting and brand styling.
6. Backend view, write-up and commercial kit.

## Assumptions

Add each assumption here with its date, as it is made.

- 2026-12-15: Text uses gemini-3.1-flash-lite, the fastest Flash-Lite model in a test (about 0.7 s). Backups are gemini-3.5-flash-lite and gemini-flash-lite-latest, because the default Flash-Lite model was overloaded that day.
- 2026-12-15: Try-on uses gemini-3.1-flash-image and edits the shopper's own photo, so the face, body, pose and background stay the same. The cheaper gemini-3.1-flash-lite-image added props from the product photos (a scarf, flowers), so it is now a backup. Image models have no free quota, so the key needs billing.
- 2026-12-15: The agent recommends the size that fits even when it is sold out, then offers similar items in that size. A sold-out size is a stock problem, not a fit answer.
- 2026-12-15: The page's default variant is not treated as the shopper's choice, because most product pages preselect a size.
- 2026-12-15: Without a size guide on the page, size confidence is capped at medium.
- 2026-12-15: Shopify stopped new admin-created custom apps on Jan 1, 2026. The app is a Dev Dashboard app; the server gets Admin API access with the client credentials grant, or with Shopify sign-in when the store is outside the app's organization.
- 2026-12-15: 10% of visitors form a comparison group that never sees the agent. Cart tags carry the visit and group into each order, so revenue per visitor can be compared without last-click credit.
- 2026-12-15: Events store what shoppers did and asked, never photos, measurements, gender or skin tones.
- 2026-12-15: The fit profile asks for gender (man, woman, non-binary, prefer not to say), a letter size, a UK size and a UK shoe size, then optional measurements. Gender is used only to read men's and women's cuts and sizes.
- 2026-12-15: One store can sell both sections. "Goes with this" and "Similar to this" put the shopper's own section first, because the outfit is shown on the shopper's body.
- 2026-12-15: Catalogue details carry the cut (womenswear, menswear, unisex). A cut made for another gender scores 3 at most for shape, 2 at most when slim, and the agent gives a converted size. A unisex cut has no limit.
- 2026-12-15: The Insights sample data uses modest rates and is always labelled, so it never reads as a result. It holds 30,000 made-up visits with the store's own products, prices and sizes, and its seed keeps the made-up gap inside chance.
- 2026-12-15: Insights counts visitors (one browser, a random ID with no personal data) and visits (a visit ends after 30 minutes without activity). The comparison group is decided per browser, so the fair test reads per visitor. In production, the IDs follow the store's cookie consent.
- 2026-12-15: A visitor used the agent when they opened it, used a feature, or saw their own size on a product page.
- 2026-12-15: Order value is the order's items after discounts, before shipping. An order counts as refunded when it has any refund. Orders link to visits through cart tags.
- 2026-12-15: The fair test gives a verdict only from 30 orders in each group. Model costs are estimates from list prices, in US dollars, converted at the European Central Bank rate.
- 2026-12-15: The agent runs on a DigitalOcean server (1 GB, London, $6 a month) behind Caddy at https://188-166-168-136.sslip.io, not on a laptop: it stays on for reviewers, keeps one fixed address for the Shopify app, and keeps its data file on a normal disk. A free sslip.io name gives https without buying a domain.
- 2026-12-15: The product name is Fitloom. The domain fitloom.live (Namecheap, $3.18 for the first year, auto-renew off) points at the server through DigitalOcean DNS. The main address is https://www.fitloom.live; the bare domain serves the same agent.
- 2026-12-15: The seller pages open inside Shopify admin (App Bridge). Seller data needs a Shopify session token; shopper calls must name the store and have an hourly limit per address.
- 2026-12-16: Fitloom ships only as a Shopify app. The Chrome demo extension is removed. Its environment file is now `server/scripts/preview-env.js`, a test tool for the store mirror.
- 2026-12-16: The brand is Loom (brand/README.md): a thread f logo, midnight, cloud, violet, coral and mint, and Sora headings. The widget keeps each store's own look.
- 2026-12-16: A size check needs one size the shopper knows. The fit line on the product page asks for the usual letter size in one tap; gender, measurements and skin tone are optional. Colour advice shows only with a skin tone.
- 2026-12-16: Before launch only staff see Fitloom (with ?fit_agent=on). Launch turns on the 10% comparison group. The demo store counts as launched.
- 2026-12-16: Support covers delivery and returns from the store's own policy pages, order status from the order number and email, and a hand-off to the store's chat app or contact page. The agent still never invents a policy.
- 2026-12-16: "How did it fit?" asks on a later visit about items Fitloom put in the bag, after checkout has emptied the bag. The answers change the fit hint and the size advice from 5 answers on.
- 2026-12-16: "It doesn't fit" stays a labelled demo: a real exchange needs the write_returns scope and a returns app.
- 2026-12-16: Size comes first. In the shopper survey (8 answers), 5 of 8 would not add a photo, and 7 of 8 use the size guide. The floating button now says "Find my size"; "See it on me" is highlighted right after the size answer, with the privacy promise beside it.
