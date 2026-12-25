// The weight a routine step suggests (core/suggest.js). ✓ logs it in one tap, so each way it used to be
// wrong is pinned down here. Made-up lifts only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { suggest, slipIn, longestGap, countsBody } from '../../lift/core/suggest.js';
import { addDays } from '../../lift/core/logic.js';

const T = '2026-06-15', ago = n => addDays(T, -n);
let n = 0;
const sets = (back, count, weight, reps, more = {}) => Array.from({ length: count }, () => ({ id: 's' + n++, performed_on: ago(back), weight, reps, unit: 'lb', is_warmup: false, ...more }));
const step = (s, reps, load_mode = 'last', load_value = 0, unit = 'lb') => ({ sets: s, reps, load_mode, load_value, unit });
// Trained every other day right up to today, unless `days` says otherwise.
const steady = Array.from({ length: 200 }, (_, i) => ago(i * 2 + 1));
const ask = (it, list, o = {}) => suggest(it, { field: 'reps', target: it.reps, sets: list, today: T, unit: 'lb', days: steady, own: true, ...o });

test('your last weight, turned into the reps asked for', () => {
  assert.equal(ask(step(3, 5), sets(3, 3, 200, 5)).weight, 200);
  const g = ask(step(3, 8), sets(3, 3, 200, 5));
  assert.equal(g.weight, 182.5); assert.equal(g.why, 'from your last 5 × 200');
  assert.equal(ask(step(3, 5), []).weight, null);
  assert.match(ask(step(3, 5), []).why, /first time/);
});

test('+5 when every rep was hit, the same again when not', () => {
  assert.equal(ask(step(3, 5, 'progress', 5), sets(3, 3, 200, 5)).weight, 205);
  assert.equal(ask(step(3, 5, 'progress', 5), sets(3, 2, 200, 5).concat(sets(3, 1, 200, 3))).weight, 200);
  assert.equal(ask(step(3, 5, 'progress', 5), sets(0, 3, 210, 5).concat(sets(3, 3, 200, 5))).weight, 205, 'today doesn’t move the target');
});

test('a step in lb on a lift logged in kg adds a kg step, and the other way round', () => {
  assert.equal(ask(step(3, 5, 'progress', 5, 'lb'), sets(3, 3, 60, 5, { unit: 'kg' })).weight, 62.5);
  assert.equal(ask(step(3, 5, 'progress', 2.5, 'kg'), sets(3, 3, 100, 5)).weight, 105);
});

test('older than four months: the last day you did it, never your best ever', () => {
  const g = ask(step(3, 5), sets(130, 3, 185, 5), { older: true });
  assert.equal(g.weight, 185);
  const none = ask(step(3, 5), [], { older: true });
  assert.equal(none.weight, null); assert.match(none.why, /isn’t on this phone/);
});

test('three weeks without the lift, still training: the same weight, nothing added', () => {
  assert.equal(ask(step(3, 5, 'progress', 5), sets(20, 3, 200, 5)).weight, 205);
  const g = ask(step(3, 5, 'progress', 5), sets(35, 3, 200, 5));
  assert.equal(g.weight, 200); assert.equal(g.why, 'same as last time, 5 weeks ago');
  assert.equal(ask(step(3, 5), sets(35, 3, 200, 5)).weight, 200);
});

test('three weeks without any training: a tenth lighter, until you’ve done the lift again', () => {
  const off = Array.from({ length: 50 }, (_, i) => ago(28 + i * 2));
  const g = ask(step(3, 5, 'progress', 5), sets(28, 3, 200, 5), { days: off });
  assert.equal(g.weight, 180); assert.equal(g.why, 'lighter after 4 weeks off (last: 200 × 5)');
  assert.equal(ask(step(3, 5), sets(28, 3, 200, 5), { days: off.concat(ago(4), ago(2)) }).weight, 180, 'second week back, first time on this lift');
  assert.equal(ask(step(3, 5, 'progress', 5), sets(28, 3, 200, 5).concat(sets(3, 3, 180, 5)), { days: off.concat(ago(3)) }).weight, 185, 'and builds from there');
  assert.equal(ask(step(3, 10), sets(28, 3, 5, 10), { days: off }).weight, 5, 'no smaller dumbbell to go down to');
  assert.equal(ask(step(3, 10), sets(28, 3, 0, 10), { days: off }).weight, 0);
  assert.equal(ask(step(3, 10), sets(28, 3, -40, 10), { days: off }).weight, -40, 'help isn’t taken away');
});

test('another workout’s rep range doesn’t undo this one', () => {
  const list = sets(7, 5, 200, 3).concat(sets(4, 3, 165, 10));
  assert.equal(ask(step(5, 3, 'progress', 5), list).weight, 205);
  assert.equal(ask(step(3, 10, 'progress', 5), list).weight, 170);
  assert.equal(ask(step(5, 3), sets(60, 5, 200, 3).concat(sets(4, 3, 165, 10))).weight, 200, 'too long ago: worked out from the last day (165 × 10 is about 220, so 200 for 3)');
  assert.equal(ask(step(3, 5), sets(3, 1, 225, 1).concat(sets(3, 3, 185, 5))).weight, 185, 'a heavy single before your fives');
});

