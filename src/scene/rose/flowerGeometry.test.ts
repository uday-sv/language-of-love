import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateRoseInstances,
  generateFloatingBudWords,
  generateCloseupSpiralWords,
  SPRITE_BUDGET,
} from './flowerGeometry';
import { TOTAL_SENTENCES } from '../../data/languageData';

test('generates exact 22,186 sprites with requested organ proportions', () => {
  const rose = generateRoseInstances();
  assert.equal(rose.count, TOTAL_SENTENCES);
  assert.equal(rose.startPos.length, TOTAL_SENTENCES * 3);
  assert.equal(rose.budPos.length, TOTAL_SENTENCES * 3);
  assert.equal(rose.bloomPos.length, TOTAL_SENTENCES * 3);
  assert.equal(rose.meta.length, TOTAL_SENTENCES * 4);
  assert.equal(rose.params.length, TOTAL_SENTENCES * 4);

  const petalTotal = rose.layerCounts.petal + rose.layerCounts.heart;
  assert.equal(rose.layerCounts.petal, SPRITE_BUDGET.petals);
  assert.equal(rose.layerCounts.heart, SPRITE_BUDGET.heart);
  assert.equal(rose.layerCounts.stem, SPRITE_BUDGET.stem);
  assert.equal(rose.layerCounts.leaf, SPRITE_BUDGET.leaves);
  assert.equal(rose.layerCounts.sepal, SPRITE_BUDGET.sepals);
  assert.equal(
    petalTotal + rose.layerCounts.stem + rose.layerCounts.leaf + rose.layerCounts.sepal,
    TOTAL_SENTENCES,
  );

  // Verify proportions (~75% petals, 12% stem, 8% leaves, 5% sepals)
  assert.ok(Math.abs(petalTotal / TOTAL_SENTENCES - 0.75) < 0.005);
  assert.ok(Math.abs(rose.layerCounts.stem / TOTAL_SENTENCES - 0.12) < 0.005);
  assert.ok(Math.abs(rose.layerCounts.leaf / TOTAL_SENTENCES - 0.08) < 0.005);
  assert.ok(Math.abs(rose.layerCounts.sepal / TOTAL_SENTENCES - 0.05) < 0.005);
});

test('all generated positions and tangent vectors are finite and bloom widens beyond bud', () => {
  const rose = generateRoseInstances();
  let budRadiusSum = 0;
  let bloomRadiusSum = 0;

  for (let i = 0; i < rose.count; i++) {
    const o3 = i * 3;
    for (let k = 0; k < 3; k++) {
      assert.ok(Number.isFinite(rose.startPos[o3 + k]));
      assert.ok(Number.isFinite(rose.budPos[o3 + k]));
      assert.ok(Number.isFinite(rose.bloomPos[o3 + k]));
      assert.ok(Number.isFinite(rose.budRight[o3 + k]));
      assert.ok(Number.isFinite(rose.budUp[o3 + k]));
      assert.ok(Number.isFinite(rose.bloomRight[o3 + k]));
      assert.ok(Number.isFinite(rose.bloomUp[o3 + k]));
    }

    if (rose.meta[i * 4] === 0) {
      budRadiusSum += Math.hypot(rose.budPos[o3], rose.budPos[o3 + 2]);
      bloomRadiusSum += Math.hypot(rose.bloomPos[o3], rose.bloomPos[o3 + 2]);
    }
  }

  // Open bloom petals must flare substantially wider than the closed egg bud
  assert.ok(
    bloomRadiusSum / rose.layerCounts.petal > (budRadiusSum / rose.layerCounts.petal) * 1.5,
    'Bloom petals should open significantly wider than closed bud',
  );
});

test('generates floating bud words and close-up spiral words', () => {
  const floats = generateFloatingBudWords(40);
  assert.equal(floats.length, 40);
  assert.ok(floats.some((w) => w.isMint));
  assert.ok(floats.some((w) => !w.isMint));

  const closeups = generateCloseupSpiralWords(16);
  assert.equal(closeups.length, 16);
});
