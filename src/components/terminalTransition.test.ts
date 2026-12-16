import test from 'node:test';
import assert from 'node:assert/strict';
import { computeLineDecodeProgress, scrambleCodeLine } from './terminalTransition';

test('scrambleCodeLine preserves exact string length and all whitespace positions', () => {
  const sample = '    const spiralAngle = radius * SPIN + armOffset;';
  for (const progress of [0, 0.05, 0.25, 0.5, 0.75, 0.99, 1]) {
    const out = scrambleCodeLine(sample, progress, 3);
    assert.equal(out.length, sample.length, `length changed at progress=${progress}`);
    for (let i = 0; i < sample.length; i++) {
      if (sample[i] === ' ') {
        assert.equal(out[i], ' ', `space at index ${i} altered at progress=${progress}`);
      }
    }
  }
});

test('scrambleCodeLine is deterministic and resolves identically at progress=1', () => {
  const sample = 'gl_PointSize = clamp(size, 1.5, 28.0);';
  assert.equal(scrambleCodeLine(sample, 1, 7), sample);
  assert.equal(scrambleCodeLine(sample, 1.5, 7), sample);
  assert.equal(scrambleCodeLine('', 0.4, 2), '');

  const midA = scrambleCodeLine(sample, 0.45, 7);
  const midB = scrambleCodeLine(sample, 0.45, 7);
  assert.equal(midA, midB);
  assert.notEqual(midA, sample);
});

test('computeLineDecodeProgress staggers top-to-bottom monotonically in [0, 1]', () => {
  const totalLines = 8;
  for (let p = 0; p <= 1; p += 0.2) {
    let prev = 1;
    for (let i = 0; i < totalLines; i++) {
      const lp = computeLineDecodeProgress(p, i, totalLines);
      assert.ok(lp >= 0 && lp <= 1, `out of range [${lp}] at p=${p}, line=${i}`);
      assert.ok(lp <= prev + 1e-9, `line ${i} ahead of line ${i - 1} at p=${p}`);
      prev = lp;
    }
  }

  for (let i = 0; i < totalLines; i++) {
    assert.equal(computeLineDecodeProgress(1, i, totalLines), 1);
  }
});
