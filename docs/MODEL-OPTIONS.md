# Model options: try-on images and text

Read Dec 15. Prices come from official price pages unless a row says otherwise. Each cost per try-on uses our Dec 15 call log: 740-2,420 input tokens and one 1K output image (about 1 MP). "Not confirmed" means no official page states the fact.

## Summary

- A try-on really costs about USD 0.068 today, not USD 0.040, so 1,000 try-ons cost about USD 68. Google bills gemini-3.1-flash-image image output at USD 60 per 1M tokens, and a 1K image uses 1,120 tokens.
- Our text prices are also too low. gemini-3.1-flash-lite costs USD 0.25 per 1M input and USD 1.50 per 1M output tokens, so an advice call costs about USD 0.00088.
- Try-on choice 1 is Google gemini-nano-banana-3 or gemini-nano-banana-2.1, at USD 0.0336 per 1K image. 1,000 try-ons cost about USD 36-40, a saving of about USD 30. The key and the code stay the same, and both models rank above our current model on a public multi-image edit leaderboard.
- Try-on choice 2 is Alibaba qwen-image-2.1-turbo at USD 0.016 per image, with up to 10 input images. 1,000 try-ons cost about USD 16, a saving of about USD 52. No public likeness test exists, so it must pass our own blind test first.
- Try-on choice 3 is ByteDance Seedream 5.0 Flash on BytePlus ModelArk at USD 0.018 per image, with free input images. 1,000 try-ons cost about USD 18, a saving of about USD 50. It also needs our blind test, and its default watermark must be switched off.
- Text choice 1 is OpenAI gpt-6-luna and choice 2 is Anthropic Claude Haiku 5.5. Both cost USD 0.10 per 1M input and USD 0.50 per 1M output tokens, so an advice call costs about USD 0.00033. Choice 3 is to stay on gemini-3.1-flash-lite, because the full text saving is only about USD 2 per 1,000 visits.
- Do not use the Black Forest Labs (FLUX) API, because its API terms let it train on our inputs and outputs. Avoid the DeepSeek API, because no page promises no training. Use Mistral only with its training switch off.
- All recommended providers sell pay-as-you-go and say they do not train on paid API data. Google, OpenAI and BytePlus list the UK as supported, and Google allows only its paid tier for apps with UK users. UK sign-up for Alibaba Cloud and Anthropic is not confirmed on the pages read.

## 1. What our current setup costs at today's Google prices

| Model | Our assumption (per 1M tokens) | Google price on Dec 15 (per 1M tokens) | Real cost per call |
|---|---|---|---|
| gemini-3.1-flash-image (try-on today) | USD 0.50 in, USD 30 out | USD 0.50 in. USD 3 text and thinking out. USD 60 image out. A 1K image is 1,120 tokens, so USD 0.067. | About USD 0.068 per try-on |
| gemini-3.1-flash-lite-image (tested, copied props) | USD 0.25 in, USD 30 out | USD 0.25 in. USD 1.50 text out. USD 30 image out. A 1K image costs USD 0.0336. | About USD 0.035 per try-on |
| gemini-2.5-flash-image (backup) | USD 0.30 in, USD 30 out | USD 0.30 in. USD 0.039 per image up to 1024x1024. | About USD 0.040. Shuts down Mar 15, 2027. |
| gemini-3.1-flash-lite (text today) | USD 0.10 in, USD 0.40 out | USD 0.25 in. USD 1.50 out, thinking included. | About USD 0.00088 per advice call |
| gemini-3.5-flash-lite (text backup) | USD 0.10 in, USD 0.40 out | USD 0.30 in. USD 2.50 out. | About USD 0.0012 per advice call |
| gemini-flash-lite-latest (text backup) | USD 0.10 in, USD 0.40 out | Not on the price page. The alias bills as the model behind it. | Not confirmed |

- Our log shows 1,314-1,357 output tokens per try-on. That fits one 1K image (1,120 tokens) plus about 200-240 thinking and text tokens. This split is our reading, because the log stores only the total.
- `server/gemini.ts` prices every output token at one rate. Image tokens and thinking tokens have different rates. `usageMetadata.candidatesTokensDetails` splits output tokens by modality, so the log can price each part.
- gemini-2.5-flash-lite still costs USD 0.10 in and USD 0.40 out. Google now limits it to users who used it before.
- Batch costs half the Standard price, with a 24-hour target. Flex also costs half, with a 1-15 minute target. Our current and new image models do not support Flex.
- Neither Batch nor Flex suits a live try-on. Both suit catalogue details, and Batch suits site images.
- Google also lists gemini-3-pro-image at USD 0.134 per 1K image. gemini-3.1-flash-image at 512 px costs USD 0.045 per image.

Google data and billing rules:

