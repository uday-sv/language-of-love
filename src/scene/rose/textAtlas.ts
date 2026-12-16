import * as THREE from 'three';
import {
  LANGUAGES,
  CLOSEUP_PHRASES,
  getAtlasVariantText,
} from '../../data/languageData';

export interface AtlasCellMetric {
  u0: number;
  v0: number;
  uW: number;
  vH: number;
  aspect: number; // width / height
}

export interface TextAtlasResult {
  texture: THREE.CanvasTexture;
  cells: AtlasCellMetric[];
}

const SCRIPT_FONT_STACK = [
  '"Space Grotesk"',
  '"Noto Sans"',
  '"Noto Sans Devanagari"',
  '"Noto Sans Bengali"',
  '"Noto Sans Arabic"',
  '"Noto Sans Hebrew"',
  '"Noto Sans Thai"',
  '"Noto Sans Khmer"',
  '"Noto Sans Sinhala"',
  '"Noto Sans Georgian"',
  '"Noto Sans Armenian"',
  '"Noto Sans Ethiopic"',
  '"Noto Sans Tamil"',
  '"Noto Sans Telugu"',
  '"Noto Sans Gujarati"',
  '"Noto Sans Gurmukhi"',
  '"Noto Sans Kannada"',
  '"Noto Sans Malayalam"',
  '"Noto Sans Myanmar"',
  '"Noto Sans Lao"',
  '"Noto Sans SC"',
  '"Noto Sans JP"',
  '"Noto Sans KR"',
  'sans-serif',
].join(', ');

const SERIF_FONT_STACK = [
  '"Cormorant Garamond"',
  '"Noto Sans"',
  '"Noto Sans Devanagari"',
  '"Noto Sans Bengali"',
  '"Noto Sans Arabic"',
  '"Noto Sans Hebrew"',
  '"Noto Sans SC"',
  '"Noto Sans JP"',
  '"Noto Sans KR"',
  'Georgia',
  'serif',
].join(', ');

/**
 * Triggers browser font downloads for all world scripts and awaits document.fonts.ready
 * (bounded by a short safety timeout so offline sandboxes never hang).
 */
export async function waitForScriptFonts(): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;

  const probes = [
    '500 32px "Space Grotesk"',
    '400 32px "JetBrains Mono"',
    'italic 400 48px "Cormorant Garamond"',
    '400 32px "Noto Sans"',
    '400 32px "Noto Sans Devanagari"',
    '400 32px "Noto Sans Bengali"',
    '400 32px "Noto Sans Arabic"',
    '400 32px "Noto Sans Hebrew"',
    '400 32px "Noto Sans Thai"',
    '400 32px "Noto Sans Khmer"',
    '400 32px "Noto Sans Sinhala"',
    '400 32px "Noto Sans Georgian"',
    '400 32px "Noto Sans Armenian"',
    '400 32px "Noto Sans Ethiopic"',
    '400 32px "Noto Sans SC"',
    '400 32px "Noto Sans JP"',
    '400 32px "Noto Sans KR"',
  ];

  const loadPromise = Promise.allSettled([
    document.fonts.ready,
    ...probes.map((spec) => document.fonts.load(spec)),
  ]);

  const timeoutPromise = new Promise<void>((resolve) => {
    window.setTimeout(resolve, 2600);
  });

  await Promise.race([loadPromise, timeoutPromise]);
}

/**
 * Builds the primary 4096×4096 (or 2048×2048 on software WebGL) canvas texture atlas
 * holding all 117 languages × 2 light variants = 234 cells in an 8×30 grid.
 */
