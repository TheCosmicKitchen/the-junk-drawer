// The 400: sets into attempts, the clock, and what it compares.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../../lift/core/fourhundred.js';
import * as FT from '../../lift/core/features.js';

const keyOf = id => ({ p: 'push', r: 'row', s: 'squat', t: 'sit' }[id]);
let n = 0;
// plan: [[exercise, reps, seconds], …] from `start`
function sets(start, plan, more = {}) {
  const t0 = Date.parse(start), note = F.noteFor(t0); let clock = 0;
  return plan.map(([ex, reps, sec]) => { clock += sec; return { id: 'x' + n++, exercise_id: ex, performed_on: start.slice(0, 10), notes: note, reps, duration_s: sec, logged_at: new Date(t0 + clock * 1000).toISOString(), ...more }; });
}
const whole = sec => ['p', 'r', 's', 't'].flatMap(e => [[e, 60, sec], [e, 40, sec]]);

test('sets become an attempt: totals, splits, biggest set and a clock that adds up', () => {
  const [a] = F.attempts(sets('2026-12-30T18:05:00', [['p', 30, 40], ['r', 20, 50], ['p', 25, 60]]).reverse(), keyOf);
  assert.equal(a.reps, 75); assert.equal(a.sec, 150); assert.equal(a.done, false);
  assert.deepEqual(a.moves.push, { reps: 55, sec: 100, sets: [30, 25], big: 30 });
  assert.deepEqual(a.sets.map(x => [x.from, x.to]), [[0, 40], [40, 90], [90, 150]]);
  assert.equal(a.start, Date.parse('2026-12-30T18:05:00'));
  assert.equal(F.leftOf(a, 'push'), 45); assert.equal(F.toGo(a), 325); assert.equal(F.toGo(null), 400);
});

test('ordinary sets, deleted ones and other lifts stay out of it', () => {
  const s = sets('2026-12-30T18:05:00', [['p', 30, 40]]);
  assert.equal(F.attempts([{ ...s[0], notes: null }, { ...s[0], notes: '400 m run' }, { ...s[0], deleted_at: 'x' }, { ...s[0], _sync: 'gone' }, { ...s[0], exercise_id: 'bench' }], keyOf).length, 0);
});

test('two in a day are two attempts, newest first; the best is the fastest full one', () => {
  const list = F.attempts([...sets('2026-12-30T08:00:00', whole(200)), ...sets('2026-12-30T18:00:00', whole(180)), ...sets('2026-12-31T18:00:00', [['p', 10, 5]])], keyOf);
  assert.equal(list.length, 3);
  assert.deepEqual(list.map(a => a.done), [false, true, true]);
  assert.equal(F.best(list).sec, 1440);
  assert.equal(F.rival(list[1], list).sec, 1600);
  assert.equal(F.rival(list[2], list).sec, 1440);
  const t = F.trend(list);
  assert.deepEqual(t.total, [1600, 1440]);
  assert.deepEqual(t.moves.push, { sec: [400, 360], sets: [2, 2], big: [60, 60] });
});

test('the clock: rounding never drifts, and an undone set’s time goes to the next', () => {
  const run = { start: Date.parse('2026-12-30T18:00:00.700') };
  let plan = [];
  for (const ms of [30400, 61900, 90100, 120499]) { const [a] = F.attempts(sets('2026-12-30T18:00:00', plan), keyOf); plan.push(['p', 5, F.secSince(run, a, run.start + ms)]); }
  assert.equal(plan.reduce((x, p) => x + p[2], 0), 120);
  const [back] = F.attempts(sets('2026-12-30T18:00:00', plan.slice(0, 2)), keyOf);
  assert.equal(F.secSince(run, back, run.start + 130000), 130 - 62);
  assert.equal(F.secSince(run, null, run.start), 1);
});

test('what’s ready next: the same lift until it’s done, the same reps, never more than what’s left', () => {
  const [a] = F.attempts(sets('2026-12-30T18:00:00', [['p', 40, 9], ['p', 40, 9], ['t', 100, 9]]), keyOf);
  assert.equal(F.nextMove(a, 'push'), 'push'); assert.equal(F.readyReps(a, 'push'), 20);
  assert.equal(F.nextMove(a, 'sit'), 'push'); assert.equal(F.nextMove(null, null), 'push'); assert.equal(F.readyReps(null, 'row'), 10);
  const [done] = F.attempts(sets('2026-12-30T18:00:00', whole(9)), keyOf);
  assert.equal(F.nextMove(done, 'push'), null);
});

test('three hours without a set and it isn’t running any more', () => {
  const run = { start: Date.parse('2026-12-30T18:00:00') }, h = 3600e3;
  assert.equal(F.running(null, null, run.start), false);
  assert.equal(F.running(run, null, run.start + 2 * h), true); assert.equal(F.running(run, null, run.start + 4 * h), false);
  const [a] = F.attempts(sets('2026-12-30T18:00:00', [['p', 40, 7200]]), keyOf);
  assert.equal(F.running(run, a, run.start + 4 * h), true);
});

test('the note reads as a time', () => {
  assert.equal(F.noteFor(new Date(2026, 0, 1, 0, 5)), '400 · 12:05 AM'); assert.equal(F.noteFor(new Date(2026, 0, 1, 13, 30)), '400 · 1:30 PM');
});

test('a challenge is off until you join, on from the start for Brandon, and your choice is kept', () => {
  assert.equal(FT.joined({}, 'four', 'John'), false); assert.equal(FT.joined(undefined, 'four', 'Brandon'), true);
  assert.equal(FT.joined({ four: false }, 'four', 'Brandon'), false); assert.equal(FT.joined({ four: true }, 'four', 'John'), true);
  assert.deepEqual(FT.tidy({ four: true, feed: false, prs: true }), { feed: false, four: true });
  assert.deepEqual(FT.tidy({ four: false }), { four: false });
  assert.equal(FT.same({}, { four: false }), false); assert.equal(FT.same({ four: true }, { four: true }), true);
  assert.equal(FT.preset({ four: true, feed: false }, false).feed, undefined); assert.equal(FT.preset({ four: true }, false).four, true);
  assert.equal(FT.allOff(FT.preset({ four: true }, true)), true);
});