- The free tier is "used to improve our products", and the paid tier is not. The image models have no free tier.
- The Gemini API terms allow only Paid Services for apps that serve users in the UK, EEA or Switzerland. For those users, the paid data terms also cover free use.
- On the paid tier, Google logs prompts and responses for a limited period, only for abuse checks and legal duties.
- An invite-only Contributor Tier gives up to half off in exchange for data use. Do not accept it.
- Tier 1 needs billing and a USD 5 prepayment, and caps spend at USD 250 a month. Prepayments of USD 100 in total move the account to Tier 2, with a USD 2,000 cap.

## 2. Table A, image options

Price per try-on means one edit at about 1 MP, with the shopper photo plus 1-4 product photos. Arena scores are crowd votes on edits, not likeness tests.

| Rank | Provider | Model | Price per try-on | Multi-image input | Likeness evidence | Latency | Trains on API data? | Key steps | Source |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Google Gemini API | gemini-nano-banana-3 | About USD 0.036-0.040 (USD 0.0336 image, input at USD 1.50 per 1M, thinking at USD 7.50 per 1M). About USD 36-40 per 1,000. | Up to 14 references. Mask edits keep unmasked pixels. | Arena multi-image edit #2 (1,498). Arena portraits #7 (1,448). | Not published | Paid tier: no. No free tier for this model. | Same key. Change the model ID. | G1, G3, G15, AR1, AR2 |
| 1 | Google Gemini API | gemini-nano-banana-2.1 | Same as gemini-nano-banana-3 at 1K | Up to 14 references. Consistency for up to 4 people. | Arena multi-image edit #10 (1,416). Our current model is #13 (1,371). | Not published. Google says "Flash-level speed". | Paid tier: no. No free tier for this model. | Same key. Change the model ID. | G1, G2, AR1 |
| 2 | Alibaba Cloud Model Studio | qwen-image-2.1-turbo | USD 0.016, output only. About USD 16 per 1,000. 10 free images for 90 days. | Up to 10 references | Alibaba calls it the best value in the Qwen-Image series. Arena portraits names Qwen-Image-2.1 the best open model. | Not published | No. Alibaba says it never uses customer data for model training. | Alibaba Cloud account, Model Studio, Singapore key (section 4) | A1, A2, A3, AR2 |
| 3 | BytePlus ModelArk | dola-seedream-5-0-flash-260915 | USD 0.018. Input images are free. About USD 18 per 1,000. | Up to 10 references | No public ranking for Flash. Seedream 5.5 is #8 (1,432) on Arena multi-image edit. | Not published | No, unless we authorise it. Filtered content stays 180 days in Malaysia. | BytePlus account, activate model, key (section 4) | B1, B2, B3, AR1 |
| - | BytePlus ModelArk | dola-seedream-5-5-261028 | USD 0.036-0.060 (USD 0.020 output plus USD 0.008 per input image) | Up to 10 references | Arena multi-image edit #8 (1,432). Arena portraits #10 (1,413). | Not published | As rank 3 | As rank 3 | B1, AR1, AR2 |
| - | BytePlus ModelArk | dola-seedream-5-0-pro-260628 | USD 0.048-0.057 (USD 0.045 output, first input free, then USD 0.003 per input) | Up to 10 references | Arena multi-image edit #11 (1,412) | Not published | As rank 3 | As rank 3 | B1, AR1 |
| - | Alibaba Cloud Model Studio | qwen-image-3.0 | USD 0.036-0.039 (USD 0.03 output plus USD 0.003 per input image) | 1-3 images only | No ranking found | Not published | As rank 2 | As rank 2 | A1, A2 |
| - | xAI | grok-imagine-image | USD 0.02 per image. fal charges USD 0.022, of which USD 0.002 is for image input. xAI lists no input fee (not confirmed). About USD 20-30 per 1,000. | Multi-reference `images` array. xAI says up to 5, but the limit for this model is not confirmed. | No ranking for this model | Not published | No, without our explicit permission. 30-day retention. | console.x.ai, prepaid credits, key | X1, X2, X3, X5, X6 |
| - | xAI | grok-imagine-image-2.0 | USD 0.06-0.09 (USD 0.04 per 1K image plus USD 0.01 per input image) | Up to 5 | Arena portraits #8 (1,437) | Not published | As above | As above | X1, X4, AR2 |
| - | Microsoft Foundry (Azure) | MAI-Image-2.7-Flash (Preview) | About USD 0.016-0.024 (USD 10 per 1M image out, USD 2.50 per 1M image in). Tokens per image not confirmed. | Up to 5 references | No ranking for Flash | Not published | No. Foundry data is not used to train models. | Azure subscription, Foundry project, model deployment | M1, M2, M3 |
| - | Microsoft Foundry (Azure) | MAI-Image-2.7 (Preview) | About USD 0.053-0.078 (USD 34 per 1M image out, USD 8 per 1M image in). Tokens per image not confirmed. | Up to 5 references | Arena portraits #4 (1,467). Arena multi-image edit #6 (1,452). | Not published | As above | As above | M1, M2, M3, AR1, AR2 |
| - | OpenAI | gpt-image-2 (medium, 1024x1536) | At least USD 0.043 (USD 0.041 output plus input). Inputs always use high fidelity at USD 8 per 1M image tokens. The input token count is not published. | Multiple references | Arena multi-image edit #5 (1,456) | Complex prompts take up to 2 minutes | No, unless we opt in | platform.openai.com, credits, key. Image models may need organization verification. | O1, O2, O5, AR1 |
| - | OpenAI | gpt-image-2.5 and gpt-image-2.6 (Flare, Sunburst) | Same token rates as gpt-image-2. Tokens per image are not published. | Multiple references | gpt-image-2.5-sunburst is Arena #1 on multi-image edit (1,527) and portraits (1,517) | Not published | No, unless we opt in | As above | O1, O2, AR1, AR2 |
| - | OpenAI | gpt-image-1, gpt-image-1-mini | Shut down. gpt-image-1 shut down on Oct 23. | - | - | - | - | - | O2 |
| - | Black Forest Labs | FLUX VTO v2 (try-on) | USD 0.0475 (USD 0.0375 first MP plus USD 0.005 per input MP) | Person plus 1 garment image. Several garments go on one canvas. | BFL claims markedly better face preservation in v2 | BFL says "low latency" | Yes. The API terms let BFL train on inputs and outputs. | Do not use | F1, F2, F3 |
| - | Black Forest Labs | FLUX 3.1 Image Fast, FLUX 3 Image Klein | USD 0.015 (USD 0.0075 until Dec 17) and USD 0.009 at 1K. References are free. | Up to 10 references | No ranking found | Not published | Yes, as above | Do not use | F1, F3 |
| - | Black Forest Labs | FLUX.2 [klein] 4B, FLUX.2 [pro], FLUX.1 Kontext [pro] | USD 0.016-0.019, USD 0.06-0.105 and USD 0.04 | Yes | No ranking found | Not published | Yes, as above | Do not use | F1, F4 |
| - | fal.ai (reseller) | Seedream 5.0 Flash edit, Qwen Image 3 edit, FLUX 3.1 Fast edit, Grok Imagine edit, Nano Banana 2 edit | USD 0.027, USD 0.04, USD 0.015, USD 0.022 and USD 0.08 | As the base model | As the base model | Not published | fal does not train on client content, except models marked "Pending Enterprise Ready". Partner models send content to the model maker. Which models do so is not confirmed. | fal.ai account, prepaid credits, key | FAL1, FAL2, FAL4 |
| - | Replicate (reseller) | bytedance/seedream-5-pro | USD 0.045 at 1K | Yes | As the base model | Not published | Not confirmed. The terms license customer data to make "Resultant Data". | replicate.com account, key | R1, R2 |
| - | FASHN | tryon-v1.6 | USD 0.075 (1 credit). Costs about USD 7 more per 1,000 than today. | Person plus 1 garment | Dedicated try-on model. No public ranking. | About 5 s, 8 s or 12-17 s by mode | No | app.fashn.ai, credits (minimum USD 7.50), key | FA1, FA2, FA3 |
| - | FASHN | tryon-max | USD 0.075 (fast or balanced, 1K). USD 0.15 (quality). | One product image. A full outfit goes in one image. | FASHN says it keeps identity and pose | About 10 s (fast, 1K) | No | As above | FA2 |
| - | Bria (through fal) | fibo-edit-1.5 virtual-try-on | USD 0.04 | 1-3 garment images | No ranking found | Not published | fal terms apply | fal key | FAL1 |
| - | Google Cloud Vertex AI | virtual-try-on-001 | USD 0.06 | Person plus 1 clothing image | - | - | Not checked | Do not use. Deprecated Sep 14. Retires Mar 15, 2027. | V1, V2 |
| - | Kling AI | Kolors virtual try-on v1.5 | USD 0.07 on fal | Person plus 1 garment | - | - | Not confirmed | Do not use. fal marks it deprecated. Kling's page could not be read. | FAL1, K1 |
| today | Google Gemini API | gemini-3.1-flash-image | About USD 0.068 at 1K. About USD 0.046 at 512 px. | Many references | Our test: keeps likeness, adds no props. Arena multi-image edit #13 (1,371). | About 9-10 s (our log) | Paid tier: no | Current key | G1, G5, AR1 |
| - | Google Gemini API | gemini-3.1-flash-lite-image | About USD 0.035. Batch USD 0.0168 per image. | Google says it is not optimised for multiple references | Our test: copied props from product photos | Google targets under 2 s. Our log shows 4.9 s. | Paid tier: no | Current key | G1, G4, G15 |
| - | Google Gemini API | gemini-2.5-flash-image | About USD 0.040 | Yes | - | - | Paid tier: no | Shuts down Mar 15, 2027 | G1 |

