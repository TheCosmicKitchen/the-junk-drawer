// The built-in food list (data/foods.json, made by tools/build-foods.mjs from USDA FoodData Central).
import { foodFromRow } from './logic.js';

let cache = null;

export async function loadFoods() {
  if (cache) return cache;
  const res = await fetch(new URL('data/foods.json', import.meta.url));
  if (!res.ok) throw new Error('foods.json ' + res.status);
  const json = await res.json();
  cache = { meta: { source: json.source, built: json.built, sample: !!json.sample }, foods: json.foods.map(foodFromRow) };
  return cache;
}
