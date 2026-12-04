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
