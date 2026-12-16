# Fitloom

Fitloom is a Shopify app for fashion stores: an AI fitting room with a shopper side and a seller side. It runs live at https://www.fitloom.live.

## Docs

- [docs/SHOPPER-QUESTIONNAIRE.md](docs/SHOPPER-QUESTIONNAIRE.md): 7 questions for the shopper research, each tied to a hypothesis; live at /survey.
- [docs/WRITE-UP.md](docs/WRITE-UP.md): the case write-up (printable: `docs/write-up.pdf`, built by `tools/build-write-up.py`).
- [BUILD-BRIEF.md](BUILD-BRIEF.md): the product decisions.
- [docs/ARCHITECTURE-NOTES.md](docs/ARCHITECTURE-NOTES.md): architecture and the main decisions.
- [docs/PROMPTS.md](docs/PROMPTS.md): the key prompts and what each produced.
- [docs/session-log/](docs/session-log/README.md): the cleaned log of the build session.
- [docs/MODEL-OPTIONS.md](docs/MODEL-OPTIONS.md) and [docs/SHOPIFY-APP-STORE.md](docs/SHOPIFY-APP-STORE.md): research.
- [docs/COMPETITOR-REVIEW.md](docs/COMPETITOR-REVIEW.md): Fitloom against the free agents and paid apps, and what to build next.
- [commercial/](commercial/README.md): pricing, the ROI calculator and the one-pager (drafts).
- [brand/](brand/README.md): the Loom brand: logo files, colours, type and how to rebuild them.

## What it does

- **Shopper side:** a chat agent on every product page. The shopper gets a size in one tap, a fit hint, the item on their own photo, a colour and shape match, and what goes with it, then adds the whole look to the bag in one tap, each piece in their size. In the bag and the cart drawer, "Build the outfit" shows the chosen items on the shopper. It also answers delivery and returns questions from the store's policies, checks an order, hands off to the store's team, and asks "How did it fit?" on a later visit.
- **Website and accounts:** landing page at `/` (motion graphic, product story, FAQ), `/privacy`, `/terms`; sign up, log in, invites and roles; the dashboard at `/app`. Workspaces without a store explore sample data.
- **Seller side:** Home (a 5-step setup guide with live status, what is live, the last 7 days and a staff test chat), Insights (use of the agent, a fair agent-on vs agent-off test of conversion, order value and refunds, visitors who used it vs did not, cost, popular products, sizes recommended, sold-out sizes, how items fitted from buyers, pages with no size guide, a button text test, questions and AI-assistant arrivals), Conversations (each visit step by step, with the agent's answers to correct), Catalogue (AI product details the merchant approves, and size charts), Setup (store connection, controls, comparison group) and Model calls.

## How a store gets the agent

1. The merchant installs the app from Shopify's Dev Dashboard (custom distribution for one store).
2. In Setup, "Switch on" adds one line to the theme that loads `widget.js` from the agent server. In production this becomes a theme app extension that the merchant switches on in the theme editor.
3. 10% of visitors never see the agent. Every visit and its cart are tagged, so orders link back to the visit and the two groups can be compared.

## Run it

1. Add keys to `.env` (see `.env.example`): the Gemini key, and for the seller side the Shopify store name, client ID and client secret from the Dev Dashboard app. Try-on images need billing on the Gemini key.
2. Start the server: `npm start`. Seller pages: http://localhost:8787/admin
3. Load products into the store: `node server/scripts/import-products.ts lucyandyak.com 60 "Demo Store"`. For menswear, add `node server/scripts/import-products.ts theme-horizon-demo.myshopify.com 24 "Demo Store" "^Mens Apparel"`. Start a command with `DRY=1` to see the picks first. Keep the store password-protected: the product content belongs to the source brands.
4. Open Setup and press "Switch on".

## Run it online

The live agent runs at https://www.fitloom.live on a DigitalOcean server (Ubuntu 24.04, 1 GB, London), behind Caddy, which gets the https certificates. fitloom.live and the server's free name https://188-166-168-136.sslip.io serve the same agent. The domain is registered at Namecheap, and its DNS is hosted at DigitalOcean.

1. Once per server: `ssh root@<server> 'bash -s' < deploy/setup-server.sh` installs Node, Caddy, a firewall (SSH, HTTP and HTTPS only), swap and an `agent` user.
2. First copy: `deploy/deploy.sh --with-env --with-data` copies the code, the keys file and the database, then starts the service.
3. Each change after that: `deploy/deploy.sh` copies the code and restarts the agent.
4. In Shopify's Dev Dashboard, the app's URL is `https://www.fitloom.live/admin`, embedded in Shopify admin, with `https://www.fitloom.live/auth/callback` as the redirection URL.

Seller data through the public address needs Shopify admin sign-in (App Bridge session tokens) or `ADMIN_PASSWORD`. Shopper calls must name the store, and each address has an hourly limit. The SSH key for the server lives in `~/.config/siena-agent/`, outside the project.

## How it works

- `extension/core.js` is the widget; the folder name is from the first prototype. `widget/env-storefront.js` gives it storage, server calls and tracking on the store.
- The widget reads the store through Shopify's public storefront endpoints (product, cart, catalogue), and adds items to the store's own cart.
- `server/` calls Gemini: a Flash-Lite text model for advice, matching, chat and catalogue details, and a Flash-Lite image model for try-on. A busy model moves to a backup model.
- `server/db.ts` keeps events, catalogue details and settings in SQLite. It never stores photos, measurements or skin tones; those stay in the shopper's browser.
- `server/shopify.ts` gets Admin API access with the client credentials grant, or with Shopify sign-in as a backup.

## Test tools

- `node server/scripts/sample-data.ts` writes 30,000 made-up visits over 30 days for the Insights page, with the store's own products, prices and sizes. They stay labelled as sample data.
- `npm run tryon-test -- lucyandyak.com "top-handle+trouser-handle"` runs the try-on quality test.
- `node server/scripts/store-mirror.ts lucyandyak.com 8795` serves a live store through localhost for browser-preview tests.
