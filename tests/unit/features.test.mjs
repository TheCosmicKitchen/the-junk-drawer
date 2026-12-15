import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as FT from '../../lift/core/features.js';

test('features are on until switched off, and only the off ones are kept', () => {
  assert.equal(FT.isOn(undefined, 'feed'), true);
  assert.equal(FT.isOn({ feed: false }, 'feed'), false);
  assert.equal(FT.allOff(FT.loggerOnly()), true);
  assert.equal(FT.allOff({ feed: false }), false);
  assert.deepEqual(FT.tidy({ feed: false, prs: true, junk: false }), { feed: false });
  assert.equal(FT.same({}, { prs: true }), true);
  assert.equal(FT.same({}, { prs: false }), false);
});
