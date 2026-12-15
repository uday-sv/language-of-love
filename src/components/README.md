# `src/components/` — UI Overlays & Code Terminal

This folder contains the React UI components rendered around and on top of the 3D canvas. None of these files touch Three.js directly.

## Files

| File | What It Does |
| :--- | :--- |
| `HudOverlay.tsx` | Floating transparent overlay inside the 3D stage: top-left **sentences** (`0 / 22,186`) & **languages** (`0 / 117`) counters, top-right **Replay** button (appears at 25s), closing 2-line italic **quote** (fades in around 22s), quiet post-25s `"drag or pinch to orbit"` hint, and bottom **2px pink progress bar + phase legend + timer**. |
| `TerminalPanel.tsx` | Collapsible VS Code / terminal-style bar docked at the bottom. Has 3 interactive tabs (`languageData.json`, `petalCoordinates.js`, `wordShaders.js`), auto-types through all 117 languages in sync with the 25-second timeline, and lets the user collapse or expand the panel. |

## Important Design Notes

- **Zero 60fps React Re-renders:** `HudOverlay.tsx` receives `refs` (`HudDomRefs`) from `App.tsx` so fast-changing values (counters, timer, progress bar, quote opacity) update directly in the DOM without re-rendering React every frame.
- **No `backdrop-filter` over WebGL:** Overlays use translucent dark backgrounds instead of CSS blur so mobile GPUs stay fast and smooth.
- **Responsive Resize:** Collapsing or expanding `TerminalPanel.tsx` automatically triggers the `ResizeObserver` inside `src/scene/RoseExperience.ts` so the 3D canvas refills the screen cleanly.

## Quick Edit Guide

- **Change the closing quote:** Edit the two `<span>` lines inside `HudOverlay.tsx` (`data-testid="closing-quote"`).
- **Change the terminal tabs or preview code:** Edit `PETAL_CODE_LINES`, `SHADER_CODE_LINES`, or the tab list in `TerminalPanel.tsx`.
