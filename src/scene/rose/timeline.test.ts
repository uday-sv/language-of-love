import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SEQUENCE_DURATION,
  computeSentenceCount,
  computeLanguageCount,
  formatTimer,
  evaluateTimeline,
} from './timeline';
import { TOTAL_SENTENCES, LANGUAGE_COUNT } from '../../data/languageData';

test('sentence counter eases out to ~12,000 at 2s and reaches 22,186 by 10s', () => {
  assert.equal(computeSentenceCount(0), 0);
  const at2s = computeSentenceCount(2);
  assert.ok(at2s >= 11500 && at2s <= 12500, `Expected ~12,000 at 2s, got ${at2s}`);
  assert.equal(computeSentenceCount(10), TOTAL_SENTENCES);
  assert.equal(computeSentenceCount(25), TOTAL_SENTENCES);
});

test('languages counter reaches 117 within the first second', () => {
  assert.equal(computeLanguageCount(0), 0);
  assert.ok(computeLanguageCount(0.5) > 60);
  assert.equal(computeLanguageCount(1), LANGUAGE_COUNT);
  assert.equal(computeLanguageCount(25), LANGUAGE_COUNT);
});

test('timer formats mm:ss from 00:00 to 00:25', () => {
  assert.equal(formatTimer(0), '00:00');
  assert.equal(formatTimer(5.9), '00:05');
  assert.equal(formatTimer(17), '00:17');
  assert.equal(formatTimer(25), '00:25');
  assert.equal(formatTimer(30), '00:25');
});

test('master timeline phases, shader curves, and camera stay valid across 0..25s', () => {
  const s0 = evaluateTimeline(0, 0.46);
  assert.equal(s0.phases.bud, true);
  assert.equal(s0.phases.stem, false);
  assert.equal(s0.phases.bloom, false);
  assert.equal(s0.phases.quote, false);
  assert.equal(s0.quoteOpacity, 0);

  const s3 = evaluateTimeline(3, 0.46);
  assert.equal(s3.phases.stem, true);
  assert.equal(s3.phases.bloom, false);
  assert.ok(s3.uStem > 0.3 && s3.uStem < 0.8);
  assert.ok(s3.uFloatAlpha > 0.8);

  const s7 = evaluateTimeline(7, 0.46);
  assert.equal(s7.phases.bloom, true);
  assert.ok(s7.uBloom > 0.3 && s7.uBloom < 0.7);

  const s13 = evaluateTimeline(13, 0.46);
  assert.ok(s13.uInterior > 0.9);
  assert.ok(s13.uCloseupAlpha > 0.9);

  const s24 = evaluateTimeline(24, 0.46);
  assert.equal(s24.phases.quote, true);
  assert.equal(s24.quoteOpacity, 1);
  assert.equal(s24.uMeshDelicacy, 1);

  const s25 = evaluateTimeline(SEQUENCE_DURATION, 0.46);
  assert.equal(s25.isComplete, true);
  assert.equal(s25.progress, 1);

  // Sample 50 timestamps to guarantee finite camera positions/targets
  for (let i = 0; i <= 50; i++) {
    const snap = evaluateTimeline((i / 50) * SEQUENCE_DURATION, 0.5);
    for (const v of [...snap.camera.position, ...snap.camera.target]) {
      assert.ok(Number.isFinite(v), `Non-finite camera coordinate at i=${i}`);
    }
    assert.ok(Number.isFinite(snap.camera.fov) && snap.camera.fov > 20 && snap.camera.fov < 90);
  }
});
