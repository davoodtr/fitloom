# Shopify App Store: requirements and gaps for Fitloom

Dated Dec 15, 2026. Dates without a year are in 2026, and all sources were read on Dec 15. "Not confirmed" marks a point that no official Shopify page confirms. A tag such as [req] 5.1.1 points to the Sources list at the end.

## Summary

- Fitloom can list on the App Store, but the current app cannot. The README says it has custom distribution, and Shopify does not let an app change its distribution method. The first step is a new public app in a Partner organization.
- Three 2026 security rules can block submission or listing now: expiring offline tokens, an IP allowlist and a network access declaration. Script tags are closed to new use and stop on Mar 1, 2027.
- The storefront widget must move into a theme app extension (app embed block). Our edit of `layout/theme.liquid` breaks requirement 5.1.1, and theme file writes need an exemption that does not fit our case.
- The three privacy webhooks are mandatory. The uninstall webhook is not on the list, but we need it for clean-up and reinstalls.
- `read_orders` makes us a user of protected customer data, Level 1. We must request access and meet nine rules. We read no names, emails, phones or addresses, so Level 2 does not apply.
- Billing is needed only when we charge. Then Shopify App Pricing is the default, and off-platform billing is not allowed.
- Costs are USD 19 once, 0% revenue share on the first USD 1,000,000 of lifetime revenue, 15% above that, and a 2.9% processing fee on all billing.
- No official page states a review time (not confirmed). In February, Shopify said reviews take longer than usual.

## 1. Dated rules that apply now

| Date | Rule | Effect on Fitloom | Source |
|---|---|---|---|
| Apr 1, 2025 | New public apps use only the GraphQL Admin API. | Met. The server uses GraphQL only. | [req] 2.2.4 |
| Apr 1 | Public apps created from this date must use expiring offline tokens. | The new public app must request them. | [sec], [offline] |
| Oct 1 | Partner apps can no longer create or update script tags. | No effect. We use no script tags. | [st] |
| Nov 20 | Public apps with no IP allowlist are delisted and blocked from new installs. | Set the allowlist before submission. | [ip] |
| Dec 8 | Storefront apps with no network access declaration fail deploy and App Store submission. | Declare our server in `shopify.app.toml`. | [net] |
| Jan 1, 2027 | Public apps with non-expiring offline tokens are delisted and blocked from new installs. So are storefront apps with no network declaration. | No effect if we do both. | [sec], [secblog] |
| Jan 15, 2027 | Shopify revokes API access for public apps with no IP allowlist and uninstalls them. | No effect with an allowlist. | [ip] |
| Mar 1, 2027 | Script tags stop running on storefronts. | No effect with an app embed. | [st] |
| Apr 1, 2027 | Public apps that call the Admin API with non-expiring offline tokens get HTTP 403. | No effect with expiring tokens. | [secblog] |

## 2. Listing requirements

| Item | Rule | Source |
|---|---|---|
| App name | 30 characters at most. Lead with a distinctive brand name. Do not copy or closely copy another app, developer, brand or Shopify product. Use the same or a similar name in the Dev Dashboard, the TOML file and the submission form. | [req] 4.1.1, 4.1.2; [bp] |
| App icon | 1200 x 1200 px, JPEG or PNG, square with padding. Shopify rounds the corners. No text, screenshots, pricing or Shopify trademarks. | [submit]; [bp]; [req] 4.2.2, 4.4.3 |
| Screenshots | 1600 x 900 px (16:9). 3-6 desktop screenshots, with at least one of the app UI. Show the real UI with no browser frame or desktop background. Each image must be unique. | [bp]; [req] 4.4.4, 4.4.5 |
| Image content | No pricing, statistics, reviews or testimonials in any image. | [req] 4.2.2, 4.3.4, 4.3.6 |
| Feature media | A feature image (1600 x 900 px, with alt text) or a 2-3 minute video. Screen recording should fill 25% of the video at most. | [bp] |
| Review screencast | Required. It shows onboarding and each listed feature, step by step, in English or with English subtitles. | [req] 4.5.3 |
| Text | Introduction 100 characters, app details 500 characters, each feature 80 characters. Explain what the app does. No statistics, guarantees, superlatives or keyword stuffing. | [bp]; [req] 4.3.3, 4.4.1, 4.4.2 |
| Pricing | Complete pricing with trial length and charge details, only in the pricing section. | [req] 4.2.1, 4.2.3 |
| Sales channel | Select the Online Store requirement, because the widget runs on the storefront. | [req] 4.3.1 |
| Languages | List only the languages that the app UI supports. | [req] 4.3.2 |
| Privacy policy | Required in the listing. | [bp] |
| Support | A valid support email is always required. It can be public, and Shopify forwards "Get support" messages to it. | [support] |
| Emergency contact | An email and a phone number for critical technical issues. | [req] 4.5.6; [submit] |
| API contact email, app URLs | They must not contain "Shopify" or a misspelling of it. | [submit] |
| Test access | Clear test steps with working credentials. A test account must not need 2FA, OTP or SSO, and must keep working after launch. | [req] 4.5.4, 4.5.5 |
| Demo store | Recommended. A development store that shows the app. | [bp] |

