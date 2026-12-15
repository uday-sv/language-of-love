# `src/scene/` — 3D Rose Engine (Three.js + GLSL)

This folder is the heart of the project. It generates the 3D flower shape, paints all 117 languages onto texture atlases, runs the custom GPU shaders, choreographs the 25-second camera timeline, and handles touch/mouse orbit controls.

## Files

| File | What It Does |
| :--- | :--- |
| `RoseExperience.ts` | Main Three.js controller. Sets up the renderer, camera, half-res `UnrealBloomPass` glow, starfield, main 22,186-sprite `InstancedMesh`, floating bud words, close-up serif rows, smooth damped camera motion, post-25s `OrbitControls`, touch petal-breeze physics, resize handling, and `replay()`. |
| `flowerGeometry.ts` | Procedural 3D math that calculates exact positions and orientations for all **22,186 sprites** (`16,380` petals across 5 golden-angle layers + `260` green heart + `2,662` curved stem + `1,775` across 3 veined leaves + `1,109` across 5 sepals), plus 40 floating bud words and 16 close-up serif rows. |
| `textAtlas.ts` | Waits for multi-script Google Fonts (`document.fonts.ready`), then draws all language phrases once onto crisp transparent Canvas texture atlases (`4096×4096` on GPU, `2048×2048` on software WebGL) and returns tight UV rectangles so no text is stretched or clipped. |
| `shaders.ts` | Custom GLSL vertex & fragment shaders for: (1) the single 22,186-sprite rose mesh (streaming motion-blur streaks → closed bud → outer-first petal bloom → gentle sway & touch breeze), (2) twinkling stars, (3) floating bud words, and (4) close-up muted-mint editorial rows. |
| `timeline.ts` | Pure, stateless 25-second master clock (`evaluateTimeline`). Computes counters, timer text (`00:00`–`00:25`), phase states (`bud`, `stem`, `bloom`, `quote`), bloom/stem progress, and camera position/target/roll for every timestamp `t`. |
| `SceneManager.ts` | Manages switching cleanly between `RoseExperience` and `LilyBouquetExperience` with a smooth 1.6s disperse + radial-veil transition and disposes the inactive scene completely. |
| `LilyBouquetExperience.ts` | Pure-GPU 3D sculpted Lily Bouquet controller (8 parametric six-petal Oriental lilies, 11 curved stems, 20 lanceolate leaves, glowing stamens, floating code-pollen, and smooth damped drag-tilt). |
| `lilyGeometry.ts` | Pure parametric 3D geometry & bouquet composition for the Lily Bouquet (curved stems, sculpted petals, lanceolate leaves, and bounding bounds). |
| `lilyShaders.ts` | Custom GLSL shaders for silky Fresnel-lit 3D lily petals (morphing from closed teardrop buds to recurved blooms with subtle etched code-glyph veins), curved stems, leaves, stamens, and floating code-pollen. |
| `lilyGlyphAtlas.ts` | Generates the 4×4 monospace glyph CanvasTexture used for floating code-pollen and subtle petal glyph shimmer. |
| `lilyTimeline.ts` | Pure, stateless 8-second master timeline for the Lily Bouquet (`stems`, `leaves`, `buds`, `bloom`, staggered bloom openings, and closing caption). |
| `*.test.ts` | Unit tests covering rose geometry/timeline and lily geometry/timeline pure logic. |

## Key Technical Rules (Good to Know Before Editing)

1. **WebGL 16-Attribute Limit:** `THREE.InstancedMesh` uses 4 attribute slots for `instanceMatrix` and 2 for `PlaneGeometry` (`position`, `uv`; `normal` is removed). Rotations are packed into quaternions (`aBudQuat`, `aBloomQuat`) to keep total vertex attributes at **14 ≤ 16** across all mobile and desktop GPUs. Do not add extra uncompressed attributes carelessly.
2. **Preventing White Bloom Wash-Out:** The rose shader intentionally uses `THREE.NormalBlending` (not `AdditiveBlending`) with calibrated deep crimson → hot pink → blush rim colors and restrained `UnrealBloomPass` (`strength = 0.16`, `threshold = 0.68`) so 22,186 overlapping words stay velvety pink instead of blowing out to pure white.
3. **Single Draw Call:** All 22,186 rose words render inside **one** `THREE.InstancedMesh` for smooth mobile frame rates.
4. **Testing Pure Logic:** Both `flowerGeometry.ts` and `timeline.ts` have zero DOM dependencies and can be tested directly in Node:
   ```bash
   npx tsx --test src/scene/flowerGeometry.test.ts src/scene/timeline.test.ts
   ```

## Quick Edit Guide

- **Change colors or glow intensity:** Edit the petal/mint RGB colors in `shaders.ts` or `UnrealBloomPass` settings in `RoseExperience.ts`.
- **Change camera angles or timing:** Edit `evaluateTimeline()` in `timeline.ts`.
- **Change petal shape, stem curve, or leaf layout:** Edit `flowerGeometry.ts`.
- **Change orbit zoom limits or touch sensitivity:** Edit `OrbitControls` and pointer handlers in `RoseExperience.ts`.
