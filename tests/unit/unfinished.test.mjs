// Unfinished Business: which lifts make the list, what they ask for, and when one is crossed off.
// The history here is made up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as UB from '../../lift/core/unfinished.js';

const NAMES = { leg: 'Leg Press', bench: 'Bench Press', pull: 'Pull-ups', hang: 'Dead Hang', row: 'Machine Row', push: 'Push-ups', curl: 'Biceps Curl', dips: 'Assisted Dips', ohp: 'Overhead Press', squat: 'Barbell Squat' };
const MUSCLE = { leg: 'legs', squat: 'legs', bench: 'chest', push: 'chest', pull: 'back', row: 'back', hang: 'mobility', curl: 'biceps', dips: 'triceps', ohp: 'shoulders' };
const s = (ex, day, weight, reps, n = 1, more = {}) => Array.from({ length: n }, () => ({ exercise_id: ex, performed_on: '2026-' + day, weight, reps, unit: 'lb', is_warmup: false, ...more }));
const LOG = [
  ...s('leg', '11-10', 200, 12, 3),
  ...s('bench', '11-10', 95, 8, 3), ...s('bench', '11-24', 135, 1), ...s('bench', '12-10', 105, 8, 3), ...s('bench', '12-20', 105, 8, 3),
  ...s('pull', '12-01', 0, 3, 3), ...s('pull', '12-08', 0, 3, 3), ...s('pull', '12-20', 0, 2, 3),
  ...s('hang', '12-01', 0, null, 1, { duration_s: 30 }), ...s('hang', '12-15', 0, null, 1, { duration_s: 36 }),
  ...s('row', '12-08', 90, 10, 3), ...s('row', '12-15', 90, 10, 3), ...s('row', '12-20', 90, 10, 3),
  ...s('push', '12-08', 0, 10, 3), ...s('push', '12-15', 0, 10, 3),
  ...s('curl', '12-10', 25, 10, 3), ...s('curl', '12-20', 25, 10, 3),
  ...s('ohp', '12-10', 65, 5, 3), ...s('ohp', '12-20', 65, 5, 3),
  ...s('squat', '12-10', 135, 5, 3), ...s('squat', '12-15', 135, 5, 3),
  ...s('dips', '12-10', 100, 5, 3), ...s('dips', '12-20', 80, 5, 3),
];
const daysOf = log => [...new Set(log.map(x => x.performed_on))].sort();
const build = (log = LOG) => UB.build(log, 2026, { ex: id => NAMES[id] && { id, name: NAMES[id] }, muscle: e => MUSCLE[e.id], days: daysOf(log), firstDay: daysOf(log)[0] });
const one = (id, log) => { const { list, spares } = build(log); return list.concat(spares).find(p => p.ex === id); };

test('the dates: December 24 to 31, then January for what is left', () => {
  assert.equal(UB.yearOf('2026-12-23'), null);
  assert.equal(UB.yearOf('2026-12-24'), 2026);
  assert.equal(UB.yearOf('2027-01-31'), 2026);
  assert.equal(UB.yearOf('2027-02-01'), null);
  assert.deepEqual(Array.from({ length: 8 }, (_, i) => UB.dueOf(2026, i, 8).slice(8)), ['24', '25', '26', '27', '28', '29', '30', '31']);
  for (const n of [3, 5, 7]) {
    const due = Array.from({ length: n }, (_, i) => UB.dueOf(2026, i, n));
    assert.equal(due[0], '2026-12-24'); assert.equal(due[n - 1], '2026-12-31'); assert.equal(new Set(due).size, n);
  }
});

test('eight different lifts, the same every time, and never one where help changes the number', () => {
  const { list, spares } = build();
  assert.equal(list.length, 8);
  assert.equal(new Set(list.concat(spares).map(p => p.ex)).size, 9);
  assert.equal(one('dips'), undefined);
  assert.deepEqual(build(LOG.slice().reverse()), build());
  assert.ok(['near', 'more'].includes(list[7].kind));
  assert.equal(list[1].ex, 'push', 'Christmas Day is something you can do at home');
});

test('each way onto the list', () => {
  const leg = one('leg');
  assert.equal(leg.kind, 'again'); assert.equal(leg.due, '3 × 12, any weight'); assert.match(leg.why, /November 10, the day you started/);
  const bench = one('bench');
  assert.equal(bench.kind, 'near'); assert.ok(bench.w > 105 && bench.w <= 135); assert.match(bench.why, /You did 135 on November 24, and nothing over 105 since/);
  assert.equal(one('pull').due, 'a set of 4');
  assert.equal(one('hang').due, '0:40');
  assert.equal(one('row').due, '90 × 11'); assert.match(one('row').why, /three different days/);
});

