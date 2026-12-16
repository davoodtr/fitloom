# Shopper questionnaire

Seven questions for people who buy clothes online: four closed, three open. Questions 3-7 each test one hypothesis behind the build. Use it as a short form, or ask the questions at the start of each 15-minute demo call.

The form is live at https://www.fitloom.live/survey (also https://188-166-168-136.sslip.io/survey). Answers are stored on Fitloom's server, with no IP address and no cookie. They show on the dashboard page /app/survey, with a CSV download, for the store workspace only.

## Hypotheses and the questions that test them

| Hypothesis | Question |
|---|---|
| Fit is the main reason shoppers send clothes back | 3 |
| Shoppers pick a size they already know, so one tap on their usual size is enough for a first answer | 4 |
| Seeing clothes on themselves helps shoppers decide | 5 |
| Shoppers add a full-length photo when they trust where it goes | 6 |
| Shoppers use AI assistants to find clothes, and still decide on size and fit on the store's site | 7 |
| Buyers answer "How did it fit?" after delivery | In the demo call, not in the form |

Questions 1 and 2 show who answered. Men's and women's cuts fit differently, and the brief asks for people who shop online a lot.

## Text for the shopper

I am building a tool that helps people pick the right size and see clothes on themselves before they buy. These 7 questions take about 2 minutes. Your answers are anonymous unless you leave your email at the end, and I use them only for this research.

## Questions

1. What is your gender?
   - Woman
   - Man
   - Non-binary
   - Prefer not to say

2. How often do you buy clothes online?
   - Every week
   - A few times a month
   - About once a month
   - A few times a year or less

3. Think of the last item of clothing you sent back. What was it, and why did you send it back? If you never send clothes back, write "none". *(open)*

4. How do you choose your size when you buy clothes online? Tick all that apply.
   - The store's size guide
   - My usual size in that brand
   - Reviews that say it runs small or large
   - I order two sizes and send one back
   - I ask the store
   - Other: ____

5. Have you ever tried clothes on online, on your own photo or on an avatar?
   - Yes, and it helped me decide
   - Yes, but it did not help
   - No

6. How do you feel about adding a full-length photo of yourself to a store's website to see its clothes on you? What would make you trust it? *(open)*

7. Have you used ChatGPT, Gemini or another AI assistant to shop for clothes? What for? Tick all that apply.
   - Finding clothes or ideas
   - Comparing products or prices
   - Choosing my size
   - Styling or putting an outfit together
   - Questions about fabric, care or quality
   - Questions about delivery or returns
   - I have not used AI to shop for clothes

   Tell me about the last time. What did you ask, and what happened? *(open)*

Optional: may I contact you about a 15-minute call with a demo? Email: ____

## Results, Dec 16 (8 answers)

Seven women and one man. Three buy clothes online every week or a few times a month, two about once a month, and three a few times a year or less. Eight people show a direction, not proof.

| Hypothesis | Result |
|---|---|
| Fit is the main reason shoppers send clothes back | Supported, and the look matters as much. Fit was part of 4 of the 7 returns described, and fabric or "didn't look like the picture" part of 4; one shopper ordered extra items on purpose and sent them back |
| One tap on the usual size is enough for a first answer | Mostly supported. 5 of 8 use their usual size in the brand, and 7 of 8 check the size guide. One shopper's only issue is length: she orders petite |
| Seeing clothes on themselves helps shoppers decide | Weak. 4 of 8 have tried a try-on; 1 found it helped. One asked for "different angles, maybe 3d!" |
| Shoppers add a photo when they trust where it goes | Mostly rejected. One would, one only for a brand she knows, five would not, and one wants more than a photo |
| Shoppers use AI to find clothes, and decide size on the store's site | Supported. 5 of 8 have used AI for clothes, mostly to find, compare or ask about fabric and quality; 1 used it to choose a size. "I didn't buy it cause I needed to try the product before buy online." |

What it changed in the build (Dec 16): the agent gives the size first. The floating button says "Find my size" and opens the size answer. "See it on me" comes right after the size, in the fit line and in the size card, with the privacy promise beside it. A new shopper now needs 5 taps to the bag (6 before), and a returning shopper 2 (3 before).
