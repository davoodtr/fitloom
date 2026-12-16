# Shopify Inbox's agent and Fitloom, same product, same questions

Dec 16, on the demo store, Ditch Slash Badge Hoodie (£100, XXS-XXL). The product data has no size chart and no stated fit. Both agents got the same four messages.

## Shopify Inbox's free agent (transcript as the shopper saw it)

> **Shopper:** can you see it on me if I share my photo with you?
> **Inbox:** I can't view photos or accept image uploads here. If you describe what you're wearing and the fit you want, I can still help you judge how the hoodie might work with it.
>
> **Shopper:** what's the right size for me?
> **Inbox:** I can help narrow it down, but I'll need your usual hoodie size and, if you know it, your chest measurement. We have this style in XXS–XXL, and you can also tell me whether you prefer a closer or roomier fit. *(A product card, "What size do you usually wear?", and "Get personalized recommendations: Sign in".)*
>
> **Shopper:** my coat size is 38 uk
> **Inbox:** A UK coat size 38 isn't enough for us to confirm the right hoodie size—the store's sizing information doesn't provide a conversion or fit chart for this style. … Would you like me to connect you with our store team for a size recommendation?
>
> **Shopper:** is this over size?
> **Inbox:** The fit isn't confirmed as oversized in the available product details. We can confirm it's made from heavyweight 460gsm cotton loopback fleece, but there's no stated fit description or size chart. … Would you like me to connect you with our store team to confirm the fit?

What it gets right: it never invents a fit or a size, it names the fabric, and it offers the store team. Where the shopper gives up: after four messages there is no size, no fit answer and no way to see the hoodie on them, only two offers of a hand-off.

## Fitloom (same questions, through the agent's chat)

> **Shopper:** can you see it on me if I share my photo with you?
> **Fitloom:** I would love to help you see how the Ditch Slash Badge Hoodie looks! Please share your photo, and I will use the try-on feature to show you. *(Starts the try-on: the photo card opens.)*
>
> **Shopper:** what's the right size for me?
> **Fitloom:** … could you please share your measurements or let me know your usual size? *(Starts the size check: the one-tap size card.)*
>
> **Shopper:** my coat size is 38 uk
> **Fitloom:** Based on your 38 UK coat size, I recommend a size M for the Ditch Slash Badge Hoodie … *(Size card: M, medium confidence. "A 38 UK coat size typically corresponds to a medium in this menswear hoodie." "I assumed a standard fit … as no size guide is available.")*
>
> **Shopper:** is this over size?
> **Fitloom:** The product description does not specify if the fit is oversized. It is made of 100% cotton loop back fleece with some stretch. Would you like me to advise on the size or try it on for you?

## What changed because of this test

Before the fix, Fitloom answered the last question with "The Ditch Slash Badge Hoodie has a regular fit", which nothing in the product data says. Inbox was more honest there. The chat now reads the fit details the merchant approved for the product, and may not guess a fit: when the data is silent, it says so and offers the size check or the try-on. On a product whose approved details say "oversized", it answers from them.

## The count

| | Inbox | Fitloom |
|---|---|---|
| Size answer from a coat size | No; asks for a hoodie size or chest measurement | Size M, with the reasons and the assumption it made |
| See it on the shopper | No | Yes, try-on starts from the question |
| Fit question with no fit data | Says it is not stated; offers the store team | Says it is not stated; offers the size check or the try-on |
| Hand-offs offered | 2 | 0 |