test('an old best or a slipped digit never becomes a target', () => {
  assert.ok(one('bench', LOG.concat(s('bench', '06-01', 225, 5, 3))).w <= 135);
  const typo = one('bench', LOG.concat(s('bench', '11-26', 1050, 8)));
  assert.ok(typo.w <= 135 * 1.05, 'got ' + typo.w);
});

test('targets come from the last month, not from your best of the autumn', () => {
  const pull = one('pull', LOG.concat(s('pull', '09-20', 0, 10, 3), s('pull', '09-27', 0, 10, 3)));
  assert.equal(pull.due, 'a set of 4'); assert.match(pull.why, /Your best set lately is 3/);
  const hang = one('hang', LOG.concat(s('hang', '09-20', 0, null, 1, { duration_s: 90 })));
  assert.equal(hang.due, '0:40'); assert.match(hang.why, /Your longest lately is 0:36, on December 15/);
});

test('three weeks away from a lift: go back to it, lighter, with no new best', () => {
  const away = LOG.filter(x => x.exercise_id !== 'squat').concat(s('squat', '11-17', 200, 5, 3), s('squat', '11-24', 200, 5, 3));
  const squat = one('squat', away);
  assert.equal(squat.kind, 'again'); assert.equal(squat.due, '3 × 5, any weight'); assert.match(squat.steps[1], /lighter than last time \(200\)/);
  assert.equal(one('squat', LOG.filter(x => x.exercise_id !== 'squat').concat(s('squat', '12-04', 200, 5, 3), s('squat', '11-27', 200, 5, 3))).kind, 'more', '20 days is not a gap');
});

test('a list saved under the old rules keeps its lifts, its order and what you got', () => {
  const { list, spares } = build(), h = { ex: id => NAMES[id] && { id, name: NAMES[id] }, muscle: e => MUSCLE[e.id], days: daysOf(LOG), firstDay: daysOf(LOG)[0] };
  const saved = { list: list.map(p => (p.ex === 'pull' ? { ...p, reps: 11, due: 'a set of 11' } : p.ex === 'row' ? { ...p, reps: 9, due: '90 × 9' } : p)), spares };
  const now = UB.refit(saved, LOG.concat(s('row', '12-24', 90, 9)), 2026, h);
  assert.deepEqual(now.list.map(p => p.ex), list.map(p => p.ex));
  assert.equal(now.list.find(p => p.ex === 'pull').due, 'a set of 4');
  assert.equal(now.list.find(p => p.ex === 'row').due, '90 × 9', 'already got: left as it was');
  const gone = UB.refit({ list: list.map((p, i) => (i ? p : { ...p, ex: 'nope' })), spares }, LOG, 2026, h);
  assert.equal(gone.list.length, 8); assert.equal(new Set(gone.list.concat(gone.spares).map(p => p.ex)).size, 8 + gone.spares.length);
});

test('December 24 on changes nothing about the list; too little to go on gives none', () => {
  assert.deepEqual(build(LOG.concat(s('row', '12-24', 200, 10, 3))).list.map(p => p.due), build().list.map(p => p.due));
  assert.deepEqual(build(s('row', '12-08', 90, 10, 3)), { list: [], spares: [] });
  assert.deepEqual(build([]), { list: [], spares: [] });
});

test('crossed off by meeting the target, in either unit', () => {
  const row = one('row'), leg = one('leg'), hang = one('hang'), p = (it, log) => UB.progress(it, log, 2026);
  assert.equal(p(row, s('row', '12-23', 90, 11)).on, null, 'before the 24th');
  assert.equal(p(row, s('row', '12-26', 90, 10)).on, null);
  assert.equal(p(row, s('row', '12-26', 90, 11)).on, '2026-12-26');
  assert.equal(p(row, s('row', '12-26', 90, 11, 1, { is_warmup: true })).on, null);
  assert.equal(p(row, s('row', '12-26', 41, 11, 1, { unit: 'kg' })).on, '2026-12-26');
  assert.equal(p(row, s('row', '12-26', 40, 11, 1, { unit: 'kg' })).on, null);
  assert.deepEqual(p(leg, s('leg', '12-25', 90, 12, 2)), { on: null, have: 2, of: 3 });
  assert.equal(p(leg, s('leg', '12-25', 90, 12, 2).concat(s('leg', '12-27', 90, 12, 3))).on, '2026-12-27');
  assert.equal(p(hang, s('hang', '12-28', 0, null, 1, { duration_s: 41 })).on, '2026-12-28');
});