export function buildMainPhraseAtlas(
  maxAnisotropy: number,
  isSoftwareGl: boolean,
): TextAtlasResult {
  const atlasSize = isSoftwareGl ? 2048 : 4096;
  const cols = 8;
  const rows = 30; // 240 cells for 117 * 2 = 234 variants
  const cellW = atlasSize / cols;
  const cellH = atlasSize / rows;
  const scaleFactor = atlasSize / 4096;

  const canvas = document.createElement('canvas');
  canvas.width = atlasSize;
  canvas.height = atlasSize;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, atlasSize, atlasSize);

  const cells: AtlasCellMetric[] = [];
  const totalSlots = LANGUAGES.length * 2;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let slot = 0; slot < totalSlots; slot++) {
    const langIndex = Math.floor(slot / 2);
    const variantIndex = slot % 2;
    const text = getAtlasVariantText(langIndex, variantIndex);

    const col = slot % cols;
    const row = Math.floor(slot / cols);
    const x0 = col * cellW;
    const y0 = row * cellH;
    const cx = x0 + cellW * 0.5;
    const cy = y0 + cellH * 0.52;

    // Fit font size dynamically so every script stays sharp and unclipped inside its cell
    let fontSize = Math.round(62 * scaleFactor);
    const maxAllowedW = cellW * 0.86;
    ctx.font = `500 ${fontSize}px ${SCRIPT_FONT_STACK}`;
    let measured = ctx.measureText(text).width;

    if (measured > maxAllowedW) {
      fontSize = Math.max(
        Math.round(24 * scaleFactor),
        Math.floor(fontSize * (maxAllowedW / measured)),
      );
      ctx.font = `500 ${fontSize}px ${SCRIPT_FONT_STACK}`;
      measured = ctx.measureText(text).width;
    }

    ctx.save();
    // Clip cleanly to cell bounds so tall diacritics never bleed into neighbors
    ctx.beginPath();
    ctx.rect(x0 + 2, y0 + 2, cellW - 4, cellH - 4);
    ctx.clip();

    // Subtle soft glow halo baked directly into alpha for velvety luminous edges
    ctx.shadowColor = 'rgba(255, 255, 255, 0.45)';
    ctx.shadowBlur = Math.max(2, Math.round(5 * scaleFactor));
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, cx, cy);
    ctx.restore();

    // Tight horizontal crop around the actual phrase so quads keep true natural aspect
    const padX = Math.round(18 * scaleFactor);
    const drawnW = Math.min(cellW - 4, Math.max(cellH * 1.15, measured + padX * 2));
    const drawnH = cellH - 4;
    const cropX = cx - drawnW * 0.5;
    const cropY = y0 + 2;

    // Three.js CanvasTexture defaults to flipY = true: bottom of canvas = v 0, top = v 1
    const u0 = cropX / atlasSize;
    const uW = drawnW / atlasSize;
    const vH = drawnH / atlasSize;
    const v0 = 1 - (cropY + drawnH) / atlasSize;

    cells.push({
      u0,
      v0,
      uW,
      vH,
      aspect: drawnW / drawnH,
    });
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  texture.needsUpdate = true;

  return { texture, cells };
}

/**
 * Builds a dedicated high-resolution Cormorant Garamond italic serif atlas
 * for the oversized muted-mint close-up words drifting inside the bloom during 10–16 s.
 */
export function buildCloseupSerifAtlas(
  maxAnisotropy: number,
  _isSoftwareGl: boolean,
): TextAtlasResult {
  const atlasSize = 2048;
  const cols = 2;
  const rows = 12; // 24 crisp wide slots
  const cellW = atlasSize / cols;
  const cellH = atlasSize / rows;
  const scaleFactor = atlasSize / 2048;

  const canvas = document.createElement('canvas');
  canvas.width = atlasSize;
  canvas.height = atlasSize;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, atlasSize, atlasSize);

  const cells: AtlasCellMetric[] = [];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < CLOSEUP_PHRASES.length; i++) {
    const text = CLOSEUP_PHRASES[i].text;
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x0 = col * cellW;
    const y0 = row * cellH;
    const cx = x0 + cellW * 0.5;
    const cy = y0 + cellH * 0.53;

    let fontSize = Math.round(104 * scaleFactor);
    const maxW = cellW * 0.88;
    ctx.font = `italic 400 ${fontSize}px ${SERIF_FONT_STACK}`;
    let measured = ctx.measureText(text).width;

    if (measured > maxW) {
      fontSize = Math.max(
        Math.round(38 * scaleFactor),
        Math.floor(fontSize * (maxW / measured)),
      );
      ctx.font = `italic 400 ${fontSize}px ${SERIF_FONT_STACK}`;
      measured = ctx.measureText(text).width;
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(x0 + 2, y0 + 2, cellW - 4, cellH - 4);
    ctx.clip();

    ctx.shadowColor = 'rgba(180, 255, 220, 0.22)';
    ctx.shadowBlur = 2;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, cx, cy);
    ctx.restore();

    const padX = Math.round(28 * scaleFactor);
    const drawnW = Math.min(cellW - 4, Math.max(cellH * 1.4, measured + padX * 2));
    const drawnH = cellH - 4;
    const cropX = cx - drawnW * 0.5;
    const cropY = y0 + 2;

    const u0 = cropX / atlasSize;
    const uW = drawnW / atlasSize;
    const vH = drawnH / atlasSize;
    const v0 = 1 - (cropY + drawnH) / atlasSize;

    cells.push({
      u0,
      v0,
      uW,
      vH,
      aspect: drawnW / drawnH,
    });
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  texture.needsUpdate = true;

  return { texture, cells };
}
