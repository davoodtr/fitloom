# Session log

This folder holds the log of the Claude Code session that built Fitloom, one file per day. Times are London time.

| Day | Prompts | Tool calls |
|---|---:|---:|
| [Thu, 10 Dec 2026](2026-12-10.md) | 3 | 42 |
| [Fri, 11 Dec 2026](2026-12-11.md) | 1 | 15 |
| [Sat, 12 Dec 2026](2026-12-12.md) | 1 | 7 |
| [Mon, 14 Dec 2026](2026-12-14.md) | 1 | 1 |
| [Tue, 15 Dec 2026](2026-12-15.md) | 58 | 896 |
| [Wed, 16 Dec 2026](2026-12-16.md) | 37 | 749 |
| [Thu, 17 Dec 2026](2026-12-17.md) | 4 | 62 |
| **Total** | **105** | **1772** |

## How the log was cleaned

- `tools/export-session-log.mjs` made these files from the raw session file.
- The log keeps my prompts, Claude's replies, the plans Claude proposed, and Claude's questions with my answers.
- Each reply lists its tool calls, one line each. Tool outputs, images and Claude's internal reasoning are left out.
- Keys, tokens, email addresses, phone numbers and card endings are removed.
- A prompt that gives a login shows as "(login details removed)".
- Lines about my other work show as "[line removed: not part of this project]".

The prompts that shaped the product are in [docs/PROMPTS.md](../PROMPTS.md).
