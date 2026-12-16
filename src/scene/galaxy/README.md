# `src/scene/galaxy/` — Spiral Cosmos

Everything for the **12-second Spiral Cosmos** theme: 18,000 spinning stars and soft nebula clouds forming a 5-arm galaxy.

## Files

| File | What It Does |
| :--- | :--- |
| `SpiralCosmosExperience.ts` | Main 3D controller: sets up the spinning starfield, glowing galactic core, camera sweep, and free 3D orbit. |
| `galaxyGeometry.ts` | Calculates positions and warm-gold to magenta to sapphire colors for all 18,000 stars and 1,600 nebula clouds. |
| `galaxyShaders.ts` | GPU shaders that ignite the core, swirl the 5 spiral arms outward, and make each star softly twinkle. |
| `galaxyTimeline.ts` | Controls the 12-second sequence (`core` → `arms` → `nebula` → `orbit`) and sweeping camera flight. |
| `galaxyTimeline.test.ts` | Unit tests checking star/arm counts, phase order, and camera coordinates. |
