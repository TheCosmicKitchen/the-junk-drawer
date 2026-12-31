// CalorieGallery's pure logic. Run: npm run test:unit
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayKey, addDays, dayTotals, scaleFood, foodFromRow, matches, searchFoods, weekAverage, mergeById, cleanEntry,
  oldestKept, keptDays, KEEP_DAYS } from '../../calorie-gallery/logic.js';

test('days roll at local midnight and step across months and daylight saving', () => {
  assert.equal(dayKey(new Date(2026, 10, 1, 23, 59)), '2026-11-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(addDays('2026-11-01', 1), '2026-11-02');   // US clocks change that night
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});

test('the log keeps a rolling 30 days', () => {
  assert.equal(KEEP_DAYS, 30);
  assert.equal(oldestKept('2026-12-02'), '2026-11-03');
  const days = keptDays('2026-12-02');
  assert.equal(days.length, 30);
  assert.equal(days[0], '2026-12-02');
  assert.equal(days.at(-1), oldestKept('2026-12-02'));
});

test('totals skip deleted entries and count macros only where given', () => {
  const t = dayTotals([{ kcal: 300, p: 10 }, { kcal: 200.4 }, { kcal: 999, deleted: true }]);
  assert.deepEqual(t, { kcal: 500, p: 10, f: 0, c: 0, count: 2 });
});

test('a per-100 g food scales to the grams eaten', () => {
  const banana = foodFromRow(['Bananas, raw', 89, 1.1, 0.3, 22.8, [['1 medium', 118]], 173944]);
  assert.equal(banana.id, 'usda:173944');
  assert.deepEqual(banana.portions, [{ label: '1 medium', grams: 118 }]);
  assert.deepEqual(scaleFood(banana, 118), { kcal: 105, p: 1.3, f: 0.4, c: 26.9 });
});

test('search matches word starts, puts your foods first, then plain names', () => {
  assert.ok(matches('chick brea', 'Chicken, breast, meat only, roasted'));
  assert.ok(!matches('breast chicken x', 'Chicken, breast'));
  const usda = [['Chicken, thigh, roasted', 209, 0, 0, 0, [], 1], ['Chicken, breast, roasted', 165, 0, 0, 0, [], 2],
    ['Soup, chicken noodle', 60, 0, 0, 0, [], 3]].map(foodFromRow);
  const mine = [{ id: 'mine:1', name: 'Chicken wrap', kcal: 450, uses: 3 }];
  const names = searchFoods('chicken', { mine, usda }).map(h => h.food.name);
  assert.equal(names[0], 'Chicken wrap');
  assert.equal(names.at(-1), 'Soup, chicken noodle');   // the name doesn't start with "chicken"
  assert.deepEqual(searchFoods('', { mine, usda }), []);
});

test('the 7-day average counts only days with something logged', () => {
  const totals = { '2026-12-02': { kcal: 2000, count: 3 }, '2026-12-01': { kcal: 1000, count: 1 }, '2026-11-20': { kcal: 9999, count: 1 } };
  assert.equal(weekAverage(totals, '2026-12-02'), 1500);
  assert.equal(weekAverage({}, '2026-12-02'), null);
});

test('import merges by id, and the newer copy wins', () => {
  const m = mergeById([{ id: 'a', at: 5, kcal: 1 }, { id: 'b', at: 5, kcal: 1 }], [{ id: 'a', at: 9, kcal: 2 }, { id: 'b', at: 1, kcal: 3 }, { id: 'c', at: 1, kcal: 4 }]);
  assert.equal(m.added, 1);
  assert.equal(m.updated, 1);
  assert.deepEqual(m.rows.map(r => r.kcal).sort(), [1, 2, 4]);
});

test('imported entries are checked: known fields only, sane numbers', () => {
  assert.equal(cleanEntry({ id: 'x', day: 'nope', kcal: 1 }), null);
  assert.equal(cleanEntry({ id: 'x', day: '2026-12-01', kcal: -5 }), null);
  const e = cleanEntry({ id: 'x', day: '2026-12-01', kcal: '250', p: 'junk', c: 30, evil: '<script>', name: 'Toast' });
  assert.deepEqual(e, { id: 'x', day: '2026-12-01', at: 0, name: 'Toast', kcal: 250, source: 'quick', c: 30 });
});

test('a meal name splits into matched emoji, two-word foods first', async () => {
  const { emojiFor } = await import('../../calorie-gallery/logic.js');
  assert.deepEqual(emojiFor('Oatmeal with banana'), ['🥣', '🍌']);
  assert.deepEqual(emojiFor('Peanut butter toast'), ['🥜', '🍞']);
  assert.deepEqual(emojiFor('Salmon, potatoes, broccoli'), ['🐟', '🥔', '🥦']);
  assert.deepEqual(emojiFor('Strawberries, raw'), ['🍓']);
  assert.deepEqual(emojiFor('Lunch'), ['🍽️']);
  assert.equal(emojiFor('Chicken rice bowl with egg and cheese', 3).length, 3);
});

test('barcodes need the right length and check digit', async () => {
  const { validBarcode } = await import('../../calorie-gallery/logic.js');
  assert.ok(validBarcode('3017620422003'));    // EAN-13 (Nutella)
  assert.ok(validBarcode('036000291452'));     // UPC-A
  assert.ok(validBarcode('96385074'));         // EAN-8
  assert.ok(!validBarcode('3017620422004'));   // wrong check digit
  assert.ok(!validBarcode('1234'));
  assert.ok(!validBarcode('30176204220a3'));
});

test('an Open Food Facts product becomes a per-100 g food', async () => {
  const { foodFromOff } = await import('../../calorie-gallery/logic.js');
  const f = foodFromOff({ product: { product_name: 'Nutella', brands: 'Ferrero, Nutella', serving_size: '15 g', serving_quantity: 15,
    nutriments: { 'energy-kcal_100g': 539, proteins_100g: 6.3, fat_100g: 30.9, carbohydrates_100g: 57.5 } } }, '3017620422003');
  assert.equal(f.name, 'Nutella (Ferrero)');
  assert.equal(f.id, 'off:3017620422003');
  assert.deepEqual([f.kcal, f.p, f.f, f.c], [539, 6.3, 30.9, 57.5]);
  assert.deepEqual(f.portions, [{ label: '15 g', grams: 15 }]);
  // Brand already in the name isn't repeated; kJ is converted when kcal is missing.
  const g = foodFromOff({ product: { product_name: 'Nutella spread', brands: 'Nutella', nutriments: { energy_100g: 2252 } } }, '1');
  assert.equal(g.name, 'Nutella spread');
  assert.equal(g.kcal, 538);
  assert.equal(foodFromOff({ product: { product_name: 'Water', nutriments: {} } }, '2'), null);
  assert.equal(foodFromOff({}, '3'), null);
});

test('search ranks plain foods over brands, powders and partial words', async () => {
  const { searchFoods, foodFromRow } = await import('../../calorie-gallery/logic.js');
  const usda = [["APPLEBEE'S, chili", 0], ['Apples, raw, with skin', 0], ['Eggnog', 0], ['Egg, whole, raw, fresh', 0],
    ['Bananas, dehydrated, or banana powder', 0], ['Bananas, raw', 0], ['Rice flour, brown', 0], ['Rice, white, long-grain, regular, cooked', 0]]
    .map(([n], i) => foodFromRow([n, 100, 0, 0, 0, [], i]));
  const top = q => searchFoods(q, { usda })[0].food.name;
  assert.equal(top('apple'), 'Apples, raw, with skin');
  assert.equal(top('egg'), 'Egg, whole, raw, fresh');
  assert.equal(top('banana'), 'Bananas, raw');
  assert.equal(top('rice'), 'Rice, white, long-grain, regular, cooked');
});

test('copying an entry keeps what was eaten, not its id, day, time or photo', async () => {
  const { copyEntry } = await import('../../calorie-gallery/logic.js');
  const e = { id: 'a', day: '2026-12-01', at: 1, name: 'Toast', kcal: 200, p: 6, f: 2, c: 38, grams: 60, portion: '2 slices', source: 'usda:1', photoId: 'ph', deleted: true };
  assert.deepEqual(copyEntry(e, { id: 'b', day: '2026-12-03', at: 9 }),
    { id: 'b', day: '2026-12-03', at: 9, name: 'Toast', kcal: 200, p: 6, f: 2, c: 38, grams: 60, portion: '2 slices', source: 'usda:1' });
});

test('a saved meal totals its items and logs them back in order', async () => {
  const { mealFromEntries, entriesFromMeal, mealName } = await import('../../calorie-gallery/logic.js');
  const m = mealFromEntries('Usual', [{ name: 'Oats', kcal: 300, p: 10, at: 5 }, { name: 'Coffee', kcal: 5, at: 6 }, { name: 'Gone', kcal: 999, deleted: true }], { id: 'mine:m', now: 1 });
  assert.equal(m.kind, 'meal');
  assert.equal(m.kcal, 305);
  assert.equal(m.p, 10);
  assert.equal(m.serving, '2 items');
  const es = entriesFromMeal(m, { day: '2026-12-03', at: 100 });
  assert.deepEqual(es.map(e => [e.name, e.day, e.at]), [['Oats', '2026-12-03', 100], ['Coffee', '2026-12-03', 101]]);
  assert.notEqual(es[0].id, es[1].id);
  assert.equal(mealName(new Date(2026, 11, 3, 8).getTime()), 'Breakfast');
  assert.equal(mealName(new Date(2026, 11, 3, 13).getTime()), 'Lunch');
  assert.equal(mealName(new Date(2026, 11, 3, 19).getTime()), 'Dinner');
  assert.equal(mealName(new Date(2026, 11, 3, 23).getTime()), 'Snack');
});

test('recent items: the last week, newest first, one per name and calories', async () => {
  const { recentItems } = await import('../../calorie-gallery/logic.js');
  const es = [{ name: 'Oats', kcal: 300, day: '2026-12-03', at: 3 }, { name: 'oats', kcal: 300, day: '2026-12-02', at: 2 },
    { name: 'Oats', kcal: 450, day: '2026-12-02', at: 1 }, { name: 'Old', kcal: 1, day: '2026-11-20', at: 0 }, { name: 'Del', kcal: 1, day: '2026-12-03', at: 9, deleted: true }];
  assert.deepEqual(recentItems(es, '2026-12-03').map(e => e.kcal), [300, 450]);
});

test('imported meals keep only clean items', async () => {
  const { cleanFood } = await import('../../calorie-gallery/logic.js');
  const m = cleanFood({ id: 'mine:1', kind: 'meal', name: 'Lunch', kcal: 500, items: [{ name: 'Wrap', kcal: 450, evil: '<x>' }, { name: 'Bad', kcal: -1 }] });
  assert.deepEqual(m.items, [{ name: 'Wrap', kcal: 450, source: 'quick' }]);
  assert.equal(cleanFood({ id: 'mine:2', kind: 'meal', name: 'Empty', kcal: 0, items: [] }), null);
  assert.equal(cleanFood({ id: 3, name: 'x', kcal: 1 }), null);
});

test('rings fill toward a target and say what is left or over, never below zero', async () => {
  const { ring } = await import('../../calorie-gallery/logic.js');
  assert.deepEqual(ring(1100, 2000), { frac: 0.55, over: false, left: 900 });
  assert.deepEqual(ring(2140, 1800), { frac: 1, over: true, left: 340 });
  assert.deepEqual(ring(-5, 100), { frac: 0, over: false, left: 100 });
  assert.equal(ring(50, 0), null);
});

import { prepOf, variants, parseAmount } from '../../calorie-gallery/logic.js';

test('prepOf says dry for raw beans, grains and pasta, raw for everything else', () => {
  assert.equal(prepOf('Chickpeas (garbanzo beans, bengal gram), mature seeds, raw').key, 'dry');
  assert.equal(prepOf('Rice, white, long-grain, regular, raw, enriched').label, 'Dry, uncooked');
  assert.equal(prepOf('Bananas, raw').key, 'raw');
  assert.equal(prepOf('Chicken, broilers or fryers, breast, meat only, cooked, roasted').key, 'cooked');
  assert.equal(prepOf('Chickpeas, mature seeds, canned, drained solids').key, 'canned');
  assert.equal(prepOf('Bread, oatmeal'), null);
});

test('variants finds the same food dry, cooked and canned', () => {
  const f = (id, name, kcal) => ({ id, name, kcal, p: 0, f: 0, c: 0, portions: [] });
  const raw = f('1', 'Chickpeas, mature seeds, raw', 378);
  const all = [raw, f('2', 'Chickpeas, mature seeds, cooked, boiled, without salt', 164),
    f('3', 'Chickpeas, mature seeds, cooked, boiled, with salt', 164), f('4', 'Chickpeas, mature seeds, canned, drained solids', 139),
    f('5', 'Chickpea flour (besan)', 387), f('6', 'Bananas, raw', 89)];
  const v = variants(raw, all);
  assert.deepEqual(v.map(x => [x.key, x.food.id]), [['dry', '1'], ['cooked', '3'], ['canned', '4']]);
  assert.deepEqual(variants(all[5], all), []);   // nothing to switch to
});

test('parseAmount reads decimals and fractions', () => {
  assert.equal(parseAmount('1.5'), 1.5);
  assert.equal(parseAmount('1/2'), 0.5);
  assert.equal(parseAmount('1 1/2'), 1.5);
  assert.equal(parseAmount('¾'), 0.75);
  assert.equal(parseAmount('2,5'), 2.5);
  assert.ok(Number.isNaN(parseAmount('lots')));
  assert.ok(Number.isNaN(parseAmount('1/0')));
});

test('search puts cooked beans and grains before the dry weight', () => {
  const f = (id, name) => ({ id, name, kcal: 1, p: 0, f: 0, c: 0, portions: [] });
  const usda = [f('1', 'Lentils, raw'), f('2', 'Lentils, mature seeds, cooked, boiled, without salt'),
    f('3', 'Rice, brown, parboiled, cooked, UNCLE BENS'), f('4', 'Rice, brown, long-grain, cooked')];
  assert.equal(searchFoods('lentils', { usda })[0].food.id, '2');
  assert.equal(searchFoods('brown rice', { usda })[0].food.id, '4');
});

import { scanFresh, SCAN_DAYS } from '../../calorie-gallery/logic.js';

test('a cached barcode lookup is reused for a week, then looked up again', () => {
  const now = Date.UTC(2026, 11, 10);
  assert.equal(SCAN_DAYS, 7);
  assert.equal(scanFresh({ food: null, at: now - 6.9 * 864e5, v: 2 }, now), true);
  assert.equal(scanFresh({ food: {}, at: now - 7 * 864e5, v: 2 }, now), false);
  assert.equal(scanFresh({ food: {} }, now), false);   // saved before scans had a date
  assert.equal(scanFresh(undefined, now), false);
});

test('fresh and sprouted things are raw, not dry, and the switcher only pairs the same food', () => {
  assert.equal(prepOf('Beans, snap, green, raw').key, 'raw');
  assert.equal(prepOf('Lentils, sprouted, raw').key, 'raw');
  assert.equal(prepOf('Squash, winter, spaghetti, raw').key, 'raw');
  const f = (id, name) => ({ id, name, kcal: 1, p: 0, f: 0, c: 0, portions: [] });
  const raw = f('1', 'Lentils, raw');
  const all = [raw, f('2', 'Lentils, sprouted, raw'), f('3', 'Lentils, mature seeds, cooked, boiled, without salt'), f('4', 'Lentils, sprouted, cooked, stir-fried')];
  assert.deepEqual(variants(raw, all).map(v => [v.key, v.food.id]), [['dry', '1'], ['cooked', '3']]);
});

import { foodFromOff as offFood } from '../../calorie-gallery/logic.js';

test('scans use per-serving or as-prepared numbers when a product has no plain per-100 g ones', () => {
  // Kraft mac & cheese (0021000658831) as Open Food Facts had it on 2026-12-03: only "prepared" values.
  const kraft = { product: { product_name: 'mac & cheese', brands: 'Kraft', serving_size: '1 serving (62 g)', serving_quantity: 62,
    nutriments: { 'energy-kcal_prepared_100g': 564.516, 'energy-kcal_prepared_serving': 350, proteins_prepared_100g: 16.129,
      fat_prepared_100g: 1.613, carbohydrates_prepared_100g: 80.645 } } };
  const f = offFood(kraft, '0021000658831');
  assert.equal(f.name, 'mac & cheese (Kraft), prepared');
  assert.equal(f.kcal, 565);
  assert.equal(scaleFood(f, 62).kcal, 350);   // one serving, as on the box
  assert.deepEqual([f.p, f.f, f.c], [16.1, 1.6, 80.6]);
  // Per serving only: scaled up to 100 g from the serving weight.
  const bar = { product: { product_name: 'Bar', serving_quantity: 40, nutriments: { 'energy-kcal_serving': 200, proteins_serving: 20, fat_serving: 8, carbohydrates_serving: 16 } } };
  const b = offFood(bar, '123');
  assert.deepEqual([b.kcal, b.p, b.f, b.c], [500, 50, 20, 40]);
  // Per serving with no serving weight can't be scaled, so it still falls back to Quick add.
  assert.equal(offFood({ product: { product_name: 'X', nutriments: { 'energy-kcal_serving': 200 } } }, '1'), null);
});

import { SCAN_V } from '../../calorie-gallery/logic.js';

test('scan answers saved by an older version are looked up again', () => {
  const now = Date.UTC(2026, 11, 10);
  assert.equal(scanFresh({ food: null, at: now - 864e5 }, now), false);              // saved before versions
  assert.equal(scanFresh({ food: null, at: now - 864e5, v: SCAN_V }, now), true);
});

import { numbersLine, migrateShow, shown } from '../../calorie-gallery/logic.js';

test('numbers can be hidden one by one, and the old macros switch carries over', () => {
  const n = { kcal: 1234.4, p: 9.04, c: 58, f: 5 };
  assert.equal(numbersLine(n, {}), '1,234 kcal \u00b7 P 9 \u00b7 C 58 \u00b7 F 5');
  assert.equal(numbersLine(n, { showKcal: false }), 'P 9 \u00b7 C 58 \u00b7 F 5');
  assert.equal(numbersLine(n, { showP: false, showF: false }, { long: true }), '1,234 kcal \u00b7 Carbs 58 g');
  assert.equal(numbersLine(n, { showKcal: false, showP: false, showC: false, showF: false }), '');
  assert.equal(shown({}, 'showRings'), true);
  assert.deepEqual(migrateShow({ macros: false }), { macros: false, showP: false, showC: false, showF: false });
  assert.deepEqual(migrateShow({ macros: false, showP: true }), { macros: false, showP: true, showC: false, showF: false });
});

// ---------- version ----------
import { computeVersion, stampedVersion, shellFiles } from '../../calorie-gallery/tools/version.mjs';
import { readFileSync as readSw, existsSync } from 'node:fs';

test('sw.js carries the current version, so installed apps pick up every change', () => {
  assert.equal(stampedVersion(), computeVersion(),
    'An app file changed but sw.js still has the old version. Run: node calorie-gallery/tools/version.mjs');
});

test('every file the offline copy keeps exists', () => {
  const sw = readSw(new URL('../../calorie-gallery/sw.js', import.meta.url), 'utf8');
  for (const f of shellFiles(sw)) assert.ok(existsSync(new URL('../../calorie-gallery/' + f, import.meta.url)), f);
});

// ---------- energy needs ----------
import { energyNeeds, restingKcal, usesImperial, LB, INCH } from '../../calorie-gallery/logic.js';

test('resting energy follows Mifflin-St Jeor', () => {
  // 70 kg, 175 cm, 30 years: 700 + 1093.75 - 150 = 1643.75, +5 for male, -161 for female
  assert.equal(restingKcal({ kg: 70, cm: 175, age: 30, sex: 'm' }), 1648.75);
  assert.equal(restingKcal({ kg: 70, cm: 175, age: 30, sex: 'f' }), 1482.75);
  assert.equal(restingKcal({ kg: 70, cm: 175, age: 30, sex: 'x' }), 1565.75);   // the average
});

test('energy needs multiply by activity and round to 10', () => {
  assert.deepEqual(energyNeeds({ kg: 70, cm: 175, age: 30, sex: 'm', activity: 1.55 }), { resting: 1650, tdee: 2560 });
  assert.deepEqual(energyNeeds({ kg: 60, cm: 165, age: 40, sex: 'f', activity: 1.2 }), { resting: 1270, tdee: 1520 });
});

test('energy needs: adults only, sensible ranges, nothing missing', () => {
  assert.deepEqual(energyNeeds({ kg: 50, cm: 160, age: 16, sex: 'f', activity: 1.2 }), { problem: 'age' });
  assert.deepEqual(energyNeeds({ kg: 70, cm: 175, age: 30, sex: 'm' }), { problem: 'missing' });
  assert.deepEqual(energyNeeds({ kg: 7, cm: 175, age: 30, sex: 'm', activity: 1.2 }), { problem: 'range' });
});

test('imperial conversions and which places use them', () => {
  assert.equal(Math.round(180 * LB * 10) / 10, 81.6);
  assert.equal((5 * 12 + 10) * INCH, 177.8);
  assert.ok(usesImperial('en-US'));
  assert.ok(!usesImperial('en-GB'));
  assert.ok(!usesImperial('de-DE'));
});

// ---------- staples (meal builder pool) ----------
import { STAPLE_GROUPS, staples } from '../../calorie-gallery/staples.js';
import { foodFromRow as rowToFood } from '../../calorie-gallery/logic.js';
import { readFileSync as readFoods } from 'node:fs';

const usda = JSON.parse(readFoods(new URL('../../calorie-gallery/data/foods.json', import.meta.url), 'utf8')).foods.map(rowToFood);
const pool = staples(usda);

test('every staple is a real USDA food with a real portion', () => {
  const listed = STAPLE_GROUPS.flatMap(g => g.items);
  assert.equal(pool.length, listed.length, 'some staple ids or portion labels did not match the food list');
  for (const s of pool) assert.ok(s.portion.grams > 0 && s.portion.label, s.name);
});

test('staples: 20 each of protein foods, grains, fruit, vegetables, fats; no repeats', () => {
  for (const key of ['protein', 'carbs', 'fruit', 'veg', 'fats']) assert.equal(pool.filter(s => s.group === key).length, 20, key);
  assert.ok(pool.filter(s => s.group === 'dairy').length >= 12);
  const ids = pool.map(s => s.food.fdcId);
  assert.equal(new Set(ids).size, ids.length);
});

test('staples sit in the group that matches what they mostly bring', () => {
  const share = (s, k, per) => (s.food[k] * per) / s.food.kcal;
  for (const s of pool) {
    if (s.group === 'protein') assert.ok(share(s, 'p', 4) >= 0.25, `${s.name}: protein share`);
    if (s.group === 'fats') assert.ok(share(s, 'f', 9) >= 0.5, `${s.name}: fat share`);
    if (s.group === 'carbs' || s.group === 'fruit') assert.ok(share(s, 'c', 4) >= 0.6, `${s.name}: carb share`);
  }
});

test('staple portions are everyday amounts (5 g to 300 g)', () => {
  for (const s of pool) assert.ok(s.portion.grams >= 5 && s.portion.grams <= 300, `${s.name}: ${s.portion.grams} g`);
});
