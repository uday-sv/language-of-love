export type SceneId = 'rose' | 'lily' | 'sakura' | 'galaxy' | 'fireflies';

export const SCENE_ORDER: readonly SceneId[] = [
  'rose',
  'lily',
  'sakura',
  'galaxy',
  'fireflies',
] as const;

export interface ThemeDescriptor {
  id: SceneId;
  name: string;
  subtitle: string;
  headerTitle: string;
  headerMeta: string;
  canvasAriaLabel: string;
  initialPhase: string;
  accentHex: string;
  scanGradient: string;
}

export const THEME_REGISTRY: Record<SceneId, ThemeDescriptor> = {
  rose: {
    id: 'rose',
    name: 'Language of Love',
    subtitle: '22,186 words · 117 languages',
    headerTitle: 'Language_of_Love — React · Three.js',
    headerMeta: '117 langs',
    canvasAriaLabel: 'Language of Love interactive 3D rose',
    initialPhase: 'bud',
    accentHex: '#ff5fa8',
    scanGradient: 'linear-gradient(90deg, transparent, #ff5fa8, #ff9cc4, transparent)',
  },
  lily: {
    id: 'lily',
    name: 'Lily Bouquet',
    subtitle: '8 silk lilies · 4,800 glyphs',
    headerTitle: 'Lily_Bouquet — 3D Silk & Glyphs · Three.js',
    headerMeta: '4.8k glyphs',
    canvasAriaLabel: 'Lily Bouquet interactive 3D glyph mosaic',
    initialPhase: 'stems',
    accentHex: '#7ddc4a',
    scanGradient: 'linear-gradient(90deg, transparent, #7ddc4a, #ffd76a, transparent)',
  },
  sakura: {
    id: 'sakura',
    name: 'Sakura Moon',
    subtitle: '120 blossoms · 1,500 petals',
    headerTitle: 'Sakura_Moon — Cherry Bough & Drift · Three.js',
    headerMeta: '1.5k petals',
    canvasAriaLabel: 'Sakura Moon interactive 3D cherry blossom bough',
    initialPhase: 'bough',
    accentHex: '#ff8ec2',
    scanGradient: 'linear-gradient(90deg, transparent, #ff8ec2, #ffe3ef, transparent)',
  },
  galaxy: {
    id: 'galaxy',
    name: 'Spiral Cosmos',
    subtitle: '18,000 stars · 5 spiral arms',
    headerTitle: 'Spiral_Cosmos — Logarithmic Galaxy · Three.js',
    headerMeta: '18k stars',
    canvasAriaLabel: 'Spiral Cosmos interactive 3D particle galaxy',
    initialPhase: 'core',
    accentHex: '#72c8ff',
    scanGradient: 'linear-gradient(90deg, transparent, #ffd28a, #ff74b0, #72c8ff, transparent)',
  },
  fireflies: {
    id: 'fireflies',
    name: 'Firefly Lotus',
    subtitle: '24 lotus petals · 420 fireflies',
    headerTitle: 'Firefly_Lotus — Bioluminescent Pond · Three.js',
    headerMeta: '420 fireflies',
    canvasAriaLabel: 'Firefly Lotus interactive 3D glowing lotus and fireflies',
    initialPhase: 'ripples',
    accentHex: '#5effb8',
    scanGradient: 'linear-gradient(90deg, transparent, #5effb8, #ffd966, transparent)',
  },
};

export function isValidSceneId(raw: string | null): raw is SceneId {
  return (
    raw === 'rose' ||
    raw === 'lily' ||
    raw === 'sakura' ||
    raw === 'galaxy' ||
    raw === 'fireflies'
  );
}
