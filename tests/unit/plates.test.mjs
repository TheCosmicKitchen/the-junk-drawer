// The plate loader's words and picture.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as PT from '../../lift/core/plates.js';
import { PLATES } from '../../lift/core/logic.js';

test('plates in words: counted, heaviest first, and honest about weights that don’t load', () => {
  assert.equal(PT.words(PT.load(245, 'lb', 45).perSide), '2 × 45 + 10 each side');
  assert.equal(PT.words(PT.load(45, 'lb', 45).perSide), 'Just the bar');
  assert.equal(PT.words(PT.load(135, 'lb', 35).perSide), '45 + 5 each side');
  assert.equal(PT.load(136, 'lb', 45).exact, false);
  assert.equal(PT.load(136, 'lb', 45).total, 135);
  assert.equal(PT.load(30, 'lb', 45), null);
  assert.equal(PT.load(null, 'lb', 45), null);
});

test('the picture draws every plate, in both units', () => {
  for (const unit of ['lb', 'kg']) {
    const s = PT.svg(PLATES[unit], unit);
    assert.equal((s.match(/<text/g) || []).length, PLATES[unit].length);
    assert.doesNotMatch(s, /undefined|NaN/);
  }
  assert.doesNotMatch(PT.svg([], 'lb'), /<text/);
});
