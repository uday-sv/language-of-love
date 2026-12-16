# `src/scene/rose/` — Language of Love (3D Word Rose)

Everything that builds and animates the signature **25-second 3D rose** made out of 22,186 "I love you" phrases.

## Files

| File | What It Does |
| :--- | :--- |
| `RoseExperience.ts` | Main 3D controller: sets up the rose canvas, soft bloom glow, camera orbit, touch petal breeze, and replay. |
| `flowerGeometry.ts` | Places every word into its exact 3D spot across the rosebud, 33 golden-angle petals, stem, leaves, and sepals. |
| `textAtlas.ts` | Draws all 117 language scripts onto crisp transparent texture sheets so every script renders cleanly. |
| `shaders.ts` | GPU shaders that streak words in from the sides, unfurl the petals outward, and add a gentle breeze sway. |
| `timeline.ts` | Controls the 25-second story (`bud` → `stem` → `bloom` → `quote`) and camera flight path. |
| `*.test.ts` | Unit tests checking sprite counts, finite 3D coordinates, and timeline math. |