## 3. Technical requirements

### 3.1 Distribution and account

- Public distribution lets many stores install the app and needs Shopify approval. Custom distribution serves one store, one Plus organization or development stores, and cannot use Shopify billing. [dist]
- You cannot change the distribution method after you select it. [dist], [seldist]
- You select it on the app's Distribution card in the Dev Dashboard. Only apps in a Partner organization have this card. [seldist]
- Public distribution needs App Store registration, with a one-time fee of USD 19 per Partner account. [rev], [dist]

### 3.2 Install and OAuth

- Install and start the app only from Shopify surfaces. Never ask the merchant for a myshopify.com address or a shop domain. [req] 2.3.1
- Authenticate with OAuth at once after install, before any other step. Then send the merchant to the app UI. [req] 2.3.2, 2.3.3
- Run OAuth first again on every reinstall, also after an earlier uninstall. [req] 2.3.4
- The client credentials grant works only when the app and the store are in the same organization. For other stores, Shopify points embedded apps to token exchange. [cc]
- When `use_legacy_install_flow` is false or missing, the app uses Shopify managed installation. Shopify then asks for the TOML scopes at install, and `optional_scopes` work. [config]

### 3.3 Access tokens

- Public apps must use expiring offline access tokens. Non-expiring offline tokens are not allowed. [req] 3.1.2
- Send `expiring=1` in the token exchange request. The access token lasts 1 hour. The refresh token lasts 90 days, and each refresh returns a new one. [offline], [tx]
- Refresh on the server with `grant_type=refresh_token` at `POST https://{shop}/admin/oauth/access_token`. [tx]
- An ID token lasts one minute. Get a new one from `shopify.idToken()` for each request. [idt], [tx]
- If a refresh token is lost, the backend can get a new access token with a request signed by the app's private key. [secblog]

### 3.4 Embedded admin

- The embedded app must work without third-party cookies or local storage, also in Chrome incognito. Use session tokens. [req] 1.1.1
- Load the latest App Bridge with the `app-bridge.js` script tag, before all other scripts. This is required since Mar 13, 2024. [req] 2.2.3
- Check each ID token with HS256 and the client secret. `exp` must be in the future and `nbf` in the past. `aud` must equal the client ID. `iss` must be exactly `https://{shop}/admin`, and `dest` must be `https://{shop}`. Return 401 if a check fails. [idt]
- Give a consistent embedded experience, with off-platform features inside the Shopify admin. Reviewers reject apps that switch between embedded and non-embedded versions. [req] 2.2.2; [pass]
- Open a max modal only after a merchant action. [req] 2.2.7

### 3.5 Scopes

- Request only the scopes the app needs. Shopify can ask you to prove each one. Make scopes that only some merchants need optional. [req] 3.2
- `read_all_orders` and some checkout scopes need extra proof. Fitloom does not need them. [req] 3.2.1-3.2.5

### 3.6 Mandatory compliance webhooks

- Every App Store app must subscribe to `customers/data_request`, `customers/redact` and `shop/redact` before it is published. Shopify rejects apps that do not. [gdpr]
- Declare them with `compliance_topics` in `[[webhooks.subscriptions]]` in `shopify.app.toml`. [gdpr], [config]
- Verify the `X-Shopify-Hmac-Sha256` header, an HMAC-SHA256 of the raw body with the client secret. Return 401 for a bad HMAC and a 200-series code for a good request. [gdpr], [hook]
- Shopify allows 1 second to connect and 5 seconds for the whole request. It retries 8 times in 4 hours. [hook]
- The payloads carry `shop_domain`, the `customer` (id, email, phone) and order IDs in `orders_requested` or `orders_to_redact`. Send requested data to the merchant directly, not in the response. [gdpr]
- `customers/redact` arrives 5 days after the request. `shop/redact` arrives 48 hours after uninstall. Complete each request within 30 days. [gdpr]

