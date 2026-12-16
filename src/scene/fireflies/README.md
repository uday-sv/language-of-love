# `src/scene/fireflies/` — Firefly Lotus

Everything for the **10-second Firefly Lotus** theme: a glowing sacred lotus resting on rippled night water surrounded by 420 warm fireflies.

## Files

| File | What It Does |
| :--- | :--- |
| `FireflyLotusExperience.ts` | Main 3D controller: builds the pond ripples, 3-tier lotus, golden stamens, floating fireflies, and 3D orbit controls. |
| `fireflyGeometry.ts` | Shapes the 24 cupped lotus petals across 3 tiers and places the 420 wandering fireflies. |
| `fireflyShaders.ts` | GPU shaders for the concentric water ripples, translucent petal glow, golden heart, and pulsing fireflies. |
| `fireflyTimeline.ts` | Controls the 10-second sequence (`ripples` → `lotus` → `glow` → `fireflies`) and closing quote. |
| `fireflyTimeline.test.ts` | Unit tests checking firefly/petal counts, phase steps, and timeline completion. |
