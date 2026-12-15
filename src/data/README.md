# `src/data/` — Language & Phrase Data

This folder stores all the text that builds the 3D rose and its unit tests.

## Files

| File | What It Does |
| :--- | :--- |
| `languageData.ts` | Defines the **117 languages** (`LANGUAGES`), expands them into **22,186 sentence sprites** (`expandSentences()`), and lists the oversized phrases shown during the 10–16s close-up (`CLOSEUP_PHRASES`). |
| `languageData.test.ts` | Automated tests verifying there are exactly 117 unique languages, no empty strings, and `expandSentences()` produces exactly 22,186 entries. |

## How the 22,186 Count Works

- `117 languages × 189 copies = 22,113`
- Plus `1 extra copy` for the first `73 languages` (`+73`)
- **Total = `22,186` exact sentences**
- Copies get small light variations (such as `!`, `~`, `♥`, or subtle spacing) so the rose texture looks natural and alive.

## Quick Edit Guide

- **Want to change the words on the rose?** Edit `LANGUAGES` and `CLOSEUP_PHRASES` in `languageData.ts`.
- **Keep the counts intact:** Keep `LANGUAGES.length === 117` (or update `TOTAL_SENTENCES` and the tests in `languageData.test.ts` if you change the total).
- **Run tests after editing:**
  ```bash
  npx tsx --test src/data/languageData.test.ts
  ```