### 3.7 Uninstall

- The requirements page has no uninstall rule. The `app/uninstalled` webhook topic exists and is the usual clean-up trigger. [req], [topics]
- Theme app extension blocks are removed automatically on uninstall. [bfs] 3.2.1
- Our current `theme.liquid` line would stay after uninstall, so the widget would keep loading (not confirmed by Shopify).
- The API terms require deletion of merchant data within 30 days of uninstall. [gdpr]

### 3.8 Billing

- Apps with off-platform billing cannot be on the App Store. All charges go through Shopify App Pricing or the Billing API. [req] 1.2.1; [billing]
- If the app has any charges, billing must handle accept and decline, and must ask for approval again after a reinstall. [req] 1.2.2
- Merchants must upgrade and downgrade without support and without a reinstall. [req] 1.2.3
- Shopify App Pricing is the default for new public apps. Shopify hosts the plan page and runs trials, proration, upgrades and downgrades. [billing], [pricing]
- App Pricing supports free, monthly and yearly plans, and usage charges through the App Events API. It does not support one-time charges. An app can have up to 8 public plans. [billing], [pricing]
- Send a merchant with no plan to `https://admin.shopify.com/store/{store}/charges/{app_handle}/pricing_plans`. Do not create charges in code. [pricing]
- Gate access on the Partner API `activeSubscription` query. Shopify says not to gate on `currentAppInstallation.activeSubscriptions` or on the webhook. [pricing]
- Development stores test paid plans at no charge. [pricing]
- Merchants pay on their Shopify invoice. Prices are set in USD, and Shopify converts them to the merchant's billing currency. [billing]

### 3.9 Theme integration and write_themes

- An app that changes the merchant's theme must use theme app extensions. Neither the app nor the merchant should edit theme code. [req] 5.1.1
- `themeFilesUpsert` needs `write_themes` and an exemption from Shopify. [tfu]
- Built for Shopify allows theme file writes only for page builders, backup and restore apps, and read-only SEO, content-locking or developer tools. [bfs] 3.2.2
- So an App Store app cannot use `write_themes` to add our script. An exemption request is possible, but our case is not in the listed exceptions.
- An app embed block renders before `</head>` or `</body>`. It works on vintage and Online Store 2.0 themes. [taecfg]
- App embeds are off after install. The merchant turns them on in the theme editor, or through a deep link with `activateAppId={api_key}/{handle}`. [taecfg]
- Files in the extension `assets/` folder load from Shopify's CDN. The schema `javascript` file loads with `<script async>`. [taecfg]
- The enforced limits are 10 MB per extension, 100 KB of Liquid and 30 blocks. The suggested limits are 10 KB of compressed JavaScript and 100 KB of compressed CSS. [taecfg]
- The widget must display without errors in the theme editor and on the storefront. [req] 5.1.2
- Give setup steps for the app embed. A deep link is strongly recommended. [req] 5.1.3
- Show the app name on the storefront only on elements that shoppers interact with. Else use the standard attribution, 24 x 24 px at most. [req] 5.1.4; [bp]
- Shopify CLI creates and deploys theme app extensions. `shopify app deploy` releases the config and all extensions together. [tae], [config]

### 3.10 Script tags

- Since Oct 1, partner apps cannot create or update script tags. Script tags stop running on Mar 1, 2027. [st]
- Use a theme app extension for storefront JavaScript. Use a web pixel for tracking only. [st]

### 3.11 Network access declaration

- From Dec 8, a public app must declare network access if it uses a theme app extension, script tags, an app proxy, `write_themes` or open web pixels. Deploys and App Store submissions fail without it. [net]
- Put `allowed_sources` (servers that the storefront code calls) and `allowed_navigation_hosts` (sites it links to) under `[network_access]` in `shopify.app.toml`. [net], [config]
- Leave out files that Shopify serves, such as extension assets, and app proxy paths. [net]
- The page does not say whether calls to the store's own `/cart.js` need an entry (not confirmed). It says Shopify considers the merchant's own domains with the list. [net]

### 3.12 IP allowlist

- All public apps need an IP allowlist. Shopify returns 403 to Admin API calls from other addresses. [ip], [ipsetup]
- Set it in the Dev Dashboard under Settings, then Manage next to IP allowlist. It takes up to 250 IP addresses or CIDR ranges and up to 10 ASNs. [ipsetup]
- It applies to every store, and it is not part of `shopify.app.toml`. A test against recent traffic is available. [ipsetup]
- The page does not say whether the token endpoint is also restricted (not confirmed). [ipsetup]

