# `src/` — Application Source Code

This folder contains all the code that powers **Language of Love**.

It is split into 3 clean subfolders so the **words**, the **3D engine**, and the **UI overlays** stay completely separate.

## Files in This Folder

| File | What It Does |
| :--- | :--- |
| `main.tsx` | App entry point. Mounts React into `#root` inside `index.html`. |
| `App.tsx` | Main layout shell. Renders the top window bar, mounts the Three.js canvas (`RoseExperience`), wires up `HudOverlay` and `TerminalPanel`, and supports `?t=<seconds>&pause=1` URL params for jumping to any timestamp. |
| `index.css` | Global styles, Tailwind CSS v4 import, dark `#04030a` full-screen background, and font classes (`.font-hud`, `.font-mono-timer`, `.font-serif-editorial`). |

## Subfolders

| Folder | Purpose | Guide |
| :--- | :--- | :--- |
| `data/` | Holds the 117 languages and expands them into 22,186 phrases. | [Read `data/README.md`](./data/README.md) |
| `scene/` | The entire Three.js 3D rose engine (geometry, texture atlas, GLSL shaders, 25s timeline, camera & touch controls). | [Read `scene/README.md`](./scene/README.md) |
| `components/` | React UI elements overlaid on top of and below the 3D scene (HUD counters, quote, progress bar, live code terminal). | [Read `components/README.md`](./components/README.md) |

## How Everything Connects

```text
data/languageData.ts (117 languages -> 22,186 phrases)
        │
        ▼
scene/textAtlas.ts + scene/flowerGeometry.ts + scene/shaders.ts + scene/timeline.ts
        │
        ▼
scene/RoseExperience.ts (runs the 3D canvas & 25-second loop)
        │  calls onFrame(snapshot) every frame
        ▼
App.tsx ──► components/HudOverlay.tsx    (updates counters, timer & quote via DOM refs)
        └──► components/TerminalPanel.tsx (live-types the 117 languages at ~8Hz)
```

> **Performance Note:** `App.tsx` updates the HUD numbers, progress bar, and quote directly via DOM refs instead of React `useState` on every frame so the 3D rose stays at a smooth 60fps.
