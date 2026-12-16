# `src/scene/sakura/` — Sakura Moon

Everything for the **10-second Sakura Moon** theme: a bonsai cherry blossom bough silhouetted against a glowing full moon with drifting petals.

## Files

| File | What It Does |
| :--- | :--- |
| `SakuraMoonExperience.ts` | Main 3D controller: builds the moon, branches, blossoms, falling petals, and drag-to-breeze interaction. |
| `sakuraGeometry.ts` | Shapes the 8 curved bonsai branches, 120 notched 5-petal blossoms, and 900 wind-drifting petals. |
| `sakuraShaders.ts` | GPU shaders for the textured moon glow, growing bark, opening blossoms, and swirling wind petals. |
| `sakuraTimeline.ts` | Controls the 10-second sequence (`bough` → `moon` → `blossom` → `drift`) and closing quote. |
| `sakuraTimeline.test.ts` | Unit tests checking petal counts, phase steps, and timeline bounds. |