### 3.13 Protected customer data

- Protected customer data is any data that relates to a customer or prospective customer. It includes orders, refunds and other data that relate to one customer. [pcd]
- Level 1 is customer data without name, address, phone or email fields. Level 2 includes one of those fields. [pcd]
- Request access in the Dev Dashboard under Settings, Access requests. App Store apps get access through app review. Without approval, protected fields return null. [pcd], [pass]
- Level 1 has nine rules. Process minimum data, tell merchants what you process and why, and keep to that purpose. Respect consent, honour opt-outs and allow opt-out from significant automated decisions. Make data agreements with merchants, set retention periods, and encrypt data at rest and in transit. [pcd]
- Level 2 adds seven rules, such as encrypted backups, access logs and an incident response policy. [pcd]

| Our data use | Protected customer data? | Action |
|---|---|---|
| `read_orders` for totals, refunds, line items and cart attributes | Yes, Level 1, because orders relate to one customer. [pcd] | Request Level 1. Keep customer, email and address fields out of queries. |
| Product reads and product metafield writes | Not expected, because the data does not relate to a customer (not confirmed). | None. |
| Theme reads and writes | No. | Remove them with the app embed. |
| Shopper photos, fit profile and visitor IDs from the widget | Not part of Shopify's access request. The PPA defines a Customer as any person who visits the store, so this data likely counts as Customer Data (not confirmed). [ppa] | Privacy policy, consent check and the AI rule in 3.15. |

### 3.14 Storefront performance

- For every listed app, Shopify's best practice is a Lighthouse drop of 10 points at most. Shopify measures before and after install, with weights of 17% home, 40% product and 43% collection. [bp]
- For Built for Shopify, this is a requirement. [bfs] 2.2.1
- Run Lighthouse at least three times per page and use the median. One run can vary by 5-10 points. [perf]

### 3.15 Consent, privacy and AI

- A privacy policy is required in the listing. [bp]
- Where applicable, apps must respect and apply customer consent decisions (a Level 1 rule). [pcd]
- The storefront Customer Privacy API loads with `loadFeatures` and `consent-tracking-api`. `analyticsProcessingAllowed()` returns true or false, and the `visitorConsentCollected` event fires on a change. Shopify warns that collection without consent might break the law. [cpa]
- Partner Program Agreement section 9.15 forbids the use of Merchant or Customer Data to create, train, fine-tune or improve AI or ML systems. It also forbids letting third parties do so. [ppa]
- A Shopify forum reply (Mar 5) says inference-only use is not restricted. It tells partners to check how third-party AI tools use data. This is a forum post, not the agreement (not confirmed as policy). [f-ai]
- Requirement 5.1.5 says to return customer data collected through a Shopify-hosted service to the merchant's admin. How this applies to anonymous widget events is not confirmed. [req] 5.1.5

## 4. Built for Shopify

Built for Shopify is a status on top of App Store approval. It adds these benefits. [bfsabout]

- A badge on the app card and a highlight at the top of the listing.
- A search filter for Built for Shopify apps, and a higher search ranking.
- Eligibility for the first collection on home and category pages, the admin "Picked for you" modal and story pages. Shopify personalizes these, and they are not exclusive.
- Ads that can target merchant plans, and a priority review queue for future apps.

The main thresholds are below. [bfs]

| Area | Threshold |
|---|---|
| Prerequisites | Meet the App Store requirements, with no open Partner infractions. 50 net installs from active shops on paid plans. 5 reviews. A minimum recent rating, with no number published. |
| Admin speed | At the 75th percentile, LCP 2.5 s or less, CLS 0.1 or less and INP 200 ms or less. Each needs 100 calls in 28 days and the latest App Bridge. |
| Storefront speed | A Lighthouse drop of 10 points at most. |
| Integration | Embedded with the latest App Bridge. Primary workflows stay in the admin. No second sign-up after install. Key metrics on the home page. Theme app extensions, and no theme file writes outside the listed exceptions. |
| Design | Admin look and feel, mobile layouts and `s-app-nav` navigation. A Contextual Save Bar on forms. No pressure tactics or pop-ups on load. AI features must not look like Shopify Magic or Sidekick. Plan-gated features look disabled and name the plan. |

Shopify reviews each application and re-checks apps every year. A developer gets 60 days to fix a failure. Three failures of one criterion in a row block a new application for three months. [bfsabout]

For Fitloom, Built for Shopify comes after launch, at 50 installs and 5 reviews. The website sign-up must not be a step after install ([bfs] 3.1.3). The admin menu must move from `ui-nav-menu` to `s-app-nav` ([bfs] 4.1.4).

