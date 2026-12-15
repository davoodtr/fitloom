# Project rules

Read BUILD-BRIEF.md before any work. It holds the product decisions.

- Keep the code simple, in plain TypeScript with few dependencies and one file per feature where possible. A change must be possible live in a few minutes.
- Keys live only in `.env` on this machine and in Vercel's settings. Never put a key in the extension, in a commit or in chat.
- Use the cheapest Gemini model that works. Log model, tokens, cost and time for every call.
- Never store the shopper's photo, measurements, gender or skin tone on the server.
- The agent rates the garment for the shopper, never the shopper's body or looks.
- Never place an order on a live store. Stop at the checkout page.
- Ask before you install a large dependency or set up an account or an external service.
- Write each new assumption in BUILD-BRIEF.md under Assumptions, with its date.
- Save each key prompt in docs/PROMPTS.md.
