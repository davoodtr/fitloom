# Fitloom product plan

Fitloom is the AI fitting room for Shopify fashion stores. This plan turns the working prototype into a product that a brand can find, sign up for and install. Dated Dec 15, 2026.

## Today's state

- The agent runs at https://www.fitloom.live on a DigitalOcean server (1 GB, London). fitloom.live is registered at Namecheap; its DNS is at DigitalOcean.
- The root address shows the seller dashboard shell. Its data is already protected (Shopify session token or this Mac only), but a visitor sees an empty dashboard and no product story.
- One store only: the server reads one Shopify store from `.env`, adds the widget by editing the theme file, and has no accounts.

## Phase 1: a product a visitor understands (built Dec 15)

1. A landing page at `/` for brands: what Fitloom does, a motion graphic that shows the shopper flow, why brands use it, privacy, FAQ, and sign-up.
2. Original images: logo, favicon, social preview image, AI-made product and model images (no brand photos, no real people).
3. Accounts: sign up, log in, log out, with secure cookies, hashed passwords and rate limits.
4. Workspaces and roles: each account belongs to a workspace (owner, admin or viewer). The owner invites teammates with an invite link and changes or removes roles.
5. The dashboard moves to `/app` behind login. A new workspace sees sample data and a "connect your store" step. The existing demo store belongs to Davood's workspace.
6. Privacy policy and terms pages (drafts for legal review).
7. A running architecture record in `docs/ARCHITECTURE-NOTES.md` for the final write-up.

## Phase 2: a Shopify App Store app

Full research, rules and sources: `docs/SHOPIFY-APP-STORE.md` (Dec 15). The current Dev Dashboard app has custom distribution, which Shopify cannot change, so the listed app is a new public app. Today's app stays for the demo store.

Work, in dependency order:

1. A Partner organization and a new public app (one-time USD 19 App Store registration), managed with Shopify CLI and `shopify.app.toml`.
2. Tokens and data per store: every table gets a shop key; the shop comes from the session token.
3. Install with Shopify managed installation and token exchange, with expiring offline tokens (`expiring=1`). The app never asks for a shop domain.
4. The storefront widget becomes a theme app extension app embed, turned on through a theme editor deep link. The theme file edits and `write_themes` go; scopes shrink to products and orders.
5. Security rules for 2026 apps: an IP allowlist (the droplet's address) and a `[network_access]` declaration for www.fitloom.live.
6. The three mandatory privacy webhooks (customer data request, customer redact, shop redact) and the uninstall webhook.
7. Protected customer data, Level 1 (orders): request it, set retention periods, check disk encryption, offer a data processing agreement, and finish the privacy policy.
8. Shopper consent: the widget writes its IDs and sends events only after the store's consent banner allows analytics.
9. A lighter widget (Shopify suggests about 10 KB compressed): a small loader, with the panel loaded on first tap. Correct behaviour in the theme editor.
10. The embedded admin works without browser storage, and every merchant feature works inside Shopify admin; the website login stays optional.
11. Pricing through Shopify App Pricing, if we charge. Shopify takes 0% of the first USD 1,000,000 of lifetime revenue, then 15%, plus processing fees.
12. Email: a provider for password reset, invites and verification; a working support address.

Check before launch: our Gemini plan must not use inputs to train or improve models (Partner Program Agreement 9.15; not confirmed yet).

## Phase 3: listing and launch

1. Listing: a name of 30 characters at most led by "Fitloom", a 1200 px icon with no text, 3-6 screenshots of the real UI with no statistics, an English review screencast, privacy policy, support email, emergency contact, and test logins without two-factor sign-in.
2. Review submission, fixes, launch. Shopify publishes no review time; developers report a month or more, and a resubmission goes to the back of the queue.
3. Data: the server's SQLite file moves to a managed database when more than one store uses it.

## Phase 1 status (Dec 15)

Live at https://www.fitloom.live: landing page with the motion graphic, privacy and terms pages, sign up, log in, log out, Team (invite links, roles) and Account (name, password, workspace). The dashboard is at /app. Not yet: password reset and email invites (need an email provider), the App Store app (Phase 2).

## Open decisions for Davood

- The legal entity named on the privacy policy and terms.
- Pricing, from the commercial kit (the landing page says "free during the beta" until then).
- A support email address.
