# Architecture record

A running record for the final technical write-up. Each entry: the date, what exists, and why. Newest last.

## Components (Dec 15, 2026)

- **Storefront widget** (`extension/core.js` with `widget/env-storefront.js`): one script, loaded by the store's theme from the agent server. Shadow DOM panel and product-page badge; fit profile and try-on images stay in the shopper's browser (localStorage).
- **Agent server** (`server/index.ts`, Node 26, no packages): shopper routes (`/api/advise`, `/api/tryon`, `/api/match`, `/api/chat`, `/api/tone`, `/api/events`), seller routes (`/api/insights`, `/api/admin/*`), the widget script, seller pages, Shopify sign-in.
- **AI**: Google Gemini by default. Text: gemini-3.1-flash-lite (backups 3.5-flash-lite, flash-lite-latest). Images: gemini-3.1-flash-image (backups 3.1-flash-lite-image, 2.5-flash-image). The Model calls page switches either model to another provider in `server/model-catalogue.ts` (OpenRouter, OpenAI); a failed call falls back to Gemini. Every call is logged with feature, model, tokens, time and estimated cost.
- **Data**: SQLite (`node:sqlite`) in `server/data/agent.db`: events, catalogue details, settings, Shopify tokens; model calls in `calls.jsonl`. No photos, measurements, gender or skin tone are stored.
- **Shopify**: Dev Dashboard app; Admin API by client credentials grant (store in the app's organization) with an OAuth backup. Products, metafields (`fit_agent.details`), theme files (widget line), orders (cart attributes link orders to visits).
- **Hosting**: DigitalOcean droplet (1 GB, London, Ubuntu 24.04) behind Caddy (Let's Encrypt). `deploy/setup-server.sh` and `deploy/deploy.sh`. Firewall allows SSH, HTTP and HTTPS only; the app runs as its own user under a hardened systemd service.
- **Domain**: fitloom.live at Namecheap (bought through Namecheap's MCP); DNS at DigitalOcean (managed through DigitalOcean's MCP). Main address www.fitloom.live.

## Decisions

- **Dec 15: one shared widget for the store and the extension.** The environment object (storage, server calls, tracking) is the only difference, so the demo tool and the product never drift apart.
- **Dec 16: the Chrome demo extension is removed.** Fitloom ships only as a Shopify app. The extension's environment file is now a test tool for the store mirror (`server/scripts/preview-env.js`).
- **Dec 16: the Loom brand.** Chosen from three directions. The logo is one thread that forms an f, drawn from code (`brand/build-logo.mjs`) so it stays sharp; colours midnight, cloud, violet, coral and mint; Sora headings served from our own server, so no request goes to Google. The storefront widget keeps the store's own look. Details in `brand/README.md`.
- **Dec 16: pricing and ROI pages on the website.** `/pricing` shows the plans for after the beta, and `/roi` is the calculator from the commercial kit with the site's header. The server reads the site's HTML files at start-up, so a page change needs a restart (the deploy script restarts it).
- **Dec 15: the shopper's profile stays on the device.** The server gets the profile only inside a request it needs for an answer and never stores it. Privacy is a product feature, and it keeps the store out of biometric-data risk.
- **Dec 15: try-on edits the shopper's own photo.** A generated person loses the likeness; editing keeps face, body and pose. The photo's shape is kept so the full body stays in frame.
- **Dec 15: the cut decides the shape score.** Catalogue details carry the cut (womenswear, menswear, unisex). A cut for another gender's frame scores 3 of 5 at most, so the rating stays honest.
- **Dec 15: a 10% comparison group per browser.** It is the fair test of the agent's effect: per-visitor conversion, order value, revenue per visitor and refunds, with a 95% range and the smallest gap the test can find. Users vs non-users is shown, labelled as self-selected.
- **Dec 15: a droplet, not serverless.** The server keeps a SQLite file and long try-on calls; a droplet runs it as is. Workers + D1 is the scale path.
- **Dec 15: Shopify session tokens for the embedded admin; a cookie session for the standalone app.** Seller data needs one of the two through the public address.
- **Dec 15: public shopper routes have guards.** Calls must name the store, and each address has an hourly limit, so the model bill stays safe.

- **Dec 15: product images are AI-made, never brand photos.** The landing page shows Fitloom's own try-on output on a made-up shopper and made-up products (`server/scripts/make-site-images.ts`, about $0.34 at Google's Dec 15 prices; first estimated at $0.22).
- **Dec 15: the website and the dashboard share one server.** `/` (landing), `/privacy`, `/terms` and `/assets/*` are static files in `server/web/`; the dashboard moved to `/app` behind login; `/admin` stays for the Shopify-embedded view and sends other visitors to `/app`.
- **Dec 15: accounts with no new packages.** `server/auth.ts`: users, workspaces, members (owner, admin, viewer), sessions and invites in SQLite. Passwords use scrypt (N=16384); session and invite tokens are 32 random bytes, stored as SHA-256 hashes. Session cookie: HttpOnly, SameSite=Lax, Secure on https, 14 days. Every form and cookie-authenticated POST must come from the site (Origin and Sec-Fetch-Site checks). Sign-up, login and invite have per-address and per-email limits. Changing a password signs out other sessions. A workspace always keeps one owner.
- **Dec 15: access is decided in one place** (`access()` in `server/index.ts`): this machine (development), a Shopify session token (embedded admin), `ADMIN_PASSWORD`, or a signed-in user. Store data needs the workspace connected to the store; sample data is open to any signed-in user; writes need admin or owner; team changes need owner.
- **Dec 15: new workspaces start with sample data.** A visitor can sign up and explore every report before a store is connected; store pages show what connecting gives.
- **Dec 15: the public image fetcher is locked down.** Product images must be https on a named host; internal and bare-IP addresses and redirects to them are refused (no server-side request forgery through the try-on route).

- **Dec 15: the App Store app is a new public app.** Research (`docs/SHOPIFY-APP-STORE.md`) shows custom distribution cannot change, client credentials do not reach merchant stores, theme file edits are not allowed, and 2026 rules require expiring tokens, an IP allowlist and a network access declaration. Phase 2 in `docs/PRODUCT-PLAN.md` follows that order.
- **Dec 15: the widget calls back the address it was loaded from.** Corporate DNS filters (Cisco Umbrella, "Newly Seen Domains") block fitloom.live for its first days. The store's theme loads the widget from the server's IP-based name, 188-166-168-136.sslip.io, which has its own certificate and passes those filters; www.fitloom.live serves the same agent. Switch the theme back with `installWidget` once the domain is trusted.

- **Dec 15: the dashboard leads with the return on investment.** Net gain = extra revenue after refunds (revenue per visitor with the agent minus without, times visitors with the agent) × the merchant's gross margin, plus returns avoided × their cost per return, minus model calls and the plan fee for the period. The 95% range combines the two gaps; the verdict says "pays for itself" only when the whole range is above zero. Margin, return cost and plan fee are the merchant's own figures (example values until saved). The ratio "back for every £1" shows only once the gain is proven, so a tiny model bill never reads as a promise.
- **Dec 15: running totals over time, from one pass over the events.** `timeline()` in `server/insights.ts` keeps per-group sums (visitors, buyers, orders, refunds, revenue and revenue squared per visitor) day by day, so each day has the Welch gap and its range without re-reading the data. The last day equals the headline test exactly. Charts start once each group has 10 orders (50 visitors for rates), because earlier points are mostly noise.
- **Dec 15: charts are hand-drawn SVG at the card's real width.** No chart library: crosshair and per-column tooltips (also by keyboard), a table view under each chart, colours checked for colour-blind separation (violet = with the agent, gray = comparison group, coral = cost). Long periods switch columns to weeks.
- **Dec 15: one model layer, many providers.** `generate()` keeps Gemini-style parts as the internal format and translates them for the OpenAI chat format (OpenRouter, OpenAI, others with the same API). OpenRouter calls ask for the real cost and only for providers that do not store or train on prompts (`data_collection: deny`), which Shopify's Partner Program Agreement 9.15 needs. The choice is saved in settings and applies at once; a model is selectable only when its provider's key is in `.env`.

- **Dec 15: model costs follow the provider's price page.** Google bills Gemini image output at its own rate (USD 60 per 1M tokens on gemini-3.1-flash-image, 1,120 tokens per 1K image), so a try-on costs about USD 0.068, not USD 0.040. `callCost()` prices image tokens apart, using the response's split by modality. `server/scripts/reprice-calls.ts` re-priced the call log, and the sample data uses the new costs. Prices live in `server/model-catalogue.ts`, with the price page date.
- **Dec 15: cheaper try-on on the same key.** gemini-nano-banana-3 with minimal thinking costs USD 0.040-0.042 per try-on and kept the likeness in a one-shopper test (`docs/MODEL-OPTIONS.md` section 6). It is in the model list; the default stays today's model until the owner switches.

- **Dec 15: the hero animation tells the whole journey, cart included.** Size, a woven try-on, both items into the bag, "Build the outfit" in the bag, then the order. The loom effect (threads and a shuttle that reveal each look row by row) is a small canvas engine in `server/web/index.html`, with no library. It runs only while the hero is on screen. Reduced motion shows the finished outfit, still. Labels match the widget ("Build the outfit", "Build", "Swap ...", "Add what's missing").

## To record next

- The multi-store design as it is built (Phase 2): token exchange, per-shop data, theme app extension, privacy webhooks, consent.
- Email provider for password reset and invites.
