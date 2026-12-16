import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildAffinity, suggestNext, suggestMuscles } from '../../lift/core/affinity.js';

// A day of lifts in order: one set each, a minute apart.
const day = (d, ids) => ids.map((id, i) => ({ exercise_id: id, performed_on: d, logged_at: d + 'T10:0' + i + ':00Z' }));
const TODAY = '2026-12-16';   // a Wednesday

test('suggests what usually follows the lift you just did', () => {
  const sets = [
    ...day('2026-12-14', ['squat', 'rdl', 'calf']),
    ...day('2026-12-09', ['squat', 'rdl', 'lunge']),
    ...day('2026-12-07', ['bench', 'row']),
    ...day('2026-12-02', ['bench', 'row']),
  ];
  const aff = buildAffinity(sets, TODAY);
  assert.deepEqual(suggestNext(aff, ['squat']), ['rdl']);
  assert.deepEqual(suggestNext(aff, ['bench']), ['row']);
  assert.deepEqual(suggestNext(aff, ['bench', 'row']), [], 'nothing left that ever came with bench');
});

test('a pair seen on only one day is not suggested', () => {
  const aff = buildAffinity([...day('2026-12-14', ['squat', 'curl']), ...day('2026-12-10', ['squat', 'rdl'])], TODAY);
  assert.deepEqual(suggestNext(aff, ['squat']), []);
});

test('recent habits beat old ones', () => {
  const sets = [
    ...day('2026-12-15', ['bench', 'dips']), ...day('2026-12-11', ['bench', 'dips']),
    ...day('2026-08-01', ['bench', 'fly']), ...day('2026-07-25', ['bench', 'fly']), ...day('2026-07-20', ['bench', 'fly']),
  ];
  assert.deepEqual(suggestNext(buildAffinity(sets, TODAY), ['bench']), ['dips', 'fly']);
});

test('with nothing done yet, suggests how you usually start, preferring this weekday', () => {
  const sets = [
    ...day('2026-12-09', ['squat', 'rdl']), ...day('2026-12-02', ['squat', 'rdl']),   // Wednesdays
    ...day('2026-12-14', ['bench', 'row']), ...day('2026-12-07', ['bench', 'row']), ...day('2026-12-12', ['bench', 'row']),
  ];
  assert.equal(suggestNext(buildAffinity(sets, TODAY), [], { today: TODAY })[0], 'squat');
});

test('leaves out today, done lifts and skipped ids, and handles no history', () => {
  const sets = [...day(TODAY, ['bench', 'row']), ...day('2026-12-14', ['bench', 'row', 'curl']), ...day('2026-12-07', ['bench', 'row', 'curl'])];
  const aff = buildAffinity(sets, TODAY);
  assert.deepEqual(suggestNext(aff, ['bench']), ['row', 'curl']);
  assert.deepEqual(suggestNext(aff, ['bench'], { skip: ['row'] }), ['curl']);
  assert.deepEqual(suggestNext(aff, ['bench', 'row']), ['curl']);
  assert.deepEqual(suggestNext(buildAffinity([], TODAY), ['bench']), []);
  assert.deepEqual(suggestNext(null, []), []);
});

test('suggests the muscle you usually train next, and moves today\'s muscles down', () => {
  const mus = { squat: 'legs', rdl: 'posterior', calf: 'calves', lunge: 'legs', bench: 'chest', row: 'back', fly: 'chest' };
  const sets = [
    ...day('2026-12-14', ['squat', 'rdl', 'calf']),
    ...day('2026-12-09', ['squat', 'lunge', 'rdl']),
    ...day('2026-12-07', ['bench', 'row', 'fly']),
  ];
  const aff = buildAffinity(sets, TODAY);
  const m = suggestMuscles(aff, ['squat'], id => mus[id]);
  assert.equal(m[0], 'posterior');
  assert.ok(m.indexOf('legs') === -1 || m.indexOf('legs') > m.indexOf('posterior'));
  assert.deepEqual(suggestMuscles(aff, ['bench'], id => mus[id]).slice(0, 1), ['back'], 'one day is enough for a muscle');
});