## 5. Review process

The steps to submit are below. [rev], [seldist], [submit], [review]

1. Register for the App Store and pay the USD 19 fee.
2. Select public distribution on the app's Distribution card in the Dev Dashboard.
3. Set the app URLs, compliance webhooks, app icon, API contact email and emergency contact.
4. Create at least one listing in a primary language.
5. Run the automated checks, then submit for review.

The status goes from Draft to Submitted, Reviewed and Published. If the app fails a core requirement, it goes to Paused and Shopify emails the changes. You click "Submit fixes" to resubmit. If a reviewer needs to discuss, the status is Reviewed until you reply. [review]

Shopify's preparation list is below. [pass]

- Run the AI self-review in the Shopify AI Toolkit. It checks only the requirements visible in code.
- Install the app on a development store from the Dev Dashboard or the CLI.
- Check that the App URL and redirect URLs reach the OAuth screen.
- Test plan approval, upgrades and downgrades on a development store.
- Request protected customer data access before review.
- Also run `shopify app security check` before every release. [secblog]

No official page states a review time (not confirmed). A Shopify forum post on Feb 26 said reviews took longer than usual because of volume. It asked developers not to resubmit, because a resubmission goes to the back of the queue. Developers in that thread report waits of a month or more. [f-time] A forum post on Apr 20 says each requirement shows its own status under App, Distribution in the Partner Dashboard. [f-tools]

Shopify lists these common review problems. [pass]

| Area | Problem | Resubmit needed |
|---|---|---|
| Billing | Wrong pricing details, no plan changes, or charges outside Shopify billing | No |
| Installation | No redirect to the OAuth screen after install, a fatal error, or a broken reinstall | Yes |
| Embedding | The app switches between embedded and non-embedded versions | Yes |
| User interface | A broken UI, or 404, 500 and redirect errors | Yes |
| App testing | No test steps or credentials, or an unfinished or unstable app | Yes |
| Online store | No theme app extensions, or widgets that do not display correctly | Yes |

## 6. Costs

- App Store registration costs USD 19 once per Partner account. A custom app for one merchant does not need it. [rev]
- Shopify takes 0% of the first USD 1,000,000 of lifetime gross app revenue and 15% above that. Only revenue from Jan 1, 2025 counts. The threshold does not reset, and it adds up all associated developer accounts. [rev]
- Developers with USD 20,000,000 or more of App Store earnings in the prior year, or USD 100,000,000 or more of company revenue, pay 15% on all revenue. [rev]
- All billing has a 2.9% processing fee plus sales tax. [rev]

## 7. Gap analysis, in dependency order

Already in place:

- The server uses only the GraphQL Admin API, on version 2026-10. [req] 2.2.4
- Embedded pages load `app-bridge.js` from Shopify's CDN as the first script, with the `shopify-api-key` meta tag. [req] 2.2.3
- The server checks ID tokens for HS256, `aud`, `exp`, `nbf` and `dest`. [idt]
- Caddy serves a valid TLS certificate. [req] 3.1.1
- The app uses no script tags. [st]
- The website "Connect your store" page does not ask for a shop domain. [req] 2.3.1
- A draft privacy page at /privacy names Gemini and DigitalOcean. [bp]

The "Needs" column gives the rows that must come first.