## 3. Table B, text options

The advice call is 2,300 input and 200 output tokens. The cost assumes no hidden reasoning tokens, so set `reasoning_effort` to "none" on gpt-6-luna and leave thinking off on Claude. Each provider counts image tokens in its own way, so the skin-tone call can cost more or less than the table suggests.

| Rank | Provider | Model | USD per 1M in / out | Advice call | Vision | JSON mode | Trains on API data? | Source |
|---|---|---|---|---|---|---|---|---|
| 1 | OpenAI | gpt-6-luna | USD 0.10 / USD 0.50 | USD 0.00033 | Yes | Yes (Structured Outputs) | No, unless we opt in. No free tier for this model. | O1, O3, O5, O6 |
| 2 | Anthropic | claude-haiku-5-5 | USD 0.10 / USD 0.50 (prompts up to 100,000 tokens) | USD 0.00033 | Yes | Yes (structured outputs) | No | AN1, AN2, AN3, AN4, AN5 |
| 3 | Google | gemini-3.1-flash-lite (today) | USD 0.25 / USD 1.50 | USD 0.00088 | Yes | Yes | Paid tier: no. Free tier: yes, except for UK, EEA and Swiss users. | G1, G7 |
| - | Google | gemini-3.1-flash-lite on Batch or Flex | USD 0.125 / USD 0.75 | USD 0.00044 | Yes | Yes | Paid tier: no | G1, G9, G10 |
| - | Google | gemini-2.5-flash-lite | USD 0.10 / USD 0.40 | USD 0.00031 | Yes | Yes | Paid tier: no. Only for projects that used it before. | G1, G6 |
| - | Google | gemini-3.5-flash-lite | USD 0.30 / USD 2.50 | USD 0.0012 | Yes | Yes | Paid tier: no | G1 |
| - | Amazon Bedrock | Nova Lite | USD 0.06 / USD 0.24 (US East). USD 0.084 / USD 0.336 (London). | USD 0.00019 (US East). USD 0.00026 (London). | Yes | Not confirmed | No. Content does not improve the base models. | AW1, AW2 |
| - | Amazon Bedrock | Nova 2 Lite | USD 0.30 / USD 2.50 (global routing) | USD 0.0012 | Yes | Not confirmed | No | AW1, AW2 |
| - | Mistral | Ministral 3 8B (ministral-8b-2512) | USD 0.15 / USD 0.15 | USD 0.00038 | Yes | Yes | Yes, unless "Anonymous improvement data" is switched off | MI1, MI2, MI3 |
| - | Mistral | Mistral Small 4 | USD 0.15 / USD 0.60 | USD 0.00047 | Not confirmed | Yes | As above | MI1, MI3 |
| - | Alibaba Cloud | qwen3.8-omni-flash (International) | USD 0.15 / USD 0.47 | USD 0.00044 | Yes | Not confirmed | No | A1, A3, A6 |
| - | DeepSeek | deepseek-flash (V4.1 Flash) | USD 0.30 / USD 1.20 at peak. USD 0.15 / USD 0.60 off-peak. | USD 0.00093 at peak. USD 0.00047 off-peak. | Yes | Yes | Not confirmed. The privacy policy allows training on service data. | D1, D2, D3 |
| - | OpenAI | gpt-5.4-nano | USD 0.20 / USD 1.25 | USD 0.00071 | Yes | Not checked | No, unless we opt in | O1, O4 |
| - | OpenAI | gpt-5-nano | Not on the price page. Deprecated and due to shut down. | - | - | - | - | O4 |
| - | Cerebras | inkling-2-small (limited preview) | USD 0.19 / USD 1.50 | USD 0.00074 | Yes | Not checked | Not confirmed | C1, C2 |
| - | Groq | qwen/qwen3.8-27b (the only vision model listed) | USD 0.80 / USD 4.00 | USD 0.0026 | Yes | Not checked | No statement found. Groq keeps no inference data by default. | GR1, GR2, GR3 |
| - | Anthropic | claude-haiku-4-5 | USD 1 / USD 5 | USD 0.0033 | Yes | Yes | No | AN1 |
| - | xAI | grok-4.3 (cheapest text model) | USD 1.25 / USD 2.50 | USD 0.0034 | Not checked | Not checked | No, without our explicit permission | X1, X3 |
| - | OpenRouter | Many models with one key | Provider price with no markup, plus a 5.5% fee (USD 0.80 minimum) on card top-ups | About USD 0.00035 for gpt-6-luna | Per model | Per model | OpenRouter logs no prompts by default. Account settings can block providers that train. | OR1, OR2 |

