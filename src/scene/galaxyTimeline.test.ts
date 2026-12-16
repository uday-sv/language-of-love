import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GALAXY_DURATION,
  GALAXY_SPIRAL_ARMS,
  GALAXY_TOTAL_STARS,
  computeGalaxyArmCount,
  computeGalaxyPhaseStates,
  computeGalaxyStarCount,
  evaluateGalaxyCamera,
  evaluateGalaxyTimeline,
  formatGalaxyTimer,
} from './galaxyTimeline';

test('formatGalaxyTimer formats 00:00 through 00:12 cleanly', () => {
  assert.equal(formatGalaxyTimer(-1), '00:00');
  assert.equal(formatGalaxyTimer(0), '00:00');
  assert.equal(formatGalaxyTimer(6.9), '00:06');
  assert.equal(formatGalaxyTimer(12), '00:12');
  assert.equal(formatGalaxyTimer(25), '00:12');
});

test('computeGalaxyPhaseStates activates core -> arms -> nebula -> orbit cumulatively', () => {
  assert.equal(computeGalaxyPhaseStates(0).active, 'core');
  assert.equal(computeGalaxyPhaseStates(2.0).active, 'arms');
  assert.equal(computeGalaxyPhaseStates(5.0).active, 'nebula');
  const finalPhase = computeGalaxyPhaseStates(8.5);
  assert.deepEqual(finalPhase, {
    core: true,
    arms: true,
    nebula: true,
    orbit: true,
    active: 'orbit',
  });
});

test('galaxy star and spiral arm counters increase monotonically to targets', () => {
  assert.equal(computeGalaxyStarCount(0), 0);
  assert.equal(computeGalaxyArmCount(0), 0);

  let prevStars = 0;
  let prevArms = 0;
  for (let t = 0; t <= GALAXY_DURATION; t += 0.5) {
    const stars = computeGalaxyStarCount(t);
    const arms = computeGalaxyArmCount(t);
    assert.ok(stars >= prevStars, `stars decreased at t=${t}`);
    assert.ok(arms >= prevArms, `arms decreased at t=${t}`);
    prevStars = stars;
    prevArms = arms;
  }

  assert.equal(prevStars, GALAXY_TOTAL_STARS);
  assert.equal(prevArms, GALAXY_SPIRAL_ARMS);
});

test('evaluateGalaxyCamera produces finite coordinates and widens zoom for portrait viewports', () => {
  for (let t = 0; t <= GALAXY_DURATION; t += 1.5) {
    const landscape = evaluateGalaxyCamera(t, 16 / 9);
    const portrait = evaluateGalaxyCamera(t, 390 / 844);

    for (const v of [...landscape.position, ...landscape.target, landscape.fov]) {
      assert.ok(Number.isFinite(v), `non-finite landscape value at t=${t}`);
    }
    const distLand = Math.hypot(...landscape.position);
    const distPort = Math.hypot(...portrait.position);
    assert.ok(distPort > distLand, `portrait camera should pull further back at t=${t}`);
  }
});

test('evaluateGalaxyTimeline reaches completion at GALAXY_DURATION', () => {
  const end = evaluateGalaxyTimeline(GALAXY_DURATION);
  assert.equal(end.isComplete, true);
  assert.equal(end.progress, 1);
  assert.equal(end.coreIgnite, 1);
  assert.equal(end.armExpansion, 1);
  assert.equal(end.nebulaBloom, 1);
  assert.equal(end.orbitPoise, 1);
  assert.equal(end.captionOpacity, 1);
  assert.equal(end.timerText, '00:12');
});
