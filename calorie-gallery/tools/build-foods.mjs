// Builds calorie-gallery/data/foods.json from USDA FoodData Central CSV downloads (public domain, CC0).
//
//   1. From https://fdc.nal.usda.gov/download-datasets download the CSV zips for
//      "Foundation Foods" and "SR Legacy" and unzip them anywhere (they are not committed).
//   2. node calorie-gallery/tools/build-foods.mjs <foundation folder> <sr legacy folder>
//
// Folders are read in order; a food name seen in an earlier folder wins (so Foundation beats SR Legacy).
// Each output row is [name, kcal, protein, fat, carbs, [[portion label, grams], ...], fdcId], per 100 g.
import { createReadStream } from 'node:fs';
import { writeFile, access } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

const dirs = process.argv.slice(2);
if (!dirs.length) { console.error('usage: node build-foods.mjs <foundation csv folder> [<sr legacy csv folder> ...]'); process.exit(1); }
const OUT = resolve(import.meta.dirname, '../data/foods.json');
const MAX_PORTIONS = 5;
// The first portion is the one the app picks for you, so everyday ones go first:
// "1 medium" before "1 cup, mashed"; then USDA's own order.
const EVERYDAY = [/\bmedium\b/i, /\bserving\b/i, /\bslice\b/i, /\b(breast|thigh|drumstick|wing|fillet|chop|steak)\b/i, /\b(piece|each|item|bar|cookie|patty|link|egg|fruit)\b/i, /\blarge\b/i, /\bsmall\b/i, /\bcup\b/i];
const rank = label => { const i = EVERYDAY.findIndex(re => re.test(label)); return i < 0 ? EVERYDAY.length : i; };

// One CSV line → fields. USDA files quote every field; quotes inside are doubled.
function parseLine(line) {
  const out = []; let cur = '', q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) { if (ch === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { out.push(cur); cur = ''; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

async function* rows(file) {
  const rl = createInterface({ input: createReadStream(file), crlfDelay: Infinity });
  let header = null;
  for await (const line of rl) {
    if (!line) continue;
    const f = parseLine(line);
    if (!header) { header = f; continue; }
    yield Object.fromEntries(header.map((h, i) => [h, f[i]]));
  }
}

const exists = p => access(p).then(() => true, () => false);
const r1 = n => Math.round(n * 10) / 10;
const ENERGY = ['1008', '2048', '2047'];   // kcal; Foundation foods often only have the Atwater ones
const WANT = new Set([...ENERGY, '1003', '1004', '1005']);

const seen = new Set(), out = [];
let skipped = 0;

for (const dir of dirs) {
  const food = new Map();
  for await (const r of rows(join(dir, 'food.csv'))) food.set(r.fdc_id, { name: r.description.trim(), n: {}, portions: [] });

  for await (const r of rows(join(dir, 'food_nutrient.csv'))) {
    if (!WANT.has(r.nutrient_id)) continue;
    const f = food.get(r.fdc_id);
    if (f && r.amount !== '') f.n[r.nutrient_id] = +r.amount;
  }

  const units = new Map();
  if (await exists(join(dir, 'measure_unit.csv'))) for await (const r of rows(join(dir, 'measure_unit.csv'))) units.set(r.id, r.name);
  if (await exists(join(dir, 'food_portion.csv'))) {
    for await (const r of rows(join(dir, 'food_portion.csv'))) {
      const f = food.get(r.fdc_id), g = +r.gram_weight;
      if (!f || !(g > 0)) continue;
      const unit = units.get(r.measure_unit_id);
      const amount = r.amount && +r.amount ? +r.amount : '';
      const words = [amount, unit && unit !== 'undetermined' ? unit : '', r.portion_description || r.modifier || '']
        .map(String).map(s => s.trim()).filter(Boolean).join(' ').replace(/\s+/g, ' ');
      if (words) f.portions.push([words.slice(0, 50), r1(g), +r.seq_num || 99]);
    }
  }

  for (const [id, f] of food) {
    const kcal = ENERGY.map(k => f.n[k]).find(v => v != null);
    const key = f.name.toLowerCase();
    if (kcal == null || !f.name || seen.has(key)) { skipped++; continue; }
    seen.add(key);
    const portions = f.portions.sort((a, b) => rank(a[0]) - rank(b[0]) || a[2] - b[2]).slice(0, MAX_PORTIONS).map(([l, g]) => [l, g]);
    out.push([f.name, Math.round(kcal), r1(f.n['1003'] ?? 0), r1(f.n['1004'] ?? 0), r1(f.n['1005'] ?? 0), portions, +id]);
  }
}

out.sort((a, b) => a[0].localeCompare(b[0]));
const json = JSON.stringify({ v: 1, source: 'USDA FoodData Central (public domain, CC0)', built: new Date().toISOString().slice(0, 10), foods: out });
await writeFile(OUT, json);
console.log(`${out.length} foods (${skipped} skipped: no calories or a repeated name)`);
console.log(`${(json.length / 1e6).toFixed(2)} MB, ${(gzipSync(json).length / 1e6).toFixed(2)} MB gzipped → ${OUT}`);
