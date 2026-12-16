# `src/components/` — Screen Overlays & Code Terminal

This folder contains the UI pieces that sit on top of and below the 3D canvas.

## Files

| File | What It Does |
| :--- | :--- |
| `HudOverlay.tsx` | Draws the top-left counters, top-right **Replay** button, closing quote, quiet drag hint, and bottom progress bar with phase dots and timer. |
| `SceneSwitchButton.tsx` | The compact pill button in the top-right corner that opens a 5-theme menu (`Language of Love`, `Lily Bouquet`, `Sakura Moon`, `Spiral Cosmos`, `Firefly Lotus`). |
| `TerminalPanel.tsx` | The collapsible code bar at the bottom. It types through lines in sync with whichever 3D theme is playing and smoothly decodes into the new theme's tabs when you switch. |
| `terminalTransition.ts` | Small helper that creates the smooth character-by-character decode effect when switching themes in the terminal. |
| `terminalTransition.test.ts` | Quick tests making sure the terminal decode effect stays smooth and lands cleanly on the real code text. |
