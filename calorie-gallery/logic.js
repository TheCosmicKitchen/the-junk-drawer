// Pure functions: no DOM, no storage. Unit-tested in tests/unit/calorie-gallery.test.mjs.

const pad = n => String(n).padStart(2, '0');

// A local calendar day, YYYY-MM-DD (days roll over at local midnight).
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const addDays = (day, n) => {
  const [y, m, d] = day.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d + n));
};

const r1 = n => Math.round(n * 10) / 10;

// The log keeps a rolling month: today and the 29 days before it. Older days are removed.
export const KEEP_DAYS = 30;
export const oldestKept = today => addDays(today, -(KEEP_DAYS - 1));

// The days History lists, newest first.
export const keptDays = today => Array.from({ length: KEEP_DAYS }, (_, i) => addDays(today, -i));

// Totals for a list of entries (deleted ones skipped). Macros only count where they were given.
export function dayTotals(entries) {
  const t = { kcal: 0, p: 0, f: 0, c: 0, count: 0 };
  for (const e of entries) {
    if (e.deleted) continue;
    t.kcal += e.kcal || 0;
    t.p += e.p || 0; t.f += e.f || 0; t.c += e.c || 0;
    t.count++;
  }
  return { kcal: Math.round(t.kcal), p: r1(t.p), f: r1(t.f), c: r1(t.c), count: t.count };
}

// A food's numbers are per 100 g; scale to the grams eaten.
export function scaleFood(food, grams) {
  const k = grams / 100;
  return { kcal: Math.round(food.kcal * k), p: r1(food.p * k), f: r1(food.f * k), c: r1(food.c * k) };
}

// One row of data/foods.json → a food object.
export const foodFromRow = ([name, kcal, p, f, c, portions = [], fdcId]) =>
  ({ name, kcal, p, f, c, portions: portions.map(([label, grams]) => ({ label, grams })), fdcId, id: 'usda:' + fdcId });

const words = s => s.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N} ]+/gu, ' ').split(/\s+/).filter(Boolean);

// Does every word typed start some word of the name? ("chick brea" finds "Chicken, breast, roasted")
export function matches(query, name) {
  const q = words(query);
  if (!q.length) return false;
  const n = words(name);
  return q.every(w => n.some(x => x.startsWith(w)));
}

// Search your own foods and the built-in list. Your foods come first, the more used the higher,
// then built-in foods whose name starts with what you typed, then shorter (plainer) names.
export function searchFoods(query, { mine = [], usda = [], limit = 30 } = {}) {
  const q = words(query)[0] || '';
  const score = (food, own) => {
    const n = words(food.name);
    let s = own ? 1000 + Math.min(food.uses || 0, 200) : 0;
    if (n[0]?.startsWith(q)) s += 100;
    s -= Math.min(food.name.length, 99) / 2;
    return s;
  };
  const hits = [];
  for (const f of mine) if (matches(query, f.name)) hits.push({ food: f, own: true, s: score(f, true) });
  for (const f of usda) if (matches(query, f.name)) hits.push({ food: f, own: false, s: score(f, false) });
  hits.sort((a, b) => b.s - a.s);
  return hits.slice(0, limit);
}

// The average over the 7 days ending on `day`, counting only days with something logged.
export function weekAverage(totalsByDay, day) {
  let sum = 0, n = 0;
  for (let i = 0; i < 7; i++) {
    const t = totalsByDay[addDays(day, -i)];
    if (t && t.count) { sum += t.kcal; n++; }
  }
  return n ? Math.round(sum / n) : null;
}

// A steady, soft colour for a meal card with no photo.
export function tileHue(name) {
  let h = 0;
  for (const ch of name || '') h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return h % 360;
}

// Import: merge by id; when both sides have a row, the newer `at` wins.
export function mergeById(mine, theirs) {
  const out = new Map(mine.map(r => [r.id, r]));
  let added = 0, updated = 0;
  for (const r of theirs) {
    const have = out.get(r.id);
    if (!have) { out.set(r.id, r); added++; }
    else if ((r.at || 0) > (have.at || 0)) { out.set(r.id, r); updated++; }
  }
  return { rows: [...out.values()], added, updated };
}

// Checks one imported entry: only known fields, sane numbers. Returns a clean copy or null.
export function cleanEntry(e) {
  if (!e || typeof e.id !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(e.day || '')) return null;
  const num = v => (Number.isFinite(+v) && +v >= 0 && +v < 100000 ? +v : undefined);
  const kcal = num(e.kcal);
  if (kcal === undefined) return null;
  const out = { id: e.id.slice(0, 64), day: e.day, at: num(e.at) || 0, name: String(e.name || '').slice(0, 120), kcal,
    source: String(e.source || 'quick').slice(0, 40) };
  for (const k of ['p', 'f', 'c', 'grams']) if (num(e[k]) !== undefined) out[k] = num(e[k]);
  if (e.portion) out.portion = String(e.portion).slice(0, 60);
  if (e.deleted) out.deleted = true;
  return out;
}

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
