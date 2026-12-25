// The weight a routine step suggests (core/suggest.js). ✓ logs it in one tap, so each way it used to be
// wrong is pinned down here. Made-up lifts only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { suggest, longestGap, countsBody } from '../../lift/core/suggest.js';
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
  assert.equal(g.weight, 120); assert.equal(g.why, 'deload week: 60% of 200');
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
  assert.equal(ask(step(3, 5, 'percent_1rm', 75), sets(3, 3, 135, 20)).weight, 140, 'only high reps: counted as 12');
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

test('an older day only counts while it still says how strong you are', () => {
  const plus = (reps, list, o) => ask(step(3, reps, 'progress', 5), list, o);
  // Last time was a try at the next weight that came up short.
  const short = plus(5, sets(7, 3, 195, 5).concat(sets(3, 3, 200, 2)));
  assert.equal(short.weight, 182.5); assert.equal(short.why, 'from your last 2 × 200');
  assert.ok(plus(8, sets(7, 3, 100, 8).concat(sets(3, 3, 105, 5))).weight <= 100);
  assert.ok(plus(8, sets(9, 3, 100, 8).concat(sets(6, 3, 105, 5), sets(3, 3, 105, 5))).weight <= 100);
  // You've got a lot weaker, or stronger, since.
  assert.equal(ask(step(3, 5), sets(29, 3, 225, 5).concat(sets(3, 3, 150, 8))).weight, 162.5);
  assert.equal(ask(step(3, 5), sets(29, 3, 135, 5).concat(sets(3, 3, 165, 8))).weight, 177.5);
  // From before a break: the comeback session is what counts.
  const back = plus(3, sets(28, 5, 200, 3).concat(sets(26, 3, 165, 10), sets(4, 3, 147.5, 10)), { days: [ago(28), ago(26), ago(4), ago(2)] });
  assert.equal(back.weight, 177.5);
});

test('light weights never round down to nothing', () => {
  assert.equal(ask(step(3, 12), sets(3, 3, 2, 12, { unit: 'kg' }), { plan: { week: 6, pct: 50, factor: 1, name: 'build' } }).weight, 1.25);
  assert.equal(ask(step(3, 12), sets(3, 3, 1, 12, { unit: 'kg' }), { plan: { week: 4, pct: null, factor: 0.6, name: 'deload' } }).weight > 0, true);
});

test('the reason always fits the number', () => {
  const off = [ago(30), ago(28)];
  const same = ask(step(3, 10, 'percent_1rm', 50), sets(28, 3, 10, 10), { days: off });
  assert.equal(same.weight, 5); assert.doesNotMatch(same.why, /lighter/);
  const light = ask(step(3, 5, 'progress', 5), sets(3, 3, 200, 5), { plan: { week: 4, pct: null, factor: 0.6, name: 'deload' } });
  assert.equal(light.weight, 120); assert.equal(light.why, 'deload week: 60% of 200');
  assert.match(ask(step(3, 5, 'percent_1rm', 75), [], { older: true }).why, /isn’t on this phone/);
  assert.equal(ask(step(3, 10, 'percent_1rm', 75), sets(3, 3, 0, 10)).weight, 0);
});