Text notes:

- One of each text call (advice, match, chat, catalogue details, skin tone) costs about USD 0.0032 on gemini-3.1-flash-lite. The same calls cost about USD 0.0012 on gpt-6-luna or Claude Haiku 5.5.
- So a text switch saves about USD 2 per 1,000 visits. Switch only if the JSON and latency tests pass, because a second vendor adds a second DPA and key.
- Our log shows 1.4-1.9 s for most gemini-3.1-flash-lite calls. No other provider publishes a latency figure for these models.

## 4. How to get the keys

These steps cover the three try-on choices and the first text choice.

### Google Gemini API (gemini-nano-banana-3 or gemini-nano-banana-2.1)

1. Sign in at https://aistudio.google.com/apikey with the account that owns the current project.
2. Open https://aistudio.google.com/projects and read the Billing Tier column.
3. If the column shows "Set up billing", click it and link a Cloud Billing account with a card.
4. Prepay at least USD 5. This gives Tier 1, with a USD 250 monthly cap.
5. Set a project cap under "Monthly spend cap", then "Edit spend cap".
6. Keep the current key, or create a new one. New keys are auth keys since May 28, and the API rejects unrestricted standard keys.
7. Turn down any Contributor Tier invite.

There are no free credits for the image models. The UK is an available region, and an app with UK users must use the paid tier.

