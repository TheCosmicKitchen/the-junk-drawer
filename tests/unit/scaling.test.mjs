// Work that runs over your whole history has to grow in step with it. Each function here runs on a
// history and on one 4× as big; the bigger one may take about 4× as long (under 10×), not 16×. Comparing two
// runs on the same machine keeps this steady on a slow CI box as well as a fast laptop. (Counting
// PRs once compared every best with every other: half a second of each open on a phone.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../../lift/core/logic.js';
import { buildAffinity, suggestNext } from '../../lift/core/affinity.js';

const rng = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const day = (rnd, span) => new Date(Date.UTC(2023, 0, 1) + Math.floor(rnd() * span) * 864e5).toISOString().slice(0, 10);

// Best of five runs each, at n and 4n; fails when 4n costs more than `limit` times n (in step is
// about 4×, a loop over the history inside a loop over it about 16×). A busy machine only ever makes
// one measurement look worse, so it's measured up to three times and passes on any good one.
function growsInStep(name, make, run, n, limit = 10) {
  const time = size => { const input = make(size); let best = Infinity; for (let i = 0; i < 5; i++) { const t = performance.now(); run(input); best = Math.min(best, performance.now() - t); } return best; };
  time(Math.max(10, n / 8));   // warm up the JIT
  let seen = '';
  for (let tries = 0; tries < 3; tries++) {
    const small = time(n), big = time(n * 4), ratio = big / Math.max(small, 0.05);
    if (ratio < limit) return;
    seen += (seen ? ', ' : '') + ratio.toFixed(1) + '× (' + small.toFixed(1) + ' → ' + big.toFixed(1) + ' ms)';
  }
  assert.fail(name + ': 4× the history took ' + seen + ' as long');
}

// Bests: about 25 per lift, so more history means more lifts as well as more bests per lift.
const bests = n => { const r = rng(7); return Array.from({ length: n }, () => ({ exercise_id: 'e' + Math.floor(r() * n / 25), unit: r() < 0.8 ? 'lb' : 'kg', reps: 1 + Math.floor(r() * 15), heaviest: String(20 + Math.floor(r() * 300)), first_lifted_on: day(r, 1400) })); };
// Sets: eight lifts a day from a pool of 60, four sets each.
const sets = n => { const r = rng(11), out = []; for (let i = 0; out.length < n; i++) { const d = day(r, Math.ceil(n / 32)); for (let k = 0; k < 8 && out.length < n; k++) { const ex = 'e' + Math.floor(r() * 60); for (let s = 0; s < 4; s++) out.push({ id: 's' + out.length, exercise_id: ex, performed_on: d, logged_at: d + 'T10:' + String(k * 4 + s).padStart(2, '0') + ':00Z', weight: 50 + Math.floor(r() * 200), reps: 1 + Math.floor(r() * 12), unit: 'lb' }); } } return out; };

test('counting PRs the crown’s way grows in step with your bests', () => {
  growsInStep('crownPrs', bests, rows => L.crownPrs(rows.slice()), 2000);   // a fresh array: crownPrs keeps its answer per array
});
test('PR sets in a window grow in step with your sets', () => {
  growsInStep('prSets', sets, s => L.prSets(s), 12000);
});
test('learning which lift comes next grows in step with your sets', () => {
  growsInStep('buildAffinity', sets, s => suggestNext(buildAffinity(s, '2030-01-01'), ['e1']), 12000);
});
