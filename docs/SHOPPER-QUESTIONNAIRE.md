# Shopper questionnaire

Eight questions for people who buy clothes online: four closed, four open. Use it as a short form, or ask the questions at the start of each interview, before the demo.

The form is live at https://www.fitloom.live/survey (also https://188-166-168-136.sslip.io/survey). Answers are stored on Fitloom's server, with no IP address and no cookie. They show on the dashboard page /app/survey, with a CSV download, for the store workspace only.

## Text for the shopper

I am building a tool that helps people pick the right size and see clothes on themselves before they buy. This takes about 3 minutes. Your answers are anonymous unless you leave your email at the end.

## Questions

1. How often do you buy clothes online?
   - Every week
   - A few times a month
   - About once a month
   - A few times a year or less

2. Think of the last item of clothing you sent back. What was it, and why did you send it back? If you never send clothes back, write "none". *(open)*

3. How do you choose your size when you buy clothes online? Tick all that apply.
   - The store's size guide
   - My usual size in that brand
   - Reviews that say it runs small or large
   - I order two sizes and send one back
   - I ask the store
   - Other: ____

4. Think of a time you ordered only one size and it fitted. What made you sure of that size? *(open)*

5. Have you ever tried clothes on online, on your own photo or on an avatar?
   - Yes, and it helped me decide
   - Yes, but it did not help
   - No

6. How do you feel about adding a full-length photo of yourself to a store's website to see its clothes on you? What would make you trust it? *(open)*

7. Have you used ChatGPT, Google or another AI assistant to help you shop for clothes? If yes, what did you ask, and what happened? *(yes / no, then open)*

8. After a delivery, how often do you tell the store how it went, for example in a review or a short survey?
   - Often
   - Sometimes
   - Never

Optional: may I contact you about a 30-minute call with a demo? Email: ____

## What each answer tells me

| Question | Decision in the build |
|---|---|
| 1 | Who the answers come from: frequent or occasional shoppers |
| 2 | Whether fit is the main reason for returns, in the shopper's own words |
| 3, 4 | Whether one size the shopper knows is enough, or Fitloom must ask more |
| 5, 6 | Whether shoppers add a photo, and what the privacy line must say |
| 7 | How far AI assistants already reach into clothes shopping |
| 8 | Whether "How did it fit?" will get answers, which the learning loop needs |