### Alibaba Cloud Model Studio (qwen-image-2.1-turbo)

1. Create an Alibaba Cloud international account at https://www.alibabacloud.com.
2. Open the Model Studio console and select the Singapore region. Each region has its own keys, endpoints and models.
3. Use the default workspace, or create one for Fitloom.
4. On the API Key page, click "Create API Key" and select the workspace.
5. Use the 10 free images (90 days, Singapore only) for the first tests.

The pages read do not say if sign-up needs a card or an identity check (not confirmed). Alibaba says it never uses customer data for model training. Default retention of prompts and responses is up to 30 days. Zero data retention is for enterprise customers. The Frankfurt region lists qwen-image-2.1-turbo only at the Global scope, at USD 0.014133 per image.

### BytePlus ModelArk (Seedream 5.0 Flash)

1. Register and complete identity authentication at https://console.byteplus.com/auth/signup.
2. Open Model activation at https://ai.byteplus.com/ark/region:ap-southeast-1/openManagement.
3. Activate dola-seedream-5-0-flash-260915, and dola-seedream-5-5-261028 as the fallback.
4. Add a payment method when the console asks. The exact billing steps are not on the pages read.
5. Create a key at https://ai.byteplus.com/ark/region:ap-southeast-1/apiKey.
6. Do not authorise any data-sharing or reward program.

New users get a free inference quota per model, but the free quota for Seedream images is not confirmed. ModelArk lists the UK as an available country. Card payment from the UK is not confirmed on the pages read. Seedream runs in the Johor (Malaysia) region. ModelArk can process data in Malaysia, Indonesia or the EU/EEA.

### OpenAI (gpt-6-luna, text)

1. Sign up at https://platform.openai.com/signup and verify a mobile number. Key creation needs the verified number.
2. Open https://platform.openai.com/settings/organization/billing/overview and add a card.
3. Buy at least USD 5 of credits. This gives the Build tier, with a USD 500 monthly usage limit.
4. Create a project and a key at https://platform.openai.com/api-keys.
5. Leave data sharing off. The API does not train on our data unless we opt in.

There are no free credits, and gpt-6-luna does not support the free tier. The UK is a supported country.

## 5. API shape notes

All four are plain HTTPS with JSON and a key header, so `fetch` works with no SDK.

### Google Gemini (same call as today)

- Endpoint: `POST https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent`
- Auth header: `x-goog-api-key: <key>`
- Body: `contents[0].parts` holds the prompt text and base64 `inlineData` images. Set `generationConfig.responseModalities` to `["TEXT","IMAGE"]`.
- Image settings: `generationConfig.imageConfig.aspectRatio` and `imageSize: "1K"`. Set `generationConfig.thinkingConfig.thinkingLevel: "MINIMAL"` to cut time and thinking tokens.
- Sync. The image comes back as base64 `inlineData`, and `usageMetadata.candidatesTokensDetails` splits IMAGE and TEXT tokens.
- Async: the Batch API at half price, with a 24-hour target. Google also offers a newer Interactions API, which we do not need.

### Alibaba Model Studio (Qwen image)

- Endpoint (OpenAI-compatible): `POST https://{WorkspaceId}.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1/images/generations`. The older host `dashscope-intl.aliyuncs.com` still works.
- Auth header: `Authorization: Bearer <key>`
- Body: `model: "qwen-image-2.1-turbo"`, `prompt`, `image` (an ordered array of URLs or base64, up to 10), `size`, `n: 1`, `response_format: "b64_json"`.
- Edits use the `image` field on `/images/generations`. Alibaba does not use the multipart `/images/edits` form.
- Sync in this mode. A DashScope async mode with task polling also exists. The watermark is off by default.
- Text models use `/compatible-mode/v1/chat/completions` with the same key.

### BytePlus ModelArk (Seedream)

