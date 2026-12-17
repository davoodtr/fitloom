# Key prompts

Each key prompt used to build this project, with its date and what it produced. The full session is in [session-log/](session-log/README.md).

## 2026-12-10: reading the brief and choosing an approach

Prompt: "This is Siena AI pm assigmenet. you are in plan mode first, read it and tell me what did they asked, and what's you plan, re must to a research, write a deep research prompt for me as well. and give option and different approaches that I can get to to deliver this"

Produced:
- A summary of the brief, the delivery options, and a pick: two flows on one shared try-on and sizing engine, in a "Lean" or a "Full" scope.
- A deep research prompt to run in two research tools, and a day-by-day plan to Dec 15.

## 2026-12-10 to 2026-12-12: the free agent to beat

Prompts: "can you find an example of what shopify provides?", then "still don't do anything stay in plan mode. plus i asked you for a demo for shopify agent capabilities actual website to work with I want to see how it works and what we can do create something better than this" (with my strategy research PDF), then "Yes, add it".

Produced:
- Four live ways to try the free tools: Shop MCP inside Claude or ChatGPT, Siena's own chat on spanx.com, Shopify Inbox in a test store, and the Vercel Shop agent.
- What to look for in each: try-on, a size with reasons, help before the shopper asks, "it doesn't fit" turned into an exchange, memory, and taps to checkout.
- A baseline step: run Shopify's free agent and ours on the same products, and count the taps.

## 2026-12-14: features and differentiators

Prompt: "don't build the prototype yet, let's talk about the features and difresiators for that agent"

Produced:
- The bet: fit confidence. Three shopper questions the free agent cannot answer: "How will it look on me?", "Which size will fit?" and "What if it doesn't fit?".
- What to leave out of the first version, and a one-line pitch.

## 2026-12-15: making it real

Prompts: "are you going to build a chrome extention or something to make it work? do I need a and API key from Gemini for example for try on ? I want this to be real", then "I don't think I need shopify store, as a user I just need to have a chrome extention, I can pick a shopify or any fashion store like zara and present the demo based on that".

Produced:
- BUILD-BRIEF.md, the project rules in CLAUDE.md, and this file.
- The first widget: it reads the store's public product and cart data, and gets try-on images and advice from Gemini.

## 2026-12-15: matching, and the outfit in the cart

Prompts: "add another feature, for finding a good match for an item, eg, I'm on a top pdp and ask the agent find a trouser for this top or find a similar to this top", "another feature, when I'm in cart page, I want to see the final look with all the items in may cart", and "for edge case to items in the cart, user can select which item to build the complete outfit. so in the cart page I have nuild the outfit butoon when I press, i should select the items then pres build then it shows me the fina result".

Produced:
- "Find a match": what goes with this item, and similar items.
- "Build the outfit" in the cart: the shopper picks up to 4 items, presses Build, and sees them on themselves as one outfit.

## 2026-12-15: colour and shape rating

Prompt: "another feature, add a rating for how much this colour is good on me based on my skin colour and how good I look based on my sizes and that cloth shape and measures (in pdp). ok build it and tell me what do you need and how can I get it"

Produced:
- Two ratings out of 5, each with one reason: the colour for the shopper's skin tone, and how the cut works on them. The agent rates the garment for the shopper, never the shopper's body.
- Below 3, the agent suggests a better colour or size that is in stock.

## 2026-12-15: the seller side, and a real store

Prompts: "Hey qq: they asked me to show the seller side as well, and also they ask about what agent needs to make a decisions on the recommendation etc, it would be impossible build it without shopify integration isn't it? I think I should create a test store on shopify. and then use chrome extention or something else on the page to get the product data etc? I don't wan to build a useless chrome extention. we should have an insight about how much people tryed virtual try and what they asked etc. review the task dc again and tell excalty what's the plan", then "I created a paid shopify store".

Produced:
- The move to a Shopify app on a paid demo store: a custom app from the Dev Dashboard, Admin API access, and the widget loaded by the store's theme.
- Visit and cart tracking, and the first seller pages.

