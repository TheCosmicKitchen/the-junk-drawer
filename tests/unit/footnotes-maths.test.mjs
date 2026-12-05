// Footnotes: distance, time, climb, splits, bests and what of a route may be drawn.
// Run: npm run test:unit. Tracks are made up, running east along the equator from 0,0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { haversine, profile, climb, stats, splits, pace, speed, guessSport, at, toColumns, fromColumns, KM, MILE } from '../../footnotes/core/track.js';
import { fastest, outingBests, standing, setWhen } from '../../footnotes/core/bests.js';
import { visible, placeAt } from '../../footnotes/core/privacy.js';

const M_PER_DEG = 6371008.8 * Math.PI / 180;
const T0 = Date.UTC(2026, 10, 1, 8);
// A point `x` metres east of 0,0 at `s` seconds.
const pt = (x, s, ele = null, hr = null) => ({ t: s == null ? null : T0 + s * 1000, lat: 0, lon: x / M_PER_DEG, ele, hr });
// Points every `step` metres at a steady `v` m/s.
const steady = (dist, v, step = 50, from = 0, t0 = 0) =>
  Array.from({ length: Math.round(dist / step) + 1 }, (_, i) => pt(from + i * step, t0 + i * step / v));
const close = (a, b, tol = 0.5) => assert.ok(Math.abs(a - b) <= tol, `${a} not within ${tol} of ${b}`);

test('distance is measured on the sphere', () => {
  close(haversine({ lat: 0, lon: 0 }, { lat: 0, lon: 1 }), 111195.1, 0.2);
  close(haversine({ lat: 60, lon: 0 }, { lat: 60, lon: 1 }), 55597.0, 0.5);   // a shade under half at 60° (great circle)
  assert.equal(haversine({ lat: 1, lon: 1 }, { lat: 1, lon: 1 }), 0);
});

test('a GPS jump adds no distance', () => {
  const p = [pt(0, 0), pt(10, 5), pt(5000, 10), pt(5010, 15)];   // 4990 m in 5 s
  const { d, t } = profile(p);
  close(d[3], 20);
  assert.deepEqual([...t], [0, 5, 10, 15]);
  assert.equal(profile([pt(0, null), pt(10, null)]).t, null);
});

test('moving time leaves out pauses and standing still; elapsed keeps them', () => {
  const run = [...steady(1000, 4), ...steady(1000, 4, 50, 1000, 250 + 120).slice(1)];   // a 2-minute gap at 1 km
  const s = stats(run, 'run');
  close(s.distance, 2000);
  close(s.elapsed, 620);
  close(s.moving, 487.5);   // the step across the gap is left out too
  const still = [pt(0, 0), pt(1, 10), pt(2, 20)];   // 0.1 m/s: not moving
  assert.equal(stats(still, 'walk').moving, 0);
  assert.equal(stats([pt(0, null), pt(100, null)], 'run').moving, null);
});

test('climb ignores noise and counts real rises', () => {
  assert.equal(climb([10, 11, 10, 9, 11, 10, 11, 9, 10]), 0);
  assert.equal(climb([0, 10, 5, 15]), 20);
  assert.equal(climb([10, 8, 12]), 4);          // counted from the low, not the start
  assert.equal(climb([0, 1, 2, 3, 4, 5]), 5);
  assert.equal(climb([null, 5, null, 9]), 4);
  assert.equal(climb([]), 0);
});

test('heart rate averages only where there is one', () => {
  const p = [pt(0, 0, 10, 120), pt(10, 5, 10, null), pt(20, 10, 10, 141)];
  const s = stats(p, 'run');
  assert.deepEqual([s.avgHr, s.maxHr], [131, 141]);
  assert.deepEqual([stats([pt(0, 0), pt(9, 5)], 'run').avgHr], [null]);
});

test('values between points are interpolated by distance', () => {
  const xs = [0, 100, 200], ys = [10, null, 30];
  assert.equal(at(xs, ys, 50), 15);   // across the point with no value
  assert.equal(at(xs, [null, null, null], 50), null);
  assert.equal(at(xs, [0, 10, 20], 150), 15);
  assert.equal(at(xs, [0, 10, 20], -5), 0);
  assert.equal(at(xs, [0, 10, 20], 999), 20);
});

test('splits fall every km or mile, with the part split at the end', () => {
  const p = steady(2500, 5).map((q, i) => ({ ...q, ele: i * 0.5 }));   // up 0.5 m per 50 m
  const km = splits(p, KM);
  assert.deepEqual(km.map(s => s.n), [1, 2, 3]);
  km.forEach((s, i) => { close(s.dist, [1000, 1000, 500][i]); close(s.time, [200, 200, 100][i]); close(s.rise, [10, 10, 5][i]); });
  const mi = splits(p, MILE);
  assert.equal(mi.length, 2);
  close(mi[0].time, MILE / 5);
  close(mi[1].dist, 2500 - MILE);
  assert.deepEqual(splits([pt(0, 0)], KM), []);
  assert.equal(splits(steady(1000, 5), KM).length, 1);   // no empty part split
  assert.equal(splits([pt(0, null), pt(1000, null)], KM)[0].time, null);
});

