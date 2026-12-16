# `src/data/` — 117 Languages & Phrase Data

This folder holds all the "I love you" phrases used to build the 3D rose and appear in the live terminal.

## Files

| File | What It Does |
| :--- | :--- |
| `languageData.ts` | Lists all **117 languages** (`LANGUAGES`), expands them into **22,186 sentence sprites** (`expandSentences()`), and provides the oversized phrases (`CLOSEUP_PHRASES`) seen during the rose close-up. |
| `languageData.test.ts` | Quick check confirming there are 117 unique languages, zero blanks, and 22,186 exact output phrases. |
