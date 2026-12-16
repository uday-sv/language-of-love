const DECODE_GLYPHS = '·:;+-*=<>/{}[]~';

/**
 * Deterministic left-to-right monospace glyph-decode helper for smooth terminal theme transitions.
 * Preserves whitespace, indentation, and exact string length so code lines never jitter or reflow.
 *
 * @param text     Target code line string
 * @param progress Normalized reveal progress in [0, 1] (0 = scrambled, 1 = fully resolved)
 * @param lineSeed Deterministic integer seed per line (e.g. line index)
 */
export function scrambleCodeLine(text: string, progress: number, lineSeed: number): string {
  const p = Math.max(0, Math.min(1, progress));
  if (p >= 0.999 || text.length === 0) return text;

  const chars = Array.from(text);
  const len = chars.length;
  // Leading edge sweeps smoothly across the line; trailing 4 characters shimmer before locking in
  const sweepPos = p * (len + 5);
  const frameBucket = Math.floor(p * 14);
  const out = new Array<string>(len);

  for (let i = 0; i < len; i++) {
    const ch = chars[i];
    // Preserve whitespace so indentation and line rhythm stay rock-solid
    if (ch === ' ' || ch === '\t' || ch === '\u00A0') {
      out[i] = ch;
      continue;
    }

    if (i < sweepPos - 4) {
      out[i] = ch;
    } else if (i < sweepPos) {
      const idx = Math.abs((i * 17 + lineSeed * 31 + frameBucket * 13) % DECODE_GLYPHS.length);
      out[i] = DECODE_GLYPHS[idx];
    } else {
      const idx = Math.abs((i * 7 + lineSeed * 19 + frameBucket * 5) % DECODE_GLYPHS.length);
      out[i] = p < 0.08 ? '·' : DECODE_GLYPHS[idx];
    }
  }

  return out.join('');
}

/**
 * Computes staggered per-line reveal progress in [0, 1] so terminal lines cascade smoothly top-to-bottom.
 */
export function computeLineDecodeProgress(
  masterProgress: number,
  lineIndex: number,
  totalLines: number,
): number {
  const p = Math.max(0, Math.min(1, masterProgress));
  if (p >= 1) return 1;
  const maxStagger = Math.min(0.42, Math.max(0, totalLines - 1) * 0.055);
  const start = totalLines <= 1 ? 0 : (lineIndex / Math.max(1, totalLines - 1)) * maxStagger;
  const span = Math.max(0.25, 1 - maxStagger);
  return Math.max(0, Math.min(1, (p - start) / span));
}