test('a plan’s light week: lighter once, and never the place to start from', () => {
  const light = d => d >= ago(7) && d <= ago(1), plan = { week: 4, pct: null, factor: 0.6, name: 'deload' };
  const heavy = sets(10, 3, 200, 5), all = heavy.concat(sets(5, 3, 120, 5), sets(3, 3, 120, 5));
  const g = ask(step(3, 5), all, { light, plan });
  assert.equal(g.weight, 120); assert.equal(g.why, 'deload week: 60% of your last');
  assert.equal(ask(step(3, 5), all, { light }).weight, 200, 'the week after');
  assert.equal(ask(step(3, 5, 'progress', 5), all, { light }).weight, 205);
  assert.equal(ask(step(3, 5), sets(3, 3, 120, 5), { light, plan }).weight, 120, 'only ever done light: not lightened twice');
  const off = [ago(40), ago(38)];
  assert.equal(ask(step(3, 5), sets(38, 3, 200, 5), { plan, days: off }).weight, 120, 'back from a break in a light week: the lighter of the two');
});

test('a percent is of what you’ve done lately, and never more than the reps allow', () => {
  const list = sets(400, 3, 300, 5).concat(sets(7, 3, 185, 5));   // about 216 for one
  const g = ask(step(3, 5, 'percent_1rm', 75), list);
  assert.equal(g.weight, 160); assert.equal(g.why, '75% of your best lately');
  const plan = pct => ({ week: 8, pct, factor: 1, name: 'push' });
  const top = ask(step(3, 8), sets(3, 3, 200, 5), { plan: plan(92.5) });   // 233: 8 reps is about 184
  assert.equal(top.weight, 185); assert.match(top.why, /^week 8: about the most for 8 reps \(92\.5% would be too heavy\)/);
  assert.equal(ask(step(3, 3), sets(3, 3, 200, 5), { plan: plan(90) }).weight, 210);
  assert.equal(ask(step(1, 1), sets(3, 3, 200, 5), { plan: plan(100) }).weight, 235);
  assert.equal(ask(step(3, 5, 'percent_1rm', 75), []).weight, null);
  assert.equal(ask(step(3, 5), sets(3, 3, 20, 20), { plan: plan(75) }).weight > 0, true, 'no estimate from 20 reps: your last instead');
});

test('one slipped number doesn’t set the next weight', () => {
  const kg = { unit: 'kg' }, base = [21, 14, 7].flatMap(d => sets(d, 3, 60, 5, kg)), typo = sets(7, 1, 90, 5, kg);
  const g = ask(step(3, 5, 'last', 0, 'kg'), base.concat(typo));
  assert.equal(g.weight, 60); assert.equal(g.why, 'your last (90 × 5 looks like a typo)');
  assert.equal(ask(step(3, 5, 'percent_1rm', 75, 'kg'), base.concat(sets(40, 1, 90, 5, kg), sets(50, 3, 60, 5, kg), sets(55, 3, 60, 5, kg))).weight, 52.5);
  assert.equal(slipIn(base.concat(typo, typo.map(s => ({ ...s })))), null, 'done twice: that’s your weight');
  const jump = sets(9, 3, 45, 10).concat(sets(6, 3, 45, 10), sets(3, 1, 95, 5));
  assert.equal(slipIn(jump).weight, 95, 'a real leap looks the same the first time');
  assert.equal(slipIn(jump.concat(sets(1, 1, 95, 5))), null, 'and counts from the second');
});

test('real jumps aren’t slips', () => {
  assert.equal(slipIn(sets(7, 3, 45, 10).concat(sets(7, 1, 135, 5))), null, 'finding your weight on the first day');
  assert.equal(slipIn([21, 14, 7].flatMap(d => sets(d, 3, 20, 10)).concat(sets(3, 1, 30, 10))), null, 'the next dumbbell but one');
  assert.equal(slipIn([21, 14, 7].flatMap(d => sets(d, 3, 200, 5)).concat(sets(3, 1, 275, 1))), null, 'a heavy single');
  assert.equal(slipIn([21, 14, 7].flatMap(d => sets(d, 3, 0, 10)).concat(sets(3, 1, 45, 5))), null, 'the first time with weight on');
});

test('a set weight is for the person who set it', () => {
  assert.equal(ask(step(3, 5, 'fixed', 100), sets(3, 3, 185, 5)).weight, 100);
  assert.equal(ask(step(3, 5, 'fixed', 100), sets(3, 3, 185, 5), { own: false }).weight, 185);
});

test('holds and carries keep their last weight', () => {
  const carry = sets(3, 2, 60, null, { distance_m: 36 });
  const g = suggest({ sets: 2, load_mode: 'last', load_value: 0, unit: 'lb' }, { field: 'distance_m', target: 36, sets: carry, today: T, unit: 'lb', days: steady });
  assert.equal(g.weight, 60); assert.equal(g.reps, null);
});

test('warm-ups and deleted sets don’t count', () => {
  assert.equal(ask(step(3, 5), sets(3, 3, 185, 5).concat(sets(3, 1, 225, 5, { deleted_at: 'x' }), sets(1, 1, 45, 10, { is_warmup: true }))).weight, 185);
});

test('bodyweight counts for a lift you do with your own body, unless you loaded it and didn’t count it', () => {
  assert.equal(countsBody(0, null, true), true);
  assert.equal(countsBody(0, { count_bodyweight: false }, true), true);
  assert.equal(countsBody(25, { count_bodyweight: true }, true), true);
  assert.equal(countsBody(25, { count_bodyweight: false }, true), false);
  assert.equal(countsBody(0, null, false), false);
});

test('the longest break between two days', () => {
  assert.equal(longestGap([ago(30), ago(28), ago(3)], ago(30), T), 25);
  assert.equal(longestGap([], ago(30), T), 30);
  assert.equal(longestGap([ago(40)], T, T), 0);
});
