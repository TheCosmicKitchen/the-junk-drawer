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

// A barcode lookup is reused for a week, then looked up again: recipes change and missing products get added.
export const SCAN_DAYS = 7;
// SCAN_V goes up when the way a lookup is read changes, so answers read the old way are looked up again.
// v2 (2026-12-03): products with only per-serving or as-prepared numbers are no longer "not found".
export const SCAN_V = 2;
export const scanFresh = (cached, now = Date.now()) => !!cached && (cached.v || 1) >= SCAN_V && now - (cached.at || 0) < SCAN_DAYS * 864e5;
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

// Plain, everyday forms rank up; processed, dried or branded-restaurant ones rank down.
const PLAIN = /\b(raw|cooked|roasted|boiled|baked|plain|whole|regular|fluid|fresh)\b/i;
const NICHE = /\b(dehydrated|powder|dried|dry mix|flour|crude|unprepared|concentrate|substitute|imitation|roll|tenders|breaded|nuggets|deli|luncheon|babyfood|infant|formula)\b/i;
const BRAND = /^[A-Z0-9'&.\- ]{3,}(,|\s)/;   // "APPLEBEE'S, chili", "PIZZA HUT 12\" …"

// Foods whose USDA "raw" entry means dry and uncooked, so 100 g raw is about 2-3x the calories of 100 g cooked.
export const STAPLE = /\b(beans?|chickpeas|lentils|peas, (split|mature)|mature seeds|rice|pasta|spaghetti|macaroni|noodles|quinoa|barley|couscous|bulgur|oats|millet|buckwheat|farro|amaranth|sorghum)\b/i;
const COOKED = /\b(cooked|boiled|roasted|baked|grilled|fried|braised|broiled|stewed|steamed|microwaved|simmered|poached|scrambled|toasted)\b/i;

// How a food was prepared, for a clear label: Dry (uncooked), Raw, Cooked or Canned. null if the name doesn't say.
// Fresh and sprouted things (green beans, sprouted lentils, spaghetti squash) are raw, not dry.
const FRESH = /\b(sprouted|sprouts|snap|green|string|wax|immature|squash|in pod|edamame)\b/i;
export function prepOf(name = '') {
  if (/\bcanned\b/i.test(name)) return { key: 'canned', label: 'Canned' };
  if (COOKED.test(name)) return { key: 'cooked', label: 'Cooked' };
  if (/\b(raw|dry|uncooked|unprepared)\b/i.test(name)) return STAPLE.test(name) && !FRESH.test(name) ? { key: 'dry', label: 'Dry, uncooked' } : { key: 'raw', label: 'Raw' };
  return null;
}

const PREP_WORD = /^(.*?),\s*(raw|dry|uncooked|unprepared|canned|cooked|boiled|roasted|baked|grilled|fried|braised|broiled|stewed|steamed|microwaved)\b/i;
// The food itself, without how it was prepared or USDA's extra words: "Lentils, mature seeds, cooked" → "lentils".
const baseOf = name => name.match(PREP_WORD)?.[1].replace(/\s*\([^)]*\)/g, '').replace(/,\s*mature seeds\b/i, '').trim().toLowerCase();

// The same food prepared other ways ("Chickpeas…, raw" / "…, cooked, boiled" / "…, canned"), one per kind,
// so the portion sheet can switch between them. Includes `food` itself; elsewhere the shortest name wins.
// Empty when there's nothing to switch to.
export function variants(food, all) {
  const base = baseOf(food.name), mine = prepOf(food.name);
  if (!base || !mine) return [];
  const best = new Map([[mine.key, food]]);
  for (const f of all) {
    if (f === food || baseOf(f.name) !== base) continue;
    const pr = prepOf(f.name);
    if (!pr || pr.key === mine.key) continue;
    const cur = best.get(pr.key);
    if (!cur || f.name.length < cur.name.length) best.set(pr.key, f);
  }
  const order = ['dry', 'raw', 'cooked', 'canned'];
  return best.size < 2 ? [] : [...best].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]))
    .map(([key, f]) => ({ key, label: prepOf(f.name).label, food: f }));
}

