# `src/scene/` — 3D Worlds & Scene Manager

This folder runs the Three.js stage and keeps all five 3D themes neatly separated into their own subfolders.

## Top-Level Files

| File | What It Does |
| :--- | :--- |
| `themeRegistry.ts` | Lists the 5 themes (`rose`, `lily`, `sakura`, `galaxy`, `fireflies`), their titles, accents, and starting phases. |
| `SceneManager.ts` | Switches cleanly between any two themes with a smooth 1.6-second disperse and soft fade transition, cleaning up the old scene completely. |

## Subfolders

| Folder | Theme / Role | Guide |
| :--- | :--- | :--- |
| `shared/` | Common math, starry sky, stem curves, and WebGL helpers reused by every theme. | [shared/README.md](./shared/README.md) |
| `rose/` | **Language of Love** — 22,186 glowing words forming a 3D rose over 25 seconds. | [rose/README.md](./rose/README.md) |
| `lily/` | **Lily Bouquet** — 8 silk Oriental lilies, curved stems, leaves, and code glyphs. | [lily/README.md](./lily/README.md) |
| `sakura/` | **Sakura Moon** — Cherry blossom bonsai branches framing a glowing full moon. | [sakura/README.md](./sakura/README.md) |
| `galaxy/` | **Spiral Cosmos** — 18,000 spinning stars and glowing nebula clouds in 5 spiral arms. | [galaxy/README.md](./galaxy/README.md) |
| `fireflies/` | **Firefly Lotus** — A glowing pond lotus surrounded by 420 drifting fireflies. | [fireflies/README.md](./fireflies/README.md) |