| # | Change | Why | Implementation note | Needs |
|---|---|---|---|---|
| 1 | Create a public app in a Partner organization. | The README says custom distribution, which cannot change. Client credentials do not reach merchant stores. [dist], [cc] | Join Shopify Partners, pay USD 19, create the app in the Dev Dashboard and select Public. Keep today's app for the demo store. | - |
| 2 | Manage the app with Shopify CLI and `shopify.app.toml`. | Extensions, webhooks, scopes and network access deploy from the TOML. [config], [migrate] | Run `shopify app init` (extension-only), then `shopify app config link`. Set `application_url` and `embedded = true`. | 1 |
| 3 | Store tokens and data per shop. | The server reads one store from `.env` today. | Add a shop key to each SQLite table. Take the shop from the ID token `dest`, and from `{{ shop.permanent_domain }}` in the embed. | 1 |
| 4 | Install through managed installation and token exchange, with expiring tokens. | [req] 2.3.2, 3.1.2. Client credentials and our non-expiring OAuth token do not qualify. | On first admin load, exchange the ID token with `expiring=1`. Store both tokens per shop. Refresh with `grant_type=refresh_token`. | 2, 3 |
| 5 | Never ask for a shop domain. | [req] 2.3.1 | When connections open, the website install button links to the App Store listing. Remove `/auth/start` from the public app. | 4 |
| 6 | Tighten the ID token check. | [idt] | Require `iss` to equal `https://{shop}/admin` exactly. On failure, return 401 with `X-Shopify-Retry-Invalid-Session-Request`. | 3 |
| 7 | Remove web storage from the embedded admin. | [req] 1.1.1 | `pages.ts` keeps `host` and `shop` in `sessionStorage` with no try/catch. Read them from the URL, and test in Chrome incognito. | - |
| 8 | Keep every merchant feature in the embedded app. | [req] 2.2.2; [bfs] 3.1.3; [pass] | Link a Fitloom workspace to the shop inside the embedded app. The website login stays optional for merchants. | 4 |
| 9 | Move the widget into a theme app extension app embed. | [req] 5.1.1; [tfu] | Run `shopify app generate extension` for a theme app extension. Add one embed block (`"target": "body"`) with the loader in `assets/`. Delete `installWidget` and `removeWidget`. | 2 |
| 10 | Cut the scopes. | [req] 3.2 | Keep `read_products`, `write_products` and `read_orders`. Drop `read_themes`, `write_themes` and the import-script scopes for inventory, locations and publications. | 9 |
| 11 | Add a setup step with a deep link and a status check. | [req] 5.1.3; [bfs] 4.2.3 | Link to the theme editor with `context=apps` and `activateAppId={api_key}/{handle}`. Show status from App Bridge `app.extensions()`. [appapi] | 9 |
| 12 | Declare network access. | [net]. Submissions fail without it since Dec 8. | Add `[network_access]` with `allowed_sources = ["https://www.fitloom.live"]`. Extension assets need no entry. | 2, 9 |
| 13 | Make the widget light. | [bp]; [bfs] 2.2.1; [taecfg] suggests 10 KB of compressed JS. | The widget is about 64 KB raw and 19 KB gzipped. Ship a small loader and load the panel on first tap. Compare Lighthouse medians. | 9 |
| 14 | Work correctly in the theme editor. | [req] 5.1.2; [editor] | When `Shopify.designMode` is true, show the widget, but skip tracking and the 10% holdout. | 9 |
| 15 | Respect shopper consent. | [pcd] Level 1; [cpa] | Load `consent-tracking-api`. Write the visitor ID and send events only when `analyticsProcessingAllowed()` is true. Listen for `visitorConsentCollected`. | 9 |
| 16 | Add the three compliance webhooks. | [gdpr]. Mandatory. | One route checks the HMAC on the raw body and returns 401 or 200 within 5 seconds. Send events for `orders_requested`, delete `orders_to_redact`, and delete all shop rows on `shop/redact`. | 2, 3 |
| 17 | Add the uninstall webhook. | Clean-up and a clean reinstall. [req] 2.3.4; [topics] | On `app/uninstalled`, delete the shop's tokens and stop the order sync. Delete shop data within 30 days. | 16 |
| 18 | Request protected customer data, Level 1. | [pcd]. Orders count as customer data. | In the Dev Dashboard, Settings, Access requests, select order data. Give the reason "link orders to fitting-room visits". | 1 |
| 19 | Meet the Level 1 rules. | [pcd] | Set retention periods for events and orders. Check that the droplet disk is encrypted at rest (not confirmed). Offer merchants a data processing agreement. | 18 |
| 20 | Finish the privacy policy. | [bp]; [pcd] | Add the order data use, visitor IDs, consent, retention and the merchant agreement to the /privacy draft. Then get legal review. | 19 |
| 21 | Check the AI data rule. | [ppa] 9.15; [f-ai] | Use a Gemini plan whose terms do not use inputs to train or improve models. Google's terms were not checked here (not confirmed). | - |
| 22 | Set the IP allowlist. | [ip]; [ipsetup] | Add the droplet's public outbound IPv4, and IPv6 if used. Admin API calls from the Mac then get 403, so develop on the old app. | 1 |
| 23 | Decide pricing. | [req] 1.2.1-1.2.3, only if we charge. | List as "Free to install", or set plans in Shopify App Pricing and send merchants with no plan to the hosted plan page. | 4 |
| 24 | Build the listing. | Section 2; [support] | Name led by "Fitloom", icon with no text, 3-6 screenshots of the real UI, no uplift statistics, support email and emergency contact. | 9-15 |
| 25 | Prepare the demo store, screencast and test notes. | [req] 4.5.3-4.5.5 | Replace other brands' products in the demo store (README) with our own. Record a real English screencast. The motion graphic fits the feature video only. | 24 |
| 26 | Check, then submit once. | [pass]; [secblog]; [f-time] | Run the AI self-review and `shopify app security check`. Test install, reinstall, uninstall and incognito on a new dev store. Do not resubmit while queued. | 1-25 |

