# Fitloom brand: Loom

Chosen on Dec 16 from three directions (see [directions.html](directions.html)). The idea: AI weaves the outfit onto the shopper. One thread, one fit.

## Logo

- The mark is one violet thread that forms an f, with a coral knot. Where the thread crosses itself, the upper pass leaves a small gap in the lower pass, so the weave reads on any background.
- The word "fitloom" is set in Sora Bold. The font travels inside the logo files.
- Keep clear space of half the mark's width around the logo. Never stretch, recolour or outline it. On dark backgrounds, use the "on-dark" files.

| File (brand/logo/) | Use |
|---|---|
| fitloom-logo.svg | Light backgrounds |
| fitloom-logo-on-dark.svg | Dark backgrounds |
| fitloom-mark.svg, fitloom-mark-on-dark.svg | Small spaces, the dashboard feed |
| fitloom-icon.svg | App Store icon (square; the store rounds the corners) |
| fitloom-icon-rounded.svg | Favicons and app icons with round corners |

PNG and ICO exports are in `brand/export/`: favicons, apple-touch-icon, icon-512, app-store-icon-1200, logo PNGs and the social image og.png.

## Colours

| Name | Hex | Use |
|---|---|---|
| Midnight | #16123A | Text and dark surfaces |
| Cloud | #F6F5FF | Page background |
| Violet | #5B47FB | Buttons, links and the thread |
| Violet light | #8F82FF | The thread on dark backgrounds |
| Coral | #FF6A4D | The knot and small highlights, never text |
| Mint | #2BC4A0 | Good-news accents, never text on white |

Midnight on Cloud has a contrast of 16.4:1, and white on Violet 5.6:1. Both pass WCAG AA for normal text.

## Type

- **Headings:** Sora, served from fitloom.live (`server/web/assets/sora-latin.woff2`, one variable file for all weights). It is free under the SIL Open Font Licence (`sora-OFL.txt`).
- **Text:** the system sans-serif, so pages load fast.

## Rebuild the files

1. `node brand/build-logo.mjs` writes the SVGs in `brand/logo/`.
2. `node brand/render-assets.mjs` writes the PNG and ICO files in `brand/export/` (it needs Google Chrome).
3. Copy the files the site uses into `server/web/assets/` (logo.svg, logo-mark.svg, favicon.ico, favicon-32.png, apple-touch-icon.png, icon-512.png, og.png).
4. Change `?v=loom` in the page links to a new value, so browsers load the new files.

## Where the brand lives

- Website: `server/web/index.html` and `server/web/assets/legal.css`. Sign-up and log-in: `server/account.ts`. Dashboard: `server/pages.ts`. Commercial kit: `commercial/brand.css`.
- The storefront widget keeps each store's own font and button colour on purpose, so it never fights the merchant's brand.
- Nano Banana 3 made the concept images for the three directions (`make-images.ts`, $0.24). The final logo is a vector drawn from code.
