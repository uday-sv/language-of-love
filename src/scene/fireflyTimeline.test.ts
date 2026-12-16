import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FIREFLY_DURATION,
  FIREFLY_TOTAL_COUNT,
  LOTUS_TOTAL_PETALS,
  computeFireflyCount,
  computeFireflyPhaseStates,
  computeLotusPetalCount,
  evaluateFireflyTimeline,
  formatFireflyTimer,
} from './fireflyTimeline';

test('formatFireflyTimer formats 00:00 through 00:10 and clamps', () => {
  assert.equal(formatFireflyTimer(-5), '00:00');
  assert.equal(formatFireflyTimer(0), '00:00');
  assert.equal(formatFireflyTimer(4.2), '00:04');
  assert.equal(formatFireflyTimer(10), '00:10');
  assert.equal(formatFireflyTimer(99), '00:10');
});

test('computeFireflyPhaseStates progresses ripples -> lotus -> glow -> fireflies', () => {
  assert.equal(computeFireflyPhaseStates(0).active, 'ripples');
  assert.equal(computeFireflyPhaseStates(1.8).active, 'lotus');
  assert.equal(computeFireflyPhaseStates(3.8).active, 'glow');
  assert.deepEqual(computeFireflyPhaseStates(6.0), {
    ripples: true,
    lotus: true,
    glow: true,
    fireflies: true,
    active: 'fireflies',
  });
});

test('firefly and lotus petal counters rise monotonically to their exact targets', () => {
  assert.equal(computeFireflyCount(0), 0);
  assert.equal(computeLotusPetalCount(0), 0);

  let prevFireflies = 0;
  let prevPetals = 0;
  for (let t = 0; t <= FIREFLY_DURATION; t += 0.5) {
    const fireflies = computeFireflyCount(t);
    const petals = computeLotusPetalCount(t);
    assert.ok(fireflies >= prevFireflies, `fireflies decreased at t=${t}`);
    assert.ok(petals >= prevPetals, `petals decreased at t=${t}`);
    prevFireflies = fireflies;
    prevPetals = petals;
  }

  assert.equal(prevFireflies, FIREFLY_TOTAL_COUNT);
  assert.equal(prevPetals, LOTUS_TOTAL_PETALS);
});

test('evaluateFireflyTimeline reaches completion cleanly at FIREFLY_DURATION', () => {
  const end = evaluateFireflyTimeline(FIREFLY_DURATION);
  assert.equal(end.isComplete, true);
  assert.equal(end.progress, 1);
  assert.equal(end.rippleProgress, 1);
  assert.equal(end.lotusOpen, 1);
  assert.equal(end.heartGlow, 1);
  assert.equal(end.fireflyRise, 1);
  assert.equal(end.captionOpacity, 1);
  assert.equal(end.timerText, '00:10');
});