test('pace and speed', () => {
  assert.equal(pace(5000, 1500), 300);           // 5:00 /km
  close(pace(5000, 1500, MILE), 482.8);           // 8:03 /mi
  assert.equal(speed(20000, 3600), 20);
  assert.equal(pace(0, 100), null);
});

test('the sport is guessed from the usual moving speed', () => {
  assert.equal(guessSport(steady(1000, 1.4)), 'walk');    // 5 km/h
  assert.equal(guessSport(steady(1000, 3.3)), 'run');     // 12 km/h
  assert.equal(guessSport(steady(3000, 7)), 'ride');      // 25 km/h
});

test('columns go back to the same points', () => {
  const p = [pt(0, 0, 10.04, 120), pt(10, 5)];
  const back = fromColumns(toColumns(p));
  assert.equal(back[0].ele, 10);
  assert.equal(back[1].hr, null);
  close(back[1].lon * M_PER_DEG, 10, 0.1);
});

test('the fastest stretch can start between two points', () => {
  // 0-600 m slow (2 m/s), then 600-1800 m fast (10 m/s)
  const p = [pt(0, 0), pt(600, 300), pt(1200, 360), pt(1800, 420)];
  const f = fastest(profile(p), 1000);
  close(f.time, 100);                 // from 800 m (t 320) to 1800 m (t 420)
  assert.deepEqual([f.from, f.to], [1, 3]);
  assert.equal(fastest(profile(p), 5000), null);
  assert.equal(fastest(profile([pt(0, null), pt(2000, null)]), 1000), null);
});

test('an outing sets the bests its sport has, up to its length', () => {
  const p = steady(5200, 4);
  const b = outingBests(p, 'run');
  assert.deepEqual(Object.keys(b).sort(), ['1k', '1mi', '5k', 'longest'].sort());
  assert.equal(b['5k'].time, 1250);
  assert.equal(b.longest.dist, 5200);
  assert.deepEqual(Object.keys(outingBests(steady(12000, 8), 'ride')), ['10k', 'longest']);
  assert.deepEqual(Object.keys(outingBests(steady(3000, 1.4), 'walk')), ['longest']);
});

const o = (id, start, sport, bests) => ({ id, start, sport, bests });
const LOG = [
  o('a', '2026-01-10T08:00:00Z', 'run', { '5k': { time: 1500 }, longest: { dist: 6000 } }),
  o('b', '2026-03-01T08:00:00Z', 'run', { '5k': { time: 1450 }, longest: { dist: 5000 } }),
  o('c', '2026-06-01T08:00:00Z', 'run', { '5k': { time: 1450 }, longest: { dist: 8000 }, climb: { rise: 90 } }),
  o('d', '2025-12-01T08:00:00Z', 'ride', { longest: { dist: 40000 } }),
];

test('standing bests: the best value, the earliest outing on a tie, and per year', () => {
  const all = standing(LOG);
  assert.equal(all.run['5k'].id, 'b');
  assert.equal(all.run.longest.id, 'c');
  assert.equal(all.run.climb.rise, 90);
  assert.equal(all.ride.longest.id, 'd');
  const year = standing(LOG, '2026-01-01');
  assert.equal(year.ride, undefined);
  assert.equal(standing(LOG, '2026-04-01').run['5k'].id, 'c');
});

test('each outing knows which bests it set at the time', () => {
  const set = setWhen(LOG);
  assert.deepEqual(set.get('a'), ['5k', 'longest']);
  assert.deepEqual(set.get('b'), ['5k']);
  assert.deepEqual(set.get('c'), ['longest', 'climb']);   // a tie isn't a new best
  assert.deepEqual(set.get('d'), ['longest']);
});

test('the ends of a route are hidden', () => {
  const p = steady(2000, 4);
  const [piece, ...rest] = visible(p, { ends: 300 });
  assert.equal(rest.length, 0);
  close(piece[0].lon * M_PER_DEG, 300, 0.1);
  close(piece.at(-1).lon * M_PER_DEG, 1700, 0.1);
  assert.equal(visible(p, { ends: 0 })[0].length, p.length);
  assert.deepEqual(visible(steady(500, 4), { ends: 300 }), []);   // nothing left to draw
});

test('a marked place blanks the route near it and splits the line', () => {
  const p = steady(4000, 4);
  const place = { lat: 0, lon: 2000 / M_PER_DEG, r: 500 };
  const pieces = visible(p, { ends: 0, places: [place] });
  assert.equal(pieces.length, 2);
  assert.ok(pieces[0].at(-1).lon * M_PER_DEG < 1500 + 1);
  assert.ok(pieces[1][0].lon * M_PER_DEG > 2500 - 1);
  const mark = placeAt({ lat: 0.123456, lon: -0.987654 });
  assert.deepEqual(mark, { lat: 0.1235, lon: -0.9877, r: 500 });
});