- Endpoint: `POST https://ark.ap-southeast.bytepluses.com/api/v3/images/generations`
- Auth header: `Authorization: Bearer <ARK_API_KEY>`
- Body: `model`, `prompt`, `image` (an array of URLs or `data:image/<format>;base64,...` strings, up to 10), `size: "1K"`, `response_format: "b64_json"`, `watermark: false`, `output_format: "jpeg"`.
- The default size is 2K, and the default watermark adds an "AI-generated" mark at the lower right.
- Sync. A URL result expires after 24 hours, so `b64_json` is simpler. Text models use the OpenAI-compatible `/api/v3/chat/completions`.

### OpenAI (gpt-6-luna)

- Endpoint: `POST https://api.openai.com/v1/chat/completions`
- Auth header: `Authorization: Bearer <key>`
- Body: `model: "gpt-6-luna"`, `reasoning_effort: "none"`, `messages` with text parts and `image_url` parts (base64 data URLs work), and `response_format: {"type": "json_schema", ...}`.
- Sync. The Batch API (half price) suits catalogue details.

## 6. Our test, Dec 15

We checked the Google prices on the price page a second time. The figures in section 1 are correct. The code now prices image tokens apart from text and thinking tokens, and the call log and sample data were re-priced.

We ran each new Gemini image model on the made-up shopper and products from the website. Each model made one jacket try-on and one jacket-and-trousers outfit. Today's model made the same two looks for the website.

| Model | Cost per try-on | Time | Face, hair, pose, framing | Added props |
|---|---|---|---|---|
| gemini-3.1-flash-image (today) | About USD 0.068 | About 9-10 s (our log) | Kept | None |
| gemini-nano-banana-3 | USD 0.043-0.046 | 12-13 s | Kept. The jacket came out buttoned. | None |
| gemini-nano-banana-3, minimal thinking | USD 0.040-0.042 | 9.7 s (one item), 13.3 s (outfit) | Kept | None |
| gemini-nano-banana-2.1 | USD 0.043-0.045 | 16-18 s | Kept. Closest to today's look. | None |

- The new models cost more than the USD 0.034 image price, because they use more input and thinking tokens. Minimal thinking (`thinkingConfig.thinkingLevel: "MINIMAL"`) cut the thinking tokens from about 1,140 to about 390.
- This is one made-up shopper, not the blind test on 20-30 photos in section 7. It shows only that the models work with our prompt and keep a likeness.
- gemini-2.5-flash-lite is closed to our key. Google answers that it "is no longer available to new users".
- The result images are in `test/results/model-test/`.

## 7. Open points

- No provider publishes a likeness or face-match test. Run a blind test on 20-30 shopper photos before any switch. Check face, body, whole-body framing, aspect ratio and added props.
- Only our own log, FASHN and Google's Lite target give latency figures. Measure the median and slowest calls for each candidate.
- Input image tokens for gpt-image-2 and the MAI-Image models are not published, so their prices per try-on are estimates.
- Alibaba (Singapore) and BytePlus (Johor, Malaysia) process shopper photos outside the UK. Check each DPA and a UK transfer mechanism before production use.
- fal does not say which models send content to the model maker's own API.

## Sources

All read Dec 15, 2026, unless a line says otherwise.