## 2026-12-15: profile form, gender and try-on likeness

Prompt: "ok agent is working, let's fix the ux issues, first image adding should be drag and drop, and for sizing there should be normal size selector firsts and UK size, then detailed measure and actual size should be begger text box. and shoe size is missing. and this image isn't look like me. plus you should ask for gender as well, this is a women coat and I'm a man and got 4 out of 5 for suitable!"

Produced:
- Profile form: drag-and-drop photo (anywhere on the panel), gender, letter size, UK size (men's or women's list first), UK shoe size, bigger measurement fields and a text box for sizes in other brands.
- Advice rules for gender and cut, a shape cap for a cut made for another gender, and a "cut" field in the catalogue details (60 products re-tagged and saved to Shopify).
- Try-on edits the shopper's own photo with gemini-3.1-flash-image and keeps the photo's shape, so the face, pose and full body stay.

## 2026-12-15: menswear in the demo store

Prompt: "Yes, add menswear" (to the question: add men's and unisex products to the demo store?)

Produced:
- 24 menswear products from Shopify's Horizon theme demo shop: jackets, coats, shirts, tees, sweatshirts, hoodies, knitwear, trousers, jeans and joggers. All 24 got AI details (cut: menswear) approved to Shopify.
- The import script takes a type filter, turns type paths into plain types ("Men's Jackets"), drops duplicate copies, and lists its picks with DRY=1.
- Matches put the shopper's own section first, and "goes with" offers men's choices to a man. Item grouping reads the product type first, so a "Short Sleeve Shirt" is a top.

## 2026-12-15: seller analytics

Prompt: "ok now let's focus on admin view for now, I want to include usage analytics, how much users utilised the agent, what is the conversion rate of users/sessions who uses the fit agent vs normal users, aov vs normal. cost of agent. anything else if it make sense to have, eg which products are popular for with agent what size people are looking for, size popularity of the users etc you show these on the shopify dashboard right?"

Produced:
- A new Insights page: usage tiles, a fair agent-on vs agent-off test (conversion per visitor and per visit, average order value, revenue per visitor, refunds, 95% range, smallest gap it can find), users vs non-users, a daily chart, the visit-to-order path, feature use, cost (per visit, per order, share of revenue, by feature), products, sizes by section, sold-out sizes, pages without a size guide, questions and AI-assistant arrivals, with period and data filters.
- Tracking: a visitor ID, adds made with the store's own button (both groups), tried-on products, and orders with value, refunds and items (re-synced so refunds update).
- 30,000-visit sample data built from the store's own products, prices and sizes.

## 2026-12-15: hosting and Shopify admin

Prompts: "Yes, set it up" (the seller pages inside Shopify admin), "I can buy a digital ocean server for the agen, is this a better solution than hosting it on this mac?", "let's connect via digital ocean mcp", "Yes, create it".

Produced:
- Shopify admin sign-in for seller data (session tokens), App Bridge and Shopify's own sidebar when embedded, a frame rule for the store's admin, and per-address limits on shopper calls.
- A DigitalOcean server created through DigitalOcean's MCP gateway (1 GB, London), set up over SSH with deploy/setup-server.sh and deploy/deploy.sh: Node 26, Caddy https, firewall, swap, a separate app user and a hardened service.
- The store theme now loads the agent from https://188-166-168-136.sslip.io.

## 2026-12-15: domain

Prompts: "let's buy a domain for it, imagine we want to build an actual product, recommend some names plus find a verdor that has mcp that you can manage domains via mcp", "I have name cheap account and it has mcp, add the mcp and let me auth", "let's goo with fitloom", "let's go with fitloom/live", "Yes, use the Visa".

Produced:
- About 60 name checks across .com and .ai, five name ideas, and a price list of 40 Fitloom domains from Namecheap's MCP.
- fitloom.live bought through Namecheap's MCP; DNS moved to DigitalOcean through both MCPs; https on www.fitloom.live and fitloom.live through Caddy.

## 2026-12-15: Fitloom as a product

Prompt: "ok, but now this is a proper product, we should have a landing page sign up login etc, currently loomfit.live shows the dashboard! we should have a user management etc, write a plan then execute it. for now write the content and create image and etc, I was thinking like a motion graphic for here to show how it works like a magic and why they should use it. also we need a proper shopify app so study the requirements to publish an app to shopify market place. and also remember that we should write a doc for the assigmenet about technical stuff and arcitecture etc (keep the record we write it when we're done)"

Produced:
- docs/PRODUCT-PLAN.md (three phases) and docs/ARCHITECTURE-NOTES.md (running record for the final write-up).
- Landing page with an animated shopper journey (size check, weave reveal of the try-on, outfit, add to bag, live dashboard feed), AI-made images made with Fitloom's own try-on, logo, icons and social image, privacy and terms pages.
- Accounts: sign up, log in, invites, roles, account settings; the dashboard behind login at /app; security checks (cookies, cross-site posts, rate limits, image fetch guard).
- Shopify App Store research in docs/SHOPIFY-APP-STORE.md.


## 2026-12-15: a proper Shopify app, and the data in Shopify admin

Prompt: "ok, I updated and tryed all working, let see what is needed to make it a proper shopify app and is the data visible on the shopify admin?"

Produced:
- A check through the Admin API: all 84 products carry the approved details in the `fit_agent.details` metafield. Shopify admin does not show them on the product page, because the metafield has no definition.
- The steps to an App Store app, in docs/SHOPIFY-APP-STORE.md.

## 2026-12-15: dashboard, ROI and a cheaper model

Prompt: "I want to keep the current custom app we named it fit agent so It's fine. Let's focus on finishing the custom app first first dashboard styling isn't good at all, and it needs over time chatrs etc, you should add ROI as well. after you're done. I should be able to switch to another LLM as well, I want to switch to a cheaper one. investigate what are my option and how can I get the API for that model"

Produced:
- A new dashboard design with ROI first: the net gain with its 95% range, a breakdown, and the merchant's own margin, return cost and plan fee.
- Charts over time: agent-on vs agent-off for net revenue per visitor, conversion, order value and refunds, plus daily use and model cost, each with hover details and a table view.
- A model switch on the Model calls page (Gemini, OpenRouter and OpenAI models, the cost per call, and a Test button). The research is in docs/MODEL-OPTIONS.md. It also found that a try-on call costs $0.068, not $0.040, so the call logs were re-priced.

## 2026-12-15: judging the build against the brief

Prompt: "ok now compare what we built against the task and judge it and tell me where is the gaps"

Produced:
- A gap list for each deliverable: the write-up, the commercial kit, the repo and session log, the customer conversations and the session prep.

## 2026-12-15: the landing page hero

Prompt: "the hero animation for landing page must be cooler and magical and show the build outfit at cart as well,"

Produced:
- A new hero: threads weave the try-on onto the shopper, the items fly to the bag, and "Build the outfit" runs in the cart, through to the order.

## 2026-12-15: repo, session log, commercial kit and competitor review

Prompt: "create a task list and do these (…): regarding your judgement on the result agains the task, there is no chrome extention!!! it's shopify app!! and we're good. for github, push what we have and use the session log I want to improve brand identity of fitloom before finalising the comercial docs, build it but we'll improve the style logo, etc review the agent and compare it with compatitors (specially shopify) and tell me what is missing what can we add or improve agent ux on both sides. I know onboarding is missing"

Produced:
- This repo on GitHub, with the cleaned session log in docs/session-log, made by tools/export-session-log.mjs.
- Drafts of the commercial kit in commercial/: pricing, an ROI calculator and a one-pager. One brand file styles all three, ready for the brand refresh.
- docs/COMPETITOR-REVIEW.md: the free agents (Shopify, Google, Microsoft, OpenAI), the paid fit, try-on, outfit and AI sales apps, and the ranked gaps on the shopper and merchant sides, with onboarding first.

## 2026-12-16: the brand

Prompts: "yes but use nanobanan it's better for images" (to: prepare 3 brand directions?), then "B, Loom".

Produced:
- Three directions in brand/directions.html (Atelier, Loom, Mirror), with logos and mood images made by Nano Banana 3 for $0.24.
- The Loom brand in brand/: a vector logo drawn from code, icons, a social image and a brand guide.
- The site, sign-up pages, dashboard and commercial kit in the Loom colours, with Sora headings served from fitloom.live.

## 2026-12-16: pricing and ROI pages live

Prompt: "Yes, publish both" (to: publish the pricing and ROI calculator pages on fitloom.live?).

Produced:
- https://www.fitloom.live/pricing: the plans for after the beta, what every plan includes, the try-on cap, the refund promise and questions.
- https://www.fitloom.live/roi: the ROI calculator, with links from the home page, the FAQ and the footers.

## 2026-12-16: an ROI calculator built on benchmarks

Prompt: "for roi clculator things like how many try fitloom and more order and uplift should be calculated by you based on benchmarks, you have some data on you from that deep research plus there are come compatitors, look what they do and their pricing model etc"

Produced:
- Research on competitor ROI calculators (Bold Metrics, Zipchat, Rep AI, Rebuy, CommerceGurus, Gorgias, iAdvize and others) and on usage and effect benchmarks (Zalando's A/B tests, GenLook's try-on funnel across 890 stores, Contentsquare, Fit Analytics).
- The calculator now asks only for store numbers. Fitloom's use, try-ons and effects come from a benchmark funnel in three scenarios, with a whole-store check and the days to pay back each month's cost. The reasoning is in commercial/ROI-BENCHMARKS.md.
- GenLook now sells try-on with size advice and outfits from $29 a month, so the competitor review and the price comparison were corrected.

## 2026-12-16: lower prices and one navigation

Prompt: "yes update them and also navigation chang when I click on pricing is that intentional?" (to: lower the plan prices to answer GenLook?)

Produced:
- New prices: Starter $39 (300 try-ons, then $0.12), Growth $149 (1,500, then $0.10), Scale from $599 (6,000, then from $0.08), in the pricing doc, both calculators, the one-pager and the website.
- The pricing, ROI, privacy and terms pages now use the home page's header and footer, so the navigation stays the same on every page.

## 2026-12-16: landing page images and story, and pricing with ROI

Prompt: "review landing page images and contetn and recreate images with gemini and update numbers and why they should use fitloom etc and ROI isn't on the menu, it can be part of the pricing page? explain the pricing in roi page? not sure, look at best practices"

Produced:
- New landing images made with Nano Banana 3 (an AI-made shopper, an olive quilted jacket and ecru trousers), and the two try-on images made with Fitloom's own try-on code (7.4 s and 9.1 s, about $0.04 each). A new dashboard screenshot in the Loom style, with sample data marked "not proven yet".
- A "Why Fitloom" section with sourced numbers (about 30% of fashion items returned, 52.9% of returns for size or fit, £14-37 per return), a comparison with the free agents, Zalando's 2.1% result and the calculator's expected case.
- Honest beta wording ("we set it up with you") in place of self-serve promises, and two new FAQ answers.
- Following pricing-page practice, a quick "Will it pay for itself?" estimate under the plans, linked to the full calculator with the same numbers; the ROI page explains the pricing and counts as part of Pricing in the menu.

## 2026-12-16: the dashboard graphic

Prompts: "look at this strech deform screenshot!! you don't have to show the exact screenshot, a graphic with same title on dahboard with number would do", then "use nano banana for images on this session always. including above task".

Produced:
- The stretch came from the image's fixed 900 px height while the page shrank only its width. Images in that frame now keep their shape.
- A dashboard graphic made with Nano Banana 3 (two variants, $0.09): "Return on investment", the net gain with a "Sample data" tag, the running total, and three stat boxes. Cropped to the card so its text stays readable.

## 2026-12-16: the review's UX changes, built

Prompt: "did you impliementedd all the ux improvment on seller and buyer? I told you a couple of prompt ago. is there any not impliemented findings? go back to the task and review the gaps plus you shoul include user agent view in the landing pgae as well, we are a chatbot (but this is a lower proirity task) first make sure the task is fulfilled"

Produced:
- A check of all 20 changes in the competitor review against the code: only the faster try-on model, the refund promise and the per-feature funnel were in place.
- Shopper side: a size in one tap, a fit hint for every shopper, the privacy line at upload, a try-on that starts once the photo is saved, buy the whole look in one tap, share, the merchant's look offer, delivery and returns answers from the store's policies, order status, a hand-off to the store's chat, answers in the shopper's language, "Try on" on collection pages, "Build the outfit" in the cart drawer, and "How did it fit?".
- Merchant side: a home page with the 5-step setup guide, preview and launch, the weekly summary and a test chat; controls; corrections that become store answers; size charts per section, read from an image if needed; a button text test; fit answers and pages with no size guide in Insights; the fit-details metafield definition.
- A chat view of the agent on the landing page, and the build status of each change in the competitor review.

## 2026-12-16: the write-up

Prompt: "Draft the write-up"

Produced:
- `docs/WRITE-UP.md`, a two-page draft against the brief's list: what I built and why it ships first, what I left out, the assumptions, the research, the questions the build does not answer by itself, the 18-month view and the roadmap. The two customer conversations are left open for me to fill in.
- A fact check against the repo and the code. It cut a figure whose source could not be reached, fixed the tap counts and the source pointers, and added the caveats the evidence needs.
- `tools/build-write-up.py` prints it to `docs/write-up.pdf` on two A4 pages.
- Two widget fixes found while counting taps: "Try on" on a collection page stopped the widget (the chat's own `history` list hid the browser's), and the try-on used the page's preselected size before the shopper's own size.

## 2026-12-16: size first, from the shopper survey

Prompt: "delete the test answer and Let's change the product, let's go ahead with size and highlight see it on me on the agent to encourage them to try it"

Produced:
- The survey's test answer is deleted; 7 real answers remain (results in `docs/SHOPPER-QUESTIONNAIRE.md`).
- The agent gives the size first: the floating button says "Find my size" and opens the size answer. "See it on me" is highlighted in the fit line and in a card under the size, with the privacy promise. Try-on events record where the shopper started them.
- The write-up's tap counts and research section now show the survey and the change it caused.

## 2026-12-16: Shopify Inbox's agent against Fitloom

Prompt: the transcript of a conversation with Shopify Inbox's agent on the demo store's hoodie.

Produced:
- The same four questions sent to Fitloom on the same product, and the comparison in `docs/research/INBOX-VS-FITLOOM.md`.
- A fix the test found: Fitloom's chat claimed a "regular fit" that no product data states. The chat now reads the approved fit details and may not guess a fit.

## 2026-12-16: FITS AI, hands-on

Prompt: a screenshot of a try-on on the FITS demo store, with the links to the demo product and the App Store listing.

Produced:
- `docs/research/FITS-TRYON.md`: the app (5.0 from 7 reviews, launched Feb 20, from free for 20 try-ons to $100 for 1,000, Nano Banana), what the shopper sees, and a comparison with Fitloom. The screenshot with the tester's face is not kept.
- FITS added to the competitor review and to the price comparison; the write-up's research names it.


## 2026-12-17: what goes with it, right after the try-on

Prompt: "I want to show what goes with this after user tries see it on me. eg: I try see it on me for a tshirt and after the photo I want a list of products (up to 3) that goes well with the tshirt. when I click see togher I should see the combination of 2 items as a photo. make sure the items you recomend has the size of the user"

Produced:
- After "See it on me", up to 3 pieces that go with the item appear under the photo, with no extra tap. Each one is in stock in the shopper's size, from their profile and the size they just tried. Where the sizes do not map (for example waist sizes), Fitloom's size advice decides.
- "See together on me" puts both pieces on the shopper's photo, each in that size, and "Add the look to bag" adds both in those sizes.
- The whole look now takes 6 taps, down from 8. The write-up and the prototype note say so.
