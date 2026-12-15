import * as THREE from 'three';

/**
 * Density ramp combining classic monospace ASCII characters (. : - = + * # % @)
 * with the letters of "lily" (l, i, y) ordered from sparsest to densest ink coverage.
 * 16 slots arranged in a 4x4 grid on a crisp 512x512 CanvasTexture.
 */
export const LILY_GLYPH_RAMP = [
  '.', // 0: faintest edge glow
  ':', // 1: dim whisper
  '-', // 2: delicate stem/shadow
  'i', // 3: "lily" light letter
  '=', // 4: mid-low density
  'l', // 5: "lily" mid letter
  '+', // 6: mid density
  'y', // 7: "lily" mid-bright letter
  '*', // 8: bright highlight
  'l', // 9: "lily" bold repeat for richer texture
  '#', // 10: lush petal body
  'i', // 11: "lily" bold repeat
  '%', // 12: dense luminous petal
  'y', // 13: "lily" bold accent
  '@', // 14: brightest highlight / stamen core
  '@', // 15: peak luminance
] as const;

export const GLYPH_ATLAS_COLS = 4;
export const GLYPH_ATLAS_ROWS = 4;
export const GLYPH_ATLAS_COUNT = GLYPH_ATLAS_COLS * GLYPH_ATLAS_ROWS; // 16

let cachedGlyphCanvas: HTMLCanvasElement | null = null;

/**
 * Generates (and caches) the 2D canvas containing the 4x4 monospace glyph mosaic atlas.
 * Cached as an HTMLCanvasElement so each LilyBouquetExperience creates its own disposable
 * THREE.CanvasTexture while switching scenes has zero canvas-redraw hitch.
 */
export function ensureLilyGlyphAtlasCanvas(): HTMLCanvasElement {
  if (cachedGlyphCanvas) return cachedGlyphCanvas;

  const size = 512;
  const cellSize = size / GLYPH_ATLAS_COLS; // 128px per glyph cell
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    cachedGlyphCanvas = canvas;
    return canvas;
  }

  ctx.clearRect(0, 0, size, size);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let idx = 0; idx < GLYPH_ATLAS_COUNT; idx++) {
    const ch = LILY_GLYPH_RAMP[idx];
    const col = idx % GLYPH_ATLAS_COLS;
    const row = Math.floor(idx / GLYPH_ATLAS_COLS);
    const cx = col * cellSize + cellSize * 0.5;
    const cy = row * cellSize + cellSize * 0.53;

    // Bold high-coverage glyphs so even 2-4px cells read crisply without fading away
    const isSmallPunct = ch === '.' || ch === ':' || ch === '-';
    const fontSize = isSmallPunct ? 104 : 102;
    ctx.font = `800 ${fontSize}px "JetBrains Mono", ui-monospace, monospace`;

    // Crisp filled body + subtle stroke weight so thin characters stay luminous
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineWidth = idx >= 8 ? 5.5 : 3.5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.shadowColor = 'rgba(255, 255, 255, 0.55)';
    ctx.shadowBlur = 4;
    ctx.strokeText(ch, cx, cy);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(ch, cx, cy);
    ctx.restore();
  }

  cachedGlyphCanvas = canvas;
  return canvas;
}

/**
 * Creates a fresh THREE.CanvasTexture backed by the cached glyph canvas.
 * Callers own and dispose this texture when hiding/unmounting the scene.
 */
export function createLilyGlyphAtlasTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const sourceCanvas = ensureLilyGlyphAtlasCanvas();
  const texture = new THREE.CanvasTexture(sourceCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.flipY = true;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Maps pixel luminance (0..1) and a deterministic per-cell hash (0..1)
 * to a glyph slot index in [0..15], interleaving ASCII density chars with "lily" letters.
 */
export function pickGlyphIndex(luminance: number, cellHash: number): number {
  const l = luminance < 0 ? 0 : luminance > 1 ? 1 : luminance;
  // Slightly jitter band selection by +/- 0.8 slots so neighboring same-color cells
  // naturally weave ". : - = + * # % @" with the letters "l", "i", "l", "y"
  const raw = l * (GLYPH_ATLAS_COUNT - 1.5) + (cellHash - 0.5) * 1.4;
  const idx = Math.round(raw);
  return idx < 0 ? 0 : idx >= GLYPH_ATLAS_COUNT ? GLYPH_ATLAS_COUNT - 1 : idx;
}
