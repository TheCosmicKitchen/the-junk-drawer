// The 12 Days of Liftsmas (seasons.js): twelve days of your own from the day you join, any day in
// December, once a year. A day's gift is its workout done on that day or later, never before.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PACKS, PACK_ORDER, runWindow, joinable, progress } from '../../lift/core/seasons.js';
import * as L from '../../lift/core/logic.js';

const lx = PACKS.liftsmas, hoist = PACKS.hoist;
const run = (starts_on, id = 'r') => ({ id, starts_on });

// A catalogue where each lift group resolves to the first name in it; sets are logged by that name.
const ID = names => names[0];
const h = { addDays: L.addDays, daysBetween: L.daysBetween, e1rm: L.e1rm, ids: names => new Set([ID(names)]) };
let n = 0;
const setsFor = (w, day) => w.steps.flatMap(([names, sets, reps]) => Array.from({ length: sets }, () => ({ id: 's' + n++, exercise_id: ID(names), performed_on: day, reps, weight: 0, is_warmup: false })));
const gift = k => lx.workouts[k - 1];

test('twelve gifts, each its day’s door, and on the Seasons tab after Ho Ho Hoist', () => {
  assert.equal(lx.workouts.length, 12);
  assert.deepEqual(lx.doors.map(d => d.workout), lx.workouts.map(w => w.key));
  assert.deepEqual(lx.doors.map(d => d.name), lx.workouts.map(w => w.name));
  assert.equal(PACK_ORDER.indexOf('liftsmas'), PACK_ORDER.indexOf('hoist') + 1);
  for (const w of lx.workouts) for (const [names, sets, reps] of w.steps) assert.ok(names.length && sets >= 1 && reps >= 1, w.name);
  for (const st of lx.stamps) assert.match(st.key, /^[a-z][a-z0-9-]{1,39}$/);   // the database's check on stamp keys
});

test('a run is the twelve days from the day you join', () => {
  assert.deepEqual(runWindow(lx, run('2026-12-05'), L.addDays), { from: '2026-12-05', to: '2026-12-16' });
  assert.deepEqual(runWindow(lx, run('2026-12-31'), L.addDays), { from: '2026-12-31', to: '2027-01-11' });
  assert.deepEqual(runWindow(hoist, run('2026-12-01'), L.addDays), { from: '2026-12-01', to: '2026-12-24' });   // unchanged
});

test('you can start any day in December, once a year', () => {
  const ok = (runs, day) => joinable(lx, runs, day, L.addDays);
  assert.equal(ok([], '2026-11-30'), false);
  assert.equal(ok([], '2026-12-01'), true);
  assert.equal(ok([], '2026-12-31'), true);
  assert.equal(ok([], '2027-01-02'), false);
  assert.equal(ok([run('2026-12-05')], '2026-12-10'), false);   // on now
  assert.equal(ok([run('2026-12-05')], '2026-12-20'), false);   // done for this year
  assert.equal(ok([run('2025-12-05')], '2026-12-02'), true);    // last year's doesn't count
  // Ho Ho Hoist still opens 50 days ahead, and not while you're in it.
  assert.equal(joinable(hoist, [], '2026-10-20', L.addDays), true);
  assert.equal(joinable(hoist, [], '2026-10-01', L.addDays), false);
  assert.equal(joinable(hoist, [run('2026-12-01')], '2026-12-10', L.addDays), false);
});

test('a day opens with its workout done that day or later, not before', () => {
  const r = run('2026-12-05');
  // Day 1 done on day 1; day 3's workout done early (day 2) doesn't count; day 2 caught up on day 4.
  const sets = [...setsFor(gift(1), '2026-12-05'), ...setsFor(gift(3), '2026-12-06'), ...setsFor(gift(2), '2026-12-08')];
  const p = progress(lx, r, sets, h);
  assert.equal(p.doorDone[0], '2026-12-05');
  assert.equal(p.doorDone[1], '2026-12-08');
  assert.equal(p.doorDone[2], undefined);
  assert.equal(p.earned['first-gift'], '2026-12-05');
  // Nothing before the run or after day twelve counts.
  const outside = [...setsFor(gift(1), '2026-12-04'), ...setsFor(gift(12), '2026-12-17')];
  assert.equal(progress(lx, r, outside, h).doorsOpen, 0);
});

test('all twelve: each gift on its day lights the tree', () => {
  const r = run('2026-12-20');
  const sets = lx.workouts.flatMap((w, i) => setsFor(w, L.addDays('2026-12-20', i)));
  const p = progress(lx, r, sets, h);
  assert.equal(p.doorsOpen, 12);
  assert.equal(p.earned['all-twelve'], '2026-12-31');
  assert.equal(p.earned.halfway, '2026-12-25');
  assert.equal(p.earned['gold-plates'], '2026-12-24');
});

test('Ho Ho Hoist’s doors still open on their December dates', () => {
  const press = hoist.doors[5];   // door 6: Present Press
  const sets = Array.from({ length: press.sets }, (_, i) => ({ id: 'p' + i, exercise_id: press.lifts[0], performed_on: '2026-12-06', reps: press.reps, weight: 100, is_warmup: false }));
  const p = progress(hoist, run('2026-12-01'), sets, h);
  assert.equal(p.doorDone[5], '2026-12-06');
  assert.equal(progress(hoist, run('2026-12-01'), sets.map(s => ({ ...s, performed_on: '2026-12-05' })), h).doorDone[5], undefined);
});