// "1.5", "1/2", "1 1/2", "¾", "1½", ".25", "2,5" → a number; anything else → NaN.
export function parseAmount(text) {
  const t = String(text ?? '').replace(/[½¼¾⅓⅔]/g, c => ' ' + { '½': '1/2', '¼': '1/4', '¾': '3/4', '⅓': '1/3', '⅔': '2/3' }[c])
    .replace(',', '.').trim();
  let m;
  if ((m = t.match(/^(\d+)\s+(\d+)\/(\d+)$/))) return +m[3] ? +m[1] + m[2] / m[3] : NaN;
  if ((m = t.match(/^(\d+)\/(\d+)$/))) return +m[2] ? m[1] / m[2] : NaN;
  return /^(\d+\.?\d*|\.\d+)$/.test(t) ? +t : NaN;
}

export const OZ = 28.3495;

// Search your own foods and the built-in list. Your foods come first, the more used the higher.
// Built-in foods rank by: the words you typed as whole words (first word of the name counts most),
// plain forms over processed ones, restaurant brands last among equals, then shorter names.
export function searchFoods(query, { mine = [], usda = [], limit = 30 } = {}) {
  const q = words(query);
  const score = (food, own) => {
    const n = words(food.name);
    let s = own ? 1000 + Math.min(food.uses || 0, 200) : 0;
    q.forEach(w => {
      const whole = i => n[i] === w || singular(n[i] || '') === w || singular(w) === n[i];
      if (whole(0)) s += 60;
      else if (n.some((_, i) => whole(i))) s += 40;
      else if (n[0]?.startsWith(w)) s += 15;
    });
    if (!own) {
      // Beans, rice and pasta are logged cooked far more often: their "raw" entry is the dry weight.
      const pr = prepOf(food.name)?.key;
      if (pr === 'dry') s -= 20;
      else if (STAPLE.test(food.name) && pr === 'cooked') s += 25;
      else if (PLAIN.test(food.name)) s += 15;
      if (NICHE.test(food.name)) s -= 25;
      if (BRAND.test(food.name)) s -= 60;
      else if (/\b[A-Z]{3,}\b/.test(food.name.replace(/\bUSDA\b/g, ''))) s -= 40;   // "…, UNCLE BENS", "POST, HONEY BUNCHES"
      // "Rice, white, …" is rice itself; "Rice noodles" is something made from it.
      if (q.length === 1 && /^[^ ,(]+,/.test(food.name) && (n[0] === q[0] || singular(n[0]) === singular(q[0]))) s += 12;
    }
    s -= Math.min(food.name.replace(/\s*\(includes [^)]*\)/i, '').length, 120) / 4;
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

// ---------- emoji for a meal card with no photo ----------
// Split the name into words and match each to a food emoji ("Oatmeal with banana" → 🥣🍌).
// Two-word foods are checked first so "peanut butter" isn't peanuts and butter.
const PHRASES = [['sweet potato', '🍠'], ['ice cream', '🍨'], ['peanut butter', '🥜'], ['hot dog', '🌭'], ['french fries', '🍟'],
  ['hash brown', '🥔'], ['green beans', '🫛'], ['corn dog', '🌭'], ['fried rice', '🍚'], ['mac and cheese', '🧀']];
const EMOJI = [
  ['🍌', 'banana'], ['🍎', 'apple'], ['🍊', 'orange clementine mandarin tangerine'], ['🍋', 'lemon lime'], ['🍓', 'strawberry'],
  ['🫐', 'blueberry berry raspberry blackberry'], ['🍇', 'grape raisin'], ['🍉', 'watermelon melon cantaloupe'], ['🍍', 'pineapple'],
  ['🥭', 'mango'], ['🍑', 'peach nectarine'], ['🍒', 'cherry'], ['🍐', 'pear'], ['🥝', 'kiwi'], ['🥑', 'avocado guacamole'],
  ['🍅', 'tomato salsa marinara'], ['🥕', 'carrot'], ['🥦', 'broccoli'], ['🥗', 'salad'], ['🥬', 'lettuce spinach kale greens romaine cabbage'],
  ['🥒', 'cucumber pickle zucchini'], ['🌽', 'corn'], ['🥔', 'potato'], ['🧅', 'onion'], ['🧄', 'garlic'], ['🍄', 'mushroom'],
  ['🫑', 'pepper'], ['🌶️', 'jalapeno chile'], ['🫘', 'bean lentil chickpea hummus edamame'], ['🥜', 'peanut nut almond walnut cashew pecan pistachio'],
  ['🍞', 'bread toast'], ['🥖', 'baguette'], ['🥯', 'bagel'], ['🥐', 'croissant'], ['🥞', 'pancake'], ['🧇', 'waffle'], ['🫓', 'pita flatbread naan'],
  ['🍚', 'rice'], ['🍝', 'pasta spaghetti macaroni lasagna penne'], ['🍜', 'noodle ramen pho udon'], ['🥣', 'oatmeal oat cereal granola porridge muesli'],
  ['🍕', 'pizza'], ['🍔', 'burger hamburger cheeseburger'], ['🌮', 'taco tortilla quesadilla'], ['🌯', 'burrito wrap'], ['🥪', 'sandwich sub hoagie'],
  ['🍲', 'soup stew chili'], ['🍣', 'sushi'], ['🍛', 'curry'], ['🥟', 'dumpling'], ['🍗', 'chicken turkey wing'], ['🥩', 'beef steak pork meat lamb ham'],
  ['🥓', 'bacon'], ['🌭', 'sausage hotdog'], ['🐟', 'fish salmon tuna cod tilapia trout'], ['🍤', 'shrimp prawn'], ['🥚', 'egg omelet omelette'],
  ['🧀', 'cheese cheddar mozzarella parmesan'], ['🥛', 'milk yogurt kefir'], ['🧈', 'butter'], ['🫒', 'olive oil'], ['🍯', 'honey syrup'],
  ['🍫', 'chocolate'], ['🍪', 'cookie biscuit'], ['🍰', 'cake'], ['🍩', 'donut doughnut'], ['🍿', 'popcorn'], ['🥨', 'pretzel'],
  ['🍟', 'fries chip crisp'], ['🍬', 'candy sugar sweet'], ['☕', 'coffee latte espresso cappuccino'], ['🍵', 'tea matcha'], ['🧃', 'juice'],
  ['🥤', 'soda cola coke smoothie shake'], ['🍺', 'beer'], ['🍷', 'wine'], ['🥃', 'whiskey bourbon'], ['💧', 'water'], ['🧋', 'boba'],
];
const WORD_EMOJI = new Map();
for (const [e, ws] of EMOJI) for (const w of ws.split(' ')) if (!WORD_EMOJI.has(w)) WORD_EMOJI.set(w, e);

// "berries" → "berry", "potatoes" → "potato", "eggs" → "egg".
const singular = w => w.endsWith('ies') ? w.slice(0, -3) + 'y' : w.endsWith('oes') ? w.slice(0, -2) : w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w;

export function emojiFor(name, max = 3) {
  let text = ' ' + words(name || '').join(' ') + ' ';
  const out = [];
  const add = e => { if (!out.includes(e) && out.length < max) out.push(e); };
  // Phrases first, by where they appear; then the words left over, in order.
  const found = [];
  for (const [p, e] of PHRASES) { const i = text.indexOf(' ' + p + ' '); if (i >= 0) { found.push([i, e]); text = text.replace(' ' + p + ' ', ' ' + '\u0000'.repeat(p.length) + ' '); } }
  let pos = 0;
  for (const w of text.split(' ')) {
    if (w && !w.includes('\u0000')) { const e = WORD_EMOJI.get(w) || WORD_EMOJI.get(singular(w)); if (e) found.push([pos, e]); }
    pos += w.length + 1;
  }
  found.sort((a, b) => a[0] - b[0]).forEach(([, e]) => add(e));
  return out.length ? out : ['🍽️'];
}

// ---------- barcodes ----------

// EAN-13, EAN-8, UPC-A (12) and UPC-E (8): digits only, with a correct check digit.
export function validBarcode(code) {
  const s = String(code || '').trim();
  if (!/^(\d{8}|\d{12}|\d{13})$/.test(s)) return false;
  const d = s.split('').map(Number), check = d.pop();
  const sum = d.reverse().reduce((t, n, i) => t + n * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

// An Open Food Facts v3 product response → a food (numbers per 100 g), or null if it has no calories.
export function foodFromOff(json, code) {
  const p = json?.product;
  if (!p) return null;
  const n = p.nutriments || {};
  const num = v => (v === '' || v == null || !Number.isFinite(+v) ? null : +v);
  // Volunteers enter nutrition per 100 g, per serving, or only "as prepared" (box mixes). Take the first that has
  // calories, and read protein, fat and carbs from the same place, so the numbers always belong together.
  const q = num(p.serving_quantity);
  const read = (sfx, per) => {
    const kj = num(n[`energy${sfx}_${per}`]);
    const k = num(n[`energy-kcal${sfx}_${per}`]) ?? (kj == null ? null : kj / 4.184);   // plain "energy" is kJ
    if (k == null || (per === 'serving' && !(q > 0))) return null;
    const s = v => (v == null ? null : per === 'serving' ? v * 100 / q : v);
    return { kcal: s(k), p: s(num(n[`proteins${sfx}_${per}`])), f: s(num(n[`fat${sfx}_${per}`])), c: s(num(n[`carbohydrates${sfx}_${per}`])) };
  };
  let prepared = false;
  let v = read('', '100g') ?? read('', 'serving');
  if (!v) { v = read('_prepared', '100g') ?? read('_prepared', 'serving'); prepared = !!v; }
  if (!v) return null;
  const brand = String(p.brands || '').split(',')[0].trim();
  const base = String(p.product_name || '').trim() || 'Scanned product';
  const name = base + (brand && !base.toLowerCase().includes(brand.toLowerCase()) ? ` (${brand})` : '') + (prepared ? ', prepared' : '');
  const portions = q > 0 ? [{ label: String(p.serving_size || '1 serving').slice(0, 40), grams: q }] : [];
  return { id: 'off:' + code, barcode: code, name: name.slice(0, 120), kcal: Math.round(v.kcal),
    p: r1(v.p ?? 0), f: r1(v.f ?? 0), c: r1(v.c ?? 0), portions,
    url: `https://world.openfoodfacts.org/product/${code}` };
}

// ---------- repeating meals ----------

const ITEM_FIELDS = ['name', 'kcal', 'p', 'f', 'c', 'grams', 'portion', 'source', 'barcode'];
const pick = (o, keys) => Object.fromEntries(keys.filter(k => o[k] !== undefined && o[k] !== null && o[k] !== '').map(k => [k, o[k]]));

// A logged entry, copied to another day and time (the photo is handled by the caller).
export const copyEntry = (e, { id = newId(), day, at }) => ({ id, day, at, ...pick(e, ITEM_FIELDS) });

// What a meal is called by default, from the time of its first item.
export function mealName(at) {
  const h = new Date(at).getHours();
  return h < 11 ? 'Breakfast' : h < 15 ? 'Lunch' : h < 21 ? 'Dinner' : 'Snack';
}

// A saved meal: a named group of items, logged together. Totals are kept for search and lists.
export function mealFromEntries(name, entries, { id = 'mine:' + newId(), now = Date.now() } = {}) {
  const items = entries.filter(e => !e.deleted).map(e => pick(e, ITEM_FIELDS));
  const t = dayTotals(items);
  return { id, kind: 'meal', name: String(name || 'Meal').slice(0, 120), items, kcal: t.kcal, p: t.p, f: t.f, c: t.c,
    serving: `${items.length} item${items.length === 1 ? '' : 's'}`, uses: 0, lastUsed: now };
}

// A meal's items as new entries on `day`, a millisecond apart so they keep their order.
export const entriesFromMeal = (meal, { day, at }) => meal.items.map((it, i) => copyEntry(it, { day, at: at + i }));

// Things you ate lately, newest first, one per name and calorie count: for one-tap logging again.
export function recentItems(entries, today, { days = 7, limit = 8 } = {}) {
  const since = addDays(today, -(days - 1)), seen = new Set(), out = [];
  for (const e of [...entries].sort((a, b) => b.at - a.at)) {
    if (e.deleted || e.day < since || e.day > today) continue;
    const key = (e.name || '').trim().toLowerCase() + '|' + e.kcal;
    if (seen.has(key)) continue;
    seen.add(key); out.push(e);
    if (out.length >= limit) break;
  }
  return out;
}

// Checks one imported saved food or meal. Returns a clean copy or null.
export function cleanFood(f) {
  if (!f || typeof f.id !== 'string' || !f.name || !Number.isFinite(+f.kcal)) return null;
  const out = { id: f.id.slice(0, 64), name: String(f.name).slice(0, 120), kcal: +f.kcal, p: +f.p || 0, f: +f.f || 0, c: +f.c || 0,
    serving: String(f.serving || '1 serving').slice(0, 60), uses: +f.uses || 0, lastUsed: +f.lastUsed || 0 };
  if (f.barcode && /^\d{8,14}$/.test(f.barcode)) out.barcode = f.barcode;
  if (f.kind === 'meal' && Array.isArray(f.items)) {
    out.kind = 'meal';
    out.items = f.items.slice(0, 40).map(it => cleanEntry({ ...it, id: 'x', day: '2000-01-01' })).filter(Boolean)
      .map(({ id, day, at, deleted, ...rest }) => rest);
    if (!out.items.length) return null;
  }
  return out;
}

// ---------- targets ----------

// How far along a daily target is: the ring's fill (0–1) and what's left. Over target is just a full
// ring and "over by", never an alarm.
export function ring(value, target) {
  if (!(target > 0)) return null;
  const v = Math.max(0, value || 0);
  return { frac: Math.min(1, v / target), over: v > target, left: Math.round(Math.abs(target - v)) };
}

// ---------- what you see ----------
// Every number the app shows can be switched off, so you can log by name and picture alone.
// Nothing is hidden until you choose: a missing setting means shown.
export const SHOW = [['showKcal', 'Calories'], ['showP', 'Protein'], ['showC', 'Carbs'], ['showF', 'Fat'],
  ['showRings', 'Rings toward your targets'], ['showHistory', 'Daily totals in History']];
export const shown = (prefs, key) => prefs?.[key] !== false;

// A food's or a day's numbers as one line, with only what's shown: "310 kcal · P 9 · C 58 · F 5". '' when none are.
export function numbersLine(n, prefs, { long = false } = {}) {
  const out = [];
  if (shown(prefs, 'showKcal') && n.kcal != null) out.push(`${Math.round(n.kcal).toLocaleString()} kcal`);
  for (const [k, key, name] of [['p', 'showP', 'Protein'], ['c', 'showC', 'Carbs'], ['f', 'showF', 'Fat']])
    if (shown(prefs, key) && n[k] != null) out.push(long ? `${name} ${r1(n[k])} g` : `${name[0]} ${r1(n[k])}`);
  return out.join(' \u00b7 ');
}

// Older versions had one "macros" switch for protein, carbs and fat together.
export function migrateShow(prefs) {
  if (prefs.macros === false) for (const k of ['showP', 'showC', 'showF']) if (prefs[k] == null) prefs[k] = false;
  return prefs;
}

// ---------- energy needs (TDEE), an optional estimate ----------
// Resting energy from the Mifflin-St Jeor equation, times a standard activity factor. For adults only.
// "Prefer not to say" uses the average of the two sex constants. Rounded to 10 kcal: it is an estimate.
export const ACTIVITY = [
  [1.2, 'Mostly sitting', 'little or no exercise'],
  [1.375, 'Lightly active', 'light exercise 1 to 3 days a week'],
  [1.55, 'Moderately active', 'exercise 3 to 5 days a week'],
  [1.725, 'Very active', 'hard exercise 6 or 7 days a week'],
  [1.9, 'Extra active', 'a physical job plus training'],
];
export const LB = 0.45359237;
export const INCH = 2.54;
const SEX_K = { f: -161, m: 5, x: -78 };

export function restingKcal({ kg, cm, age, sex }) { return 10 * kg + 6.25 * cm - 5 * age + (SEX_K[sex] ?? SEX_K.x); }

// Returns { resting, tdee } or { problem } when something is missing or outside what the formula covers.
export function energyNeeds({ kg, cm, age, sex, activity }) {
  if (!(age > 0) || !(kg > 0) || !(cm > 0) || !(activity > 0)) return { problem: 'missing' };
  if (age < 18) return { problem: 'age' };
  if (age > 110 || kg < 25 || kg > 350 || cm < 100 || cm > 250) return { problem: 'range' };
  const r = restingKcal({ kg, cm, age, sex });
  return { resting: Math.round(r / 10) * 10, tdee: Math.round(r * activity / 10) * 10 };
}

// US-style units (lb, ft/in) where people expect them; kg and cm elsewhere.
export const usesImperial = (lang = '') => /^en-(US|LR)$|^my\b/i.test(lang);