## Sources

All read on Dec 15, 2026. Forum posts come from Shopify's developer community and are not policy.

- `req` App Store requirements: https://shopify.dev/docs/apps/launch/shopify-app-store/app-store-requirements
- `bp` Best practices for apps in the Shopify App Store: https://shopify.dev/docs/apps/launch/shopify-app-store/best-practices
- `submit` Submit your app for review: https://shopify.dev/docs/apps/launch/app-store-review/submit-app-for-review
- `review` About the app review process: https://shopify.dev/docs/apps/launch/app-store-review/review-process
- `pass` Pass app review (common problems): https://shopify.dev/docs/apps/launch/app-store-review/pass-app-review
- `support` Support your customers: https://shopify.dev/docs/apps/launch/distribution/support-your-customers
- `dist` About app distribution: https://shopify.dev/docs/apps/launch/distribution
- `seldist` Select a distribution method: https://shopify.dev/docs/apps/launch/distribution/select-distribution-method
- `rev` Revenue share for Shopify App Store developers: https://shopify.dev/docs/apps/launch/distribution/revenue-share
- `billing` About billing for your app: https://shopify.dev/docs/apps/launch/billing
- `pricing` Shopify App Pricing: https://shopify.dev/docs/apps/launch/billing/managed-pricing
- `cc` Client credentials grant: https://shopify.dev/docs/apps/build/authentication-authorization/access-tokens/client-credentials-grant
- `offline` Offline access tokens: https://shopify.dev/docs/apps/build/authentication-authorization/access-token-types/offline-access-tokens
- `tx` Authenticate an embedded app without a template: https://shopify.dev/docs/apps/build/authentication-authorization/implement-token-exchange
- `idt` ID tokens (session tokens): https://shopify.dev/docs/apps/build/authentication-authorization/session-tokens
- `config` App configuration (`shopify.app.toml`): https://shopify.dev/docs/apps/build/cli-for-apps/app-configuration
- `migrate` Migrate from a Dev Dashboard-managed app to Shopify CLI: https://shopify.dev/docs/apps/build/cli-for-apps/migrate-from-dashboard
- `sec` About app security: https://shopify.dev/docs/apps/build/security
- `secblog` Security update, Oct 27: https://shopify.dev/changelog/blog/app-security-updates-october-2026
- `net` Declare your app's network access: https://shopify.dev/docs/apps/build/security/storefront/declare-network-access
- `ip` Restrict API access to your IP addresses: https://shopify.dev/docs/apps/build/security/credentials-and-data/restrict-api-access-to-your-ip-addresses
- `ipsetup` Restrict API access with an IP allowlist: https://shopify.dev/docs/apps/build/dev-dashboard/ip-allowlist
- `st` Script tag deprecation: https://shopify.dev/docs/apps/build/online-store/script-tag-deprecation
- `tae` About theme app extensions: https://shopify.dev/docs/apps/build/online-store/theme-app-extensions
- `taecfg` Configure theme app extensions: https://shopify.dev/docs/apps/build/online-store/theme-app-extensions/configuration
- `tfu` themeFilesUpsert mutation: https://shopify.dev/docs/api/admin-graphql/latest/mutations/themeFilesUpsert
- `appapi` App API, `app.extensions()`: https://shopify.dev/docs/api/app-home/latest/apis/authentication-and-data/app-api
- `editor` Integrate sections and blocks with the theme editor: https://shopify.dev/docs/storefronts/themes/best-practices/editor/integrate-sections-and-blocks
- `perf` Testing for performance: https://shopify.dev/docs/storefronts/themes/best-practices/performance/testing-for-performance
- `gdpr` Privacy law compliance: https://shopify.dev/docs/apps/build/compliance/privacy-law-compliance
- `hook` Verify webhook deliveries: https://shopify.dev/docs/apps/build/webhooks/subscribe/https
- `topics` Webhook topics: https://shopify.dev/docs/api/webhooks/latest
- `pcd` Work with protected customer data: https://shopify.dev/docs/apps/launch/protected-customer-data
- `cpa` Customer Privacy API: https://shopify.dev/docs/api/customer-privacy
- `bfs` Built for Shopify requirements: https://shopify.dev/docs/apps/launch/built-for-shopify/requirements
- `bfsabout` About Built for Shopify: https://shopify.dev/docs/apps/launch/built-for-shopify
- `ppa` Partner Program Agreement, updated Feb 27: https://www.shopify.com/partners/terms
- `f-ai` Forum, AI and ML scope of the PPA (staff reply Mar 5): https://community.shopify.dev/t/ppa-update-feb-27-2026-clarification-needed-on-ai-ml-restriction-scope/29331
- `f-time` Forum, longer App Store review times (Feb 26): https://community.shopify.dev/t/longer-app-store-review-times-what-you-need-to-know/31728
- `f-tools` Forum, new tools to speed up submissions (Apr 20): https://community.shopify.dev/t/app-store-review-updates-new-tools-to-speed-up-submissions/33472

