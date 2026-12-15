import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LILY_BLOOM_SPECS,
  LILY_FOLIAGE_STEMS,
  LILY_LEAF_SPECS,
  computeLilyBouquetBounds,
  createAllLilyStemCurves,
  createLilyLeafGeometry,
  createLilyPetalGeometry,
  createTaperedStemGeometry,
} from './lilyGeometry';
import { LILY_TOTAL_BLOOMS } from './lilyTimeline';

test('Lily bouquet composition has 8 unique blooms, 11 stems, and balanced 3D bounds', () => {
  assert.equal(LILY_BLOOM_SPECS.length, LILY_TOTAL_BLOOMS);
  assert.equal(LILY_FOLIAGE_STEMS.length, 3);

  const curves = createAllLilyStemCurves();
  assert.equal(curves.length, LILY_BLOOM_SPECS.length + LILY_FOLIAGE_STEMS.length);

  for (const leaf of LILY_LEAF_SPECS) {
    assert.ok(leaf.stemIndex >= 0 && leaf.stemIndex < curves.length);
    assert.ok(leaf.tAlongStem > 0 && leaf.tAlongStem < 1);
  }

  const bounds = computeLilyBouquetBounds();
  assert.ok(bounds.width > 2.2 && bounds.width < 4.5, `Unexpected bouquet width: ${bounds.width}`);
  assert.ok(bounds.height > 3.2 && bounds.height < 5.5, `Unexpected bouquet height: ${bounds.height}`);
  assert.ok(bounds.maxZ > 0.4 && bounds.minZ < -0.2, 'Bouquet should have real 3D depth parallax');
});

test('Parametric 3D lily petal, stem, and leaf geometries produce valid finite vertices and normals', () => {
  const petal = createLilyPetalGeometry(12, 20);
  const pos = petal.attributes.position;
  const norm = petal.attributes.normal;
  assert.ok(pos.count > 200);
  assert.equal(pos.count, norm.count);

  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    assert.ok(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z));
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  assert.ok(Math.abs(minY) < 1e-4, 'Petal pivot should start at y=0');
  assert.ok(Math.abs(maxY - 1.0) < 1e-4, 'Petal tip should extend to y=1');
  petal.dispose();

  const leaf = createLilyLeafGeometry(8, 16);
  assert.ok(leaf.attributes.position.count > 100);
  leaf.dispose();

  const curves = createAllLilyStemCurves();
  const stem = createTaperedStemGeometry(curves[0], 20, 8);
  assert.ok(stem.attributes.position.count > 150);
  assert.ok(stem.index && stem.index.count > 600);
  stem.dispose();
});
