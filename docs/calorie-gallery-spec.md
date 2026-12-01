# CalorieGallery spec (v0 and v1)

Build spec. The why is in `calorie-gallery-idea.md`. Decisions made so far:

- **Local-first.** No account and no backend. Everything lives in the browser.
- **v0 = USDA foods built in**, plus quick entries and your own foods.
- **v1 = barcode scanning** through Open Food Facts.
- **Supabase is not used for food data**, ever. Crew sync of logs comes later (not in this spec).
- Gentle defaults: no red numbers, the target is optional and hidden by default.

## Layout

```
calorie-gallery/
  index.html            app shell, loads app.js as a module
  app.js                screens + events
  logic.js              pure functions (totals, search ranking, portion maths); unit-tested
  store.js              IndexedDB wrapper
  foods.js              loads + searches data/foods.json
  scan.js               v1 only
  data/foods.json       generated, committed
  tools/build-foods.mjs generator (Node, run by hand)
  manifest.webmanifest, sw.js, icons
tests/calorie-gallery.spec.mjs   Playwright, like the lift tests
```

Plain JS modules with no build step, like `lift/`. Add a card to the root `index.html` and a row to `README.md`.

## v0: USDA data

### Generator (`tools/build-foods.mjs`)

- Input: the **Foundation Foods** and **SR Legacy** CSV downloads from FoodData Central
  (fdc.nal.usda.gov → Download Datasets). Both are public domain (CC0). The raw CSVs are **not**
  committed. The script takes their folder as an argument.
- Nutrient ids: energy kcal `1008` (Foundation may only have `2047`/`2048` Atwater kcal: use
  `1008`, else `2048`, else `2047`), protein `1003`, fat `1004`, carbs `1005`. All values are per 100 g.
- Portions come from `food_portion.csv` (gram weight + description, for example "1 cup, chopped").
- Drop foods with no kcal, and duplicates by name (keep Foundation over SR Legacy).
- Output `data/foods.json`, compact, numbers rounded to 1 decimal:
  ```json
  {"v":1,"source":"USDA FoodData Central (CC0)","built":"2026-12-01",
   "foods":[["Banana, raw",89,1.1,0.3,22.8,[["1 medium",118],["1 cup, sliced",150]],173944], ...]}
  ```
  Row = `[name, kcal, protein, fat, carbs, portions, fdcId]`. Aim for about 1.5 MB gzipped or less. If it's over,
  drop portions beyond 3 per food.
- Print a count and the file size at the end.

### Data on the device (IndexedDB `calorie-gallery`, version 1)

| Store | Key | Fields |
|---|---|---|
| `entries` | `id` (random) | `day` (YYYY-MM-DD, local), `at` (ms), `name`, `kcal`, `p`, `f`, `c` (optional), `grams?`, `portion?`, `source` (`usda:<fdcId>` / `mine:<id>` / `quick` / `off:<barcode>`), `photoId?`, `deleted?` |
| `foods` | `id` | your own foods: `name`, `kcal`, `p`, `f`, `c` per serving, `serving` label, `uses`, `lastUsed` |
| `photos` | `id` | Blob (WebP or JPEG, longest side 512 px) |
| `prefs` | key | `target` (off by default), `showMacros`, `lastBackup` |

Soft delete only (`deleted: true`), plus an Undo toast. Photos are never uploaded anywhere.

### Screens

1. **Today**: date header with ‹ › arrows, the day's total (and protein if macros are on), and a grid of meal
   cards (photo, or a coloured tile with the name; kcal under it). Tap a card to edit or delete it. A big **+** button.
2. **Add sheet**:
   - A search box. Your foods rank first, then recent items, then USDA. Match on name words. Show kcal per the default portion.
   - Picking a food shows its portions + a grams box + a quantity stepper. Live kcal. Save.
   - **Quick add**: a name (optional) and kcal.
   - **Photo**: optional on any entry (camera or file picker). Shrunk in the browser with a canvas.
   - "Save as my food" checkbox.
3. **History**: a month calendar with each day's total, and a 7-day average. Tap a day to open it in Today.
4. **Settings**: optional daily target, show macros, Export/Import, credits (USDA, later Open Food Facts), and a
   backup reminder that shows if `lastBackup` is more than 14 days ago.

### Backup

- Export: `calorie-gallery-YYYY-MM-DD.json` with entries + foods + prefs. Photos are left out in v0 (a zip with photos comes later).
- Import: merge by `id`. The newer `at` wins. Show counts before applying.

### Offline

The service worker caches the shell and `foods.json` (versioned by `v`). The app works fully in airplane mode.

### Demo

`?demo` loads 3 days of sample entries into memory (no IndexedDB writes), like `lift/?demo`.

### v0 done when

- [ ] `build-foods.mjs` produces `foods.json` within the size goal. The counts are noted in the README.
- [ ] Searching "banana", "chicken breast" or "rice" finds a sensible top result in under 100 ms on a phone.
- [ ] Logging a food in 3 taps from the Add sheet (search → pick → save) works.
- [ ] Totals, editing, deleting and undo work. Days roll over at local midnight.
- [ ] Export, then wipe, then Import restores everything.
- [ ] Works offline after the first load. Lighthouse says it's installable.
- [ ] Unit tests for `logic.js`. A Playwright test for: add a USDA food, quick add, delete + undo, export/import.

## v1: barcode scanning

- A **Scan** button on the Add sheet. It uses `BarcodeDetector` (EAN-13, EAN-8, UPC-A, UPC-E) when it's available,
  otherwise the ZXing browser library (Apache-2.0, vendored, loaded only when needed). There is always a "type the
  number" box.
- Lookup: `GET https://world.openfoodfacts.org/api/v2/product/<code>.json?fields=product_name,brands,nutriments,serving_size,serving_quantity`.
  Use `nutriments["energy-kcal_100g"]` (fall back to `energy_100g` / 4.184), plus `proteins_100g`, `fat_100g`,
  `carbohydrates_100g`.
- Cache each result in a new `scans` store (key = barcode), so a repeat scan works offline and doesn't call the API.
  Raise the database to version 2.
- Not found or no kcal: offer quick add with the barcode attached. Your entry is saved to `foods` with `barcode` set,
  and that wins next time.
- Show "from Open Food Facts" on the entry, with a link to the product page. Add an Open Food Facts (ODbL) credit in Settings.
- Be polite to the API: one request per scan, no bulk fetching.
- **Check before building:** Open Food Facts' current rate limits and attribution wording.

### v1 done when

- [ ] Scanning a real product on Android Chrome fills in the food in under 2 s.
- [ ] Scanning works on iPhone Safari through the fallback.
- [ ] Typing a code works everywhere.
- [ ] A second scan of the same code works offline.
- [ ] Not-found leads to quick add, and the next scan of that code uses your entry.

## Out of scope (later)

Crew sync (Supabase, text only), links to Lift and the recipe box, a zip backup with photos, a share
card, themes, and AI photo estimates (never on our dime).