[req]: https://shopify.dev/docs/apps/launch/shopify-app-store/app-store-requirements
[bp]: https://shopify.dev/docs/apps/launch/shopify-app-store/best-practices
[submit]: https://shopify.dev/docs/apps/launch/app-store-review/submit-app-for-review
[review]: https://shopify.dev/docs/apps/launch/app-store-review/review-process
[pass]: https://shopify.dev/docs/apps/launch/app-store-review/pass-app-review
[support]: https://shopify.dev/docs/apps/launch/distribution/support-your-customers
[dist]: https://shopify.dev/docs/apps/launch/distribution
[seldist]: https://shopify.dev/docs/apps/launch/distribution/select-distribution-method
[rev]: https://shopify.dev/docs/apps/launch/distribution/revenue-share
[billing]: https://shopify.dev/docs/apps/launch/billing
[pricing]: https://shopify.dev/docs/apps/launch/billing/managed-pricing
[cc]: https://shopify.dev/docs/apps/build/authentication-authorization/access-tokens/client-credentials-grant
[offline]: https://shopify.dev/docs/apps/build/authentication-authorization/access-token-types/offline-access-tokens
[tx]: https://shopify.dev/docs/apps/build/authentication-authorization/implement-token-exchange
[idt]: https://shopify.dev/docs/apps/build/authentication-authorization/session-tokens
[config]: https://shopify.dev/docs/apps/build/cli-for-apps/app-configuration
[migrate]: https://shopify.dev/docs/apps/build/cli-for-apps/migrate-from-dashboard
[sec]: https://shopify.dev/docs/apps/build/security
[secblog]: https://shopify.dev/changelog/blog/app-security-updates-october-2026
[net]: https://shopify.dev/docs/apps/build/security/storefront/declare-network-access
[ip]: https://shopify.dev/docs/apps/build/security/credentials-and-data/restrict-api-access-to-your-ip-addresses
[ipsetup]: https://shopify.dev/docs/apps/build/dev-dashboard/ip-allowlist
[st]: https://shopify.dev/docs/apps/build/online-store/script-tag-deprecation
[tae]: https://shopify.dev/docs/apps/build/online-store/theme-app-extensions
[taecfg]: https://shopify.dev/docs/apps/build/online-store/theme-app-extensions/configuration
[tfu]: https://shopify.dev/docs/api/admin-graphql/latest/mutations/themeFilesUpsert
[appapi]: https://shopify.dev/docs/api/app-home/latest/apis/authentication-and-data/app-api
[editor]: https://shopify.dev/docs/storefronts/themes/best-practices/editor/integrate-sections-and-blocks
[perf]: https://shopify.dev/docs/storefronts/themes/best-practices/performance/testing-for-performance
[gdpr]: https://shopify.dev/docs/apps/build/compliance/privacy-law-compliance
[hook]: https://shopify.dev/docs/apps/build/webhooks/subscribe/https
[topics]: https://shopify.dev/docs/api/webhooks/latest
[pcd]: https://shopify.dev/docs/apps/launch/protected-customer-data
[cpa]: https://shopify.dev/docs/api/customer-privacy
[bfs]: https://shopify.dev/docs/apps/launch/built-for-shopify/requirements
[bfsabout]: https://shopify.dev/docs/apps/launch/built-for-shopify
[ppa]: https://www.shopify.com/partners/terms
[f-ai]: https://community.shopify.dev/t/ppa-update-feb-27-2026-clarification-needed-on-ai-ml-restriction-scope/29331
[f-time]: https://community.shopify.dev/t/longer-app-store-review-times-what-you-need-to-know/31728
[f-tools]: https://community.shopify.dev/t/app-store-review-updates-new-tools-to-speed-up-submissions/33472
