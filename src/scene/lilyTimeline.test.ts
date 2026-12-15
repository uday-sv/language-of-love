import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LILY_DURATION,
  LILY_TOTAL_BLOOMS,
  LILY_TOTAL_GLYPHS,
  computeIndividualBloomOpen,
  computeLilyBloomCount,
  computeLilyGlyphCount,
  computeLilyPhaseStates,
  easeInOutCubic,
  evaluateLilyTimeline,
  formatLilyTimer,
} from './lilyTimeline';

test('Lily timeline duration and timer formatting span 00:00 to 00:08', () => {
  assert.equal(LILY_DURATION, 8);
  assert.equal(formatLilyTimer(0), '00:00');
  assert.equal(formatLilyTimer(3.9), '00:03');
  assert.equal(formatLilyTimer(8), '00:08');
  assert.equal(formatLilyTimer(12), '00:08');
});

test('Lily glyph and bloom counters ramp cleanly to exact totals', () => {
  assert.equal(computeLilyGlyphCount(0), 0);
  const midCount = computeLilyGlyphCount(2.2);
  assert.ok(midCount > LILY_TOTAL_GLYPHS * 0.4 && midCount < LILY_TOTAL_GLYPHS);
  assert.equal(computeLilyGlyphCount(4.6), LILY_TOTAL_GLYPHS);
  assert.equal(computeLilyGlyphCount(8), LILY_TOTAL_GLYPHS);

  assert.equal(computeLilyBloomCount(0), 0);
  assert.equal(computeLilyBloomCount(1.9), 0);
  assert.ok(computeLilyBloomCount(3.0) >= 3 && computeLilyBloomCount(3.0) <= 6);
  assert.equal(computeLilyBloomCount(4.2), LILY_TOTAL_BLOOMS);
  assert.equal(computeLilyBloomCount(8), LILY_TOTAL_BLOOMS);
});

test('Lily phases light up cumulatively and caption fades in cleanly after 4.9s', () => {
  assert.deepEqual(computeLilyPhaseStates(0.4), {
    stems: true,
    leaves: false,
    buds: false,
    bloom: false,
    active: 'stems',
  });
  assert.deepEqual(computeLilyPhaseStates(1.15), {
    stems: true,
    leaves: true,
    buds: false,
    bloom: false,
    active: 'leaves',
  });
  assert.deepEqual(computeLilyPhaseStates(1.65), {
    stems: true,
    leaves: true,
    buds: true,
    bloom: false,
    active: 'buds',
  });
  assert.deepEqual(computeLilyPhaseStates(3.0), {
    stems: true,
    leaves: true,
    buds: true,
    bloom: true,
    active: 'bloom',
  });

  const beforeCaption = evaluateLilyTimeline(4.8);
  const midCaption = evaluateLilyTimeline(5.5);
  const fullCaption = evaluateLilyTimeline(8.0);
  assert.equal(beforeCaption.captionOpacity, 0);
  assert.ok(midCaption.captionOpacity > 0.2 && midCaption.captionOpacity < 0.9);
  assert.equal(fullCaption.captionOpacity, 1);
  assert.equal(fullCaption.isComplete, true);
  assert.equal(fullCaption.bloomProgress, 1);
});

test('Individual lily blooms stagger smoothly from closed bud (0) to full bloom (1)', () => {
  assert.equal(computeIndividualBloomOpen(0, 0), 0);
  assert.equal(computeIndividualBloomOpen(0, 0.3), 0);
  assert.equal(computeIndividualBloomOpen(1, 0), 1);
  assert.equal(computeIndividualBloomOpen(1, 0.3), 1);
  // Earlier bloom (delay 0) opens ahead of later bloom (delay 0.3)
  assert.ok(computeIndividualBloomOpen(0.45, 0) > computeIndividualBloomOpen(0.45, 0.3));
});

test('easeInOutCubic is smooth and bounded on [0, 1]', () => {
  assert.equal(easeInOutCubic(0), 0);
  assert.equal(easeInOutCubic(0.5), 0.5);
  assert.equal(easeInOutCubic(1), 1);
  assert.ok(easeInOutCubic(0.25) < 0.25);
  assert.ok(easeInOutCubic(0.75) > 0.75);
});
