# `src/scene/shared/` — Shared 3D Building Blocks

Small helper utilities shared across all five 3D themes so none of the common math or WebGL code is repeated.

## Files

| File | What It Does |
| :--- | :--- |
| `math.ts` | Smooth easing curves (`smoothstep`, `smootherstep`, `easeInOutCubic`) and a repeatable random number generator (`createSeededRng`) so scenes always form the exact same shape. |
| `webgl.ts` | Creates the twinkling starry night backdrop (`addStarfieldToScene`), detects software WebGL mode, and keeps frames paced smoothly. |
| `stemGeometry.ts` | Builds smooth, gently tapered 3D stems and bonsai branches (`createTaperedStemGeometry`) used by both the Lily and Sakura themes. |