- G1 Gemini API pricing: https://ai.google.dev/gemini-api/docs/pricing (now https://aistudio.google.com/docs/pricing), read Dec 15, 2026.
- G2 Nano Banana 2.1 model card: https://aistudio.google.com/docs/models/gemini-nano-banana-2.1, read Dec 15, 2026.
- G3 Nano Banana 3 model card: https://aistudio.google.com/docs/models/gemini-nano-banana-3, read Dec 15, 2026.
- G4 Nano Banana 2 Lite model card: https://aistudio.google.com/docs/models/gemini-3.1-flash-lite-image, read Dec 15, 2026.
- G5 Gemini 3.1 Flash Image model card: https://aistudio.google.com/docs/models/gemini-3.1-flash-image, read Dec 15, 2026.
- G6 Gemini models page: https://aistudio.google.com/docs/models, read Dec 15, 2026.
- G7 Gemini API Additional Terms: https://ai.google.dev/gemini-api/terms (now https://aistudio.google.com/docs/terms), read Dec 15, 2026.
- G8 Gemini billing and tiers: https://aistudio.google.com/docs/billing, read Dec 15, 2026.
- G9 Gemini Batch API: https://aistudio.google.com/docs/batch-api, read Dec 15, 2026.
- G10 Gemini Flex inference: https://aistudio.google.com/docs/flex-inference, read Dec 15, 2026.
- G11 Gemini logs policy (Contributor Tier): https://aistudio.google.com/docs/logs-policy, read Dec 15, 2026.
- G12 Gemini available regions: https://aistudio.google.com/docs/available-regions, read Dec 15, 2026.
- G13 Gemini API keys: https://aistudio.google.com/docs/api-key, read Dec 15, 2026.
- G14 generateContent reference: https://aistudio.google.com/api-reference/generate-content, read Dec 15, 2026.
- G15 Gemini image generation guide: https://aistudio.google.com/docs/image-generation, read Dec 15, 2026.
- AR1 Arena image edit, multi-image (page dated Dec 8): https://arena.ai/leaderboard/image/image-edit/multi-image, read Dec 15, 2026.
- AR2 Arena image edit, portraits (page dated Dec 8): https://arena.ai/leaderboard/image-edit/portraits, read Dec 15, 2026.
- A1 Alibaba Model Studio pricing: https://www.alibabacloud.com/help/en/model-studio/model-pricing, read Dec 15, 2026.
- A2 Qwen image generation and editing API: https://www.alibabacloud.com/help/en/model-studio/qwen-image-generation-and-editing-api-reference, read Dec 15, 2026.
- A3 Model Studio privacy notice: https://www.alibabacloud.com/help/en/model-studio/privacy-notice, read Dec 15, 2026.
- A4 Model Studio data retention policy: https://www.alibabacloud.com/help/en/model-studio/data-retention-policy, read Dec 15, 2026.
- A5 Model Studio API keys: https://www.alibabacloud.com/help/en/model-studio/get-api-key, read Dec 15, 2026.
- A6 Model Studio models: https://www.alibabacloud.com/help/en/model-studio/models, read Dec 15, 2026.
- B1 BytePlus ModelArk model pricing: https://docs.byteplus.com/docs/en/modelark/model-pricing, read Dec 15, 2026.
- B2 BytePlus image generation API: https://docs.byteplus.com/docs/en/modelark/image-generation-api, read Dec 15, 2026.
- B3 BytePlus ModelArk data processing: https://docs.byteplus.com/docs/en/modelark/BytePlus_ModelArk_Data_Processing, read Dec 15, 2026.
- B4 BytePlus free inference quota: https://docs.byteplus.com/docs/en/modelark/free-inference-quota, read Dec 15, 2026.
- B5 BytePlus ModelArk availability: https://docs.byteplus.com/docs/en/modelark/availability, read Dec 15, 2026.
- B6 BytePlus region availability: https://docs.byteplus.com/docs/en/modelark/region-availability, read Dec 15, 2026.
- X1 xAI pricing: https://docs.grok.com/developers/pricing, read Dec 15, 2026.
- X2 xAI multi-image editing: https://docs.grok.com/developers/model-capabilities/images/multi-image-editing, read Dec 15, 2026.
- X3 xAI data and privacy FAQ: https://docs.grok.com/developers/faq/security, read Dec 15, 2026.
- X4 xAI image quality retirement note: https://docs.grok.com/developers/migration/imagine-image-quality-nov-2, read Dec 15, 2026.
- X5 xAI images API reference: https://docs.grok.com/developers/rest-api-reference/inference/images, read Dec 15, 2026.
- X6 xAI quickstart and billing: https://docs.grok.com/developers/quickstart and https://docs.grok.com/console/billing, read Dec 15, 2026.
- M1 Microsoft Foundry MAI image models: https://learn.microsoft.com/en-us/azure/foundry/foundry-models/how-to/use-foundry-models-mai-image, read Dec 15, 2026.
- M2 Azure Retail Prices API, product "MAI Models": https://prices.azure.com/api/retail/prices, read Dec 15, 2026.
- M3 Microsoft Foundry data privacy: https://learn.microsoft.com/en-us/azure/foundry/responsible-ai/openai/data-privacy, read Dec 15, 2026.
- O1 OpenAI pricing: https://platform.openai.com/docs/pricing (now https://developers.openai.com/api/docs/pricing), read Dec 15, 2026.
- O2 OpenAI image generation guide: https://developers.openai.com/api/docs/guides/image-generation, read Dec 15, 2026.
- O3 OpenAI gpt-6-luna model page: https://developers.openai.com/api/docs/models/gpt-6-luna, read Dec 15, 2026.
- O4 OpenAI images and vision guide: https://developers.openai.com/api/docs/guides/images-vision, read Dec 15, 2026.
- O5 OpenAI data controls: https://developers.openai.com/api/docs/guides/your-data, read Dec 15, 2026.
- O6 OpenAI rate limits and usage tiers: https://developers.openai.com/api/docs/guides/rate-limits, read Dec 15, 2026.
- O7 OpenAI quickstart: https://developers.openai.com/api/docs/quickstart, read Dec 15, 2026.
- O8 OpenAI supported countries: https://developers.openai.com/api/docs/supported-countries, read Dec 15, 2026.
- AN1 Anthropic pricing: https://platform.claude.com/docs/en/about-claude/pricing, read Dec 15, 2026.
- AN2 Anthropic models overview: https://platform.claude.com/docs/en/about-claude/models/overview, read Dec 15, 2026.
- AN3 Anthropic structured outputs: https://platform.claude.com/docs/en/build-with-claude/structured-outputs, read Dec 15, 2026.
- AN4 Anthropic commercial terms: https://www.anthropic.com/legal/commercial-terms, read Dec 15, 2026.
- AN5 Claude Haiku 5.5 model page: https://platform.claude.com/docs/en/models/haiku-5-5/overview, read Dec 15, 2026.
- F1 Black Forest Labs pricing: https://bfl.ai/pricing, read Dec 15, 2026.
- F2 BFL virtual try-on docs: https://docs.bfl.ml/flux_tools/flux_vto, read Dec 15, 2026.
- F3 BFL FLUX API Service Terms (last revised Aug 4): https://bfl.ai/legal/flux-api-service-terms, read Dec 15, 2026.
- F4 BFL docs pricing (Kontext price from the page's own price table): https://docs.bfl.ml/quick_start/pricing, read Dec 15, 2026.
- F5 BFL website terms (training opt-out by email for website services): https://bfl.ai/legal/terms-of-service, read Dec 15, 2026.
- FAL1 fal model pages, for example https://fal.ai/models/bytedance/seedream/v5/flash/edit/llms.txt and https://fal.ai/models/fal-ai/fashn/tryon/v1.6/llms.txt, read Dec 15, 2026.
- FAL2 fal API Services terms: https://fal.ai/legal/api-services, read Dec 15, 2026.
- FAL3 fal data retention: https://fal.ai/docs/model-apis/data-retention, read Dec 15, 2026.
- FAL4 fal pricing: https://fal.ai/pricing, read Dec 15, 2026.
- R1 Replicate Seedream 5 Pro: https://replicate.com/bytedance/seedream-5-pro, read Dec 15, 2026.
- R2 Replicate terms: https://replicate.com/terms, read Dec 15, 2026.
- FA1 FASHN pricing: https://fashn.ai/pricing, read Dec 15, 2026.
- FA2 FASHN try-on docs: https://docs.fashn.ai/api-reference/tryon-v1-6 and https://docs.fashn.ai/api-reference/tryon-max, read Dec 15, 2026.
- FA3 FASHN data retention and privacy: https://docs.fashn.ai/api-overview/data-retention-privacy, read Dec 15, 2026.
- FA4 FASHN API setup: https://docs.fashn.ai/getting-started/api-setup, read Dec 15, 2026.
- V1 Vertex AI Virtual Try-On model page: https://docs.cloud.google.com/vertex-ai/generative-ai/docs/models/imagen/virtual-try-on-001, read Dec 15, 2026.
- V2 Vertex AI generative AI pricing: https://cloud.google.com/vertex-ai/generative-ai/pricing, read Dec 15, 2026.
- K1 Kling virtual try-on docs: https://kling.ai/document-api/api/image/virtual-try-on, could not be read on Dec 15, 2026.
- AW1 Amazon Nova pricing: https://aws.amazon.com/nova/pricing/ (prices from the AWS price file the page loads), read Dec 15, 2026.
- AW2 Amazon Bedrock FAQs: https://aws.amazon.com/bedrock/faqs/, read Dec 15, 2026.
- AW3 Amazon Bedrock API keys: https://docs.aws.amazon.com/bedrock/latest/userguide/api-keys.html, read Dec 15, 2026.
- MI1 Mistral API pricing: https://docs.mistral.ai/inference/pricing, read Dec 15, 2026.
- MI2 Mistral vision docs: https://docs.mistral.ai/llms/inference/conversations/vision/llms.txt, read Dec 15, 2026.
- MI3 Mistral training opt-out: https://help.mistral.ai/en/articles/455207-can-i-opt-out-of-my-input-or-output-data-being-used-for-training, read Dec 15, 2026.
- D1 DeepSeek pricing: https://api-docs.deepseek.com/quick_start/pricing, read Dec 15, 2026.
- D2 DeepSeek Open Platform terms: https://cdn.deepseek.com/policies/en-US/deepseek-open-platform-terms-of-service.html, read Dec 15, 2026.
- D3 DeepSeek privacy policy: https://cdn.deepseek.com/policies/en-US/deepseek-privacy-policy.html, read Dec 15, 2026.
- GR1 Groq models: https://console.groq.com/docs/models, read Dec 15, 2026.
- GR2 Groq data policy: https://console.groq.com/docs/your-data, read Dec 15, 2026.
- GR3 Groq vision: https://console.groq.com/docs/vision, read Dec 15, 2026.
- C1 Cerebras Inkling 2 Small: https://inference-docs.cerebras.ai/models/inkling-2-small, read Dec 15, 2026.
- C2 Cerebras image inputs: https://inference-docs.cerebras.ai/capabilities/image-inputs, read Dec 15, 2026.
- OR1 OpenRouter FAQ: https://openrouter.ai/docs/faq, read Dec 15, 2026.
- OR2 OpenRouter provider logging: https://openrouter.ai/docs/guides/privacy/provider-logging, read Dec 15, 2026.
