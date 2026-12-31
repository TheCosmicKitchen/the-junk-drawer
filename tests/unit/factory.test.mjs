// The factory's board: whose issues count, what can start, and what has to wait.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { board, clash, filesOf, trusted } from '../../tools/factory-core.mjs';

const issue = (number, stage, more = {}) => ({ number, title: 'Issue ' + number, body: '', authorAssociation: 'OWNER', labels: stage ? ['stage:' + stage, 'type:fix'] : [], blockedBy: [], ...more });
const files = (...f) => ({ body: 'Text\n**Files:** ' + f.map(x => '`' + x + '`').join(', ') + '\nMore' });
const nums = list => list.map(i => i.number);

test('an issue from outside the crew is never offered, whatever its labels say', () => {
  for (const who of ['NONE', 'CONTRIBUTOR', 'FIRST_TIME_CONTRIBUTOR', undefined]) assert.equal(trusted({ authorAssociation: who }), false);
  const b = board([issue(1, 'ready', { authorAssociation: 'NONE', ...files('a.js') }), issue(2, 'intake')]);
  assert.deepEqual(nums(b.start), [2]);
  assert.deepEqual(b.outside, [1]);
});

test('decisions and merges wait on the owner; the furthest along starts first', () => {
  const b = board([issue(1, 'intake'), issue(2, 'decide'), issue(3, 'merge', files('m.js')), issue(4, 'ready', files('b.js')), issue(5, null)]);
  assert.deepEqual(nums(b.owner), [3, 2]);
  assert.deepEqual(nums(b.start), [4, 1]);
  assert.deepEqual(nums(b.unsorted), [5]);
});

test('blocked until everything before it is closed', () => {
  const b = board([issue(1, 'decide', { blockedBy: [{ number: 9, state: 'OPEN' }, { number: 8, state: 'CLOSED' }] }), issue(2, 'ready', { ...files('a.js'), blockedBy: [{ number: 8, state: 'CLOSED' }] })]);
  assert.deepEqual(nums(b.start), [2]);
  assert.deepEqual(b.owner, []);
  assert.equal(b.waiting[0].why, 'after #9');
});

test('two jobs never edit the same file, and one that does not say waits', () => {
  assert.deepEqual(filesOf(files('./lift/app.js', 'lift/sw.js')), ['lift/app.js', 'lift/sw.js']);
  assert.equal(filesOf({ body: 'no line' }), null);
  assert.deepEqual(clash(['lift/app.js'], ['lift/']), ['lift/app.js']);
  assert.deepEqual(clash(['lift/app.js'], ['lift/app.json']), []);
  const b = board([issue(1, 'building', files('lift/app.js')), issue(2, 'ready', files('lift/app.js', 'lift/sw.js')), issue(3, 'ready', files('docs/x.md')), issue(4, 'ready')]);
  assert.deepEqual(nums(b.start), [3]);
  assert.deepEqual(b.waiting.map(w => [w.issue.number, w.why]), [[2, '#1 is using lift/app.js'], [4, '#1 is using files not listed']]);
});
