import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SAKURA_DURATION,
  SAKURA_TOTAL_BLOSSOMS,
  SAKURA_TOTAL_PETALS,
  computeSakuraBlossomCount,
  computeSakuraPetalCount,
  computeSakuraPhaseStates,
  evaluateSakuraTimeline,
  formatSakuraTimer,
} from './sakuraTimeline';

test('formatSakuraTimer formats 00:00 through 00:10 and clamps out-of-range values', () => {
  assert.equal(formatSakuraTimer(-2), '00:00');
  assert.equal(formatSakuraTimer(0), '00:00');
  assert.equal(formatSakuraTimer(5.4), '00:05');
  assert.equal(formatSakuraTimer(10), '00:10');
  assert.equal(formatSakuraTimer(18), '00:10');
});

test('computeSakuraPhaseStates activates phases cumulatively in order', () => {
  const p0 = computeSakuraPhaseStates(0);
  assert.deepEqual(p0, { bough: true, moon: false, blossom: false, drift: false, active: 'bough' });

  const p1 = computeSakuraPhaseStates(1.5);
  assert.deepEqual(p1, { bough: true, moon: true, blossom: false, drift: false, active: 'moon' });

  const p2 = computeSakuraPhaseStates(3.0);
  assert.deepEqual(p2, { bough: true, moon: true, blossom: true, drift: false, active: 'blossom' });

  const p3 = computeSakuraPhaseStates(5.0);
  assert.deepEqual(p3, { bough: true, moon: true, blossom: true, drift: true, active: 'drift' });
});

test('sakura petal and blossom counters rise monotonically to their exact targets', () => {
  assert.equal(computeSakuraPetalCount(0), 0);
  assert.equal(computeSakuraBlossomCount(0), 0);

  let prevPetals = 0;
  let prevBlossoms = 0;
  for (let t = 0; t <= SAKURA_DURATION; t += 0.5) {
    const petals = computeSakuraPetalCount(t);
    const blossoms = computeSakuraBlossomCount(t);
    assert.ok(petals >= prevPetals, `petals decreased at t=${t}`);
    assert.ok(blossoms >= prevBlossoms, `blossoms decreased at t=${t}`);
    prevPetals = petals;
    prevBlossoms = blossoms;
  }

  assert.equal(prevPetals, SAKURA_TOTAL_PETALS);
  assert.equal(prevBlossoms, SAKURA_TOTAL_BLOSSOMS);
});

test('evaluateSakuraTimeline stays bounded and completes at SAKURA_DURATION', () => {
  const start = evaluateSakuraTimeline(0);
  assert.equal(start.isComplete, false);
  assert.equal(start.progress, 0);
  assert.equal(start.branchProgress, 0);

  const end = evaluateSakuraTimeline(SAKURA_DURATION);
  assert.equal(end.isComplete, true);
  assert.equal(end.progress, 1);
  assert.equal(end.branchProgress, 1);
  assert.equal(end.moonReveal, 1);
  assert.equal(end.blossomOpen, 1);
  assert.equal(end.driftStrength, 1);
  assert.equal(end.captionOpacity, 1);
  assert.equal(end.timerText, '00:10');
});
