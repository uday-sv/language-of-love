# `src/scene/lily/` — Lily Bouquet

Everything for the **8-second Lily Bouquet** theme featuring 8 sculpted Oriental lilies, curved stems, leaves, and glowing code glyphs.

## Files

| File | What It Does |
| :--- | :--- |
| `LilyBouquetExperience.ts` | Main 3D controller: renders the bouquet, glowing stamens, floating code pollen, and gentle drag-to-tilt motion. |
| `lilyGeometry.ts` | Shapes the 8 unique lily blooms, 11 curved stems, and 20 leaves. |
| `lilyGlyphAtlas.ts` | Paints a crisp 4×4 sheet of tiny code symbols used on petals and floating pollen. |
| `lilyShaders.ts` | GPU shaders that morph closed teardrop buds into open recurved petals with soft edge glow. |
| `lilyTimeline.ts` | Controls the 8-second bloom order (`stems` → `leaves` → `buds` → `bloom`) and closing quote. |
| `*.test.ts` | Unit tests checking bouquet bounds, petal shapes, and bloom timing. |
