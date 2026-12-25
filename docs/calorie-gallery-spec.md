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
| `prefs` | key | `target` (off by default), `macros` (on by default: calories, protein, carbs and fat are what we track), `lastBackup` |

Soft delete only (`deleted: true`), plus an Undo toast. Photos are never uploaded anywhere.

### Screens

1. **Today**: date header with ‹ › arrows (cards with no photo show the name split into matched food emoji, one coloured band each, e.g. 🥣🍌 for "Oatmeal with banana"), the day's total (and protein if macros are on), and a grid of meal
   cards (photo, or a coloured tile with the name; kcal under it). Tap a card to edit or delete it. A big **+** button.
2. **Add sheet**:
   - A search box. Your foods rank first, then recent items, then USDA. Match on name words. Show kcal per the default portion.
   - Picking a food shows its portions + a grams box + a quantity stepper. Live kcal. Save.
   - **Quick add**: a name (optional) and kcal.
   - **No photos** (decided 2026-12-03): cards are emoji tiles. Photos logged before then show until their day is cleared.
   - "Save as my food" checkbox.
3. **History**: the last 30 days as a list (total, item count, small thumbnails), and a 7-day average. Tap a day to
   open it in Today. **The log keeps a rolling 30 days**: entries and photos older than that are removed when the
   app opens, and Settings says so. (Decided 2026-12-02: people rarely look back more than a week, and it keeps
   photos from piling up on the phone.)
4. **Settings**: optional daily target, show macros, Export/Import, credits (USDA, later Open Food Facts), and a
   backup reminder that shows if `lastBackup` is more than 14 days ago.

### Backup

- Export: `calorie-gallery-YYYY-MM-DD.json` with entries + foods + prefs. Photos are left out in v0 (a zip with photos comes later).
- Import: merge by `id`. The newer `at` wins. Show counts before applying.

### Offline

The service worker caches the shell and `foods.json` (versioned by `v`). The app works fully in airplane mode.

### Demo

`?demo` loads 3 days of sample entries into memory (no IndexedDB writes), like `lift/?demo`.

### Built 2026-12-03

`foods.json` comes from **SR Legacy only** (`FoodData_Central_sr_legacy_food_csv_2018-04.zip`, 6.1 MB): 7,793 foods,
0.95 MB (0.2 MB gzipped). The Foundation download (`…foundation_food_csv_2026-10-29.zip`) was missing its
`food.csv`, `food_nutrient.csv` and `food_portion.csv`, so it was left out; add it when a complete release appears.
Portions: up to 5 per food, everyday ones first ("1 medium" before "1 cup, mashed"). Search ranks whole-word
matches and plain forms (raw, cooked) above brands, powders and mixes.

### v0 done when

- [ ] `build-foods.mjs` produces `foods.json` within the size goal. The counts are noted in the README.
- [ ] Searching "banana", "chicken breast" or "rice" finds a sensible top result in under 100 ms on a phone.
- [ ] Logging a food in 3 taps from the Add sheet (search → pick → save) works.
- [ ] Totals, editing, deleting and undo work. Days roll over at local midnight.
- [ ] Export, then wipe, then Import restores everything.
- [ ] Works offline after the first load. Lighthouse says it's installable.
- [ ] Unit tests for `logic.js`. A Playwright test for: add a USDA food, quick add, delete + undo, export/import.

## Repeating meals and targets (built 2026-12-03)

- **Select** on Today: pick cards, then **Log again** (or **Copy to today** on a past day), **Save as meal** or **Delete**,
  each with Undo. Copies get their own copy of the photo.
- **Saved meals**: a named group of items (default name from the time: Breakfast, Lunch, Dinner, Snack). Logging one
  ticks every item; untick what you skipped.
- **Add sheet, before typing**: Recent (last 7 days, one tap logs it again), Your meals, Your foods.
- **Edit**: Log again / Copy to today, Save to your foods.
- **Settings**: optional targets for calories, protein, carbs and fat, and a list of saved foods and meals to delete.
- **Rings** on Today for each target set. **Information only, never judgement**: same colours under or past a target,
  captions say "900 to target" / "340 past target", no red, no alarms, no good/bad foods.

## Portions and raw vs cooked (built 2026-12-03)

- **Amount + unit.** One amount box that takes decimals and fractions (1.5, 1/2, 1 1/2, ¾) and a unit: the food's
  portions, or a weight in **g** or **oz**. Switching unit keeps the same amount of food (1 cup = 164 g = 5.8 oz).
- **How it was prepared** is shown on every search result and portion sheet: *Dry, uncooked* (USDA's "raw" for beans,
  lentils, rice, pasta, oats and other grains), *Raw*, *Cooked* or *Canned*. Dry gets a note that cooked weighs 2 to 3
  times as much. When the same food exists other ways, the sheet shows a switcher (Dry 378 / Cooked 164 / Canned 139
  kcal per 100 g).
- Search ranks cooked beans and grains above their dry weight, and pushes brand names in capitals down.

## What you see (built 2026-12-03)

Eating-disorder friendly: **every number can be switched off** in Settings → What you see, one by one: calories,
protein, carbs, fat, rings toward targets, and daily totals in History. "Hide all numbers" and "Show everything" do
them all at once. Nothing is hidden until you choose.

- Whatever is off is hidden everywhere: Today, cards, History, search results, the portion and meal sheets, toasts,
  and the Quick add and Edit boxes. With calories off, Quick add logs by name alone.
- With every number off, Today shows only how many things are on the wall.
- Numbers are still saved, so switching one back on shows it for past entries too.
- Rings: calories big on top, protein, carbs and fat in a row below, each in its own colour. Past a target the ring is
  full and a thinner second lap shows how far past, in a deeper shade of the same colour. Captions say "900 to go" /
  "305 past". Never red.

## v1: barcode scanning

- A **Scan** button on the Add sheet. It uses `BarcodeDetector` (EAN-13, EAN-8, UPC-A, UPC-E) when it's available,
  otherwise the `barcode-detector` polyfill (MIT, ZXing in WebAssembly; 3.2.5 from jsDelivr, loaded only on the first scan). There is always a "type the
  number" box.
- Lookup (API **v3**, current; v2 is deprecated):
  `GET https://world.openfoodfacts.org/api/v3/product/<code>?fields=product_name,brands,nutriments,serving_size,serving_quantity`.
  The response is `{code, errors, product}`. Use `nutriments["energy-kcal_100g"]` (fall back to `energy_100g`, which is **kJ**, / 4.184), plus
  `proteins_100g`, `fat_100g`, `carbohydrates_100g`. If a product has no per-100 g numbers, use per-serving ones scaled by `serving_quantity`, then the
  `_prepared` ones (box mixes), named "…, prepared". Calories, protein, fat and carbs always come from the same set.
- Send the header `X-User-Agent: CalorieGallery/<version> (<repo URL>)`. A browser can't set `User-Agent`, but their
  CORS rules allow `X-User-Agent`. Use the repo URL as the contact, not a personal email.
- Point development and tests at **staging**, `https://world.openfoodfacts.net`, which needs HTTP basic auth `off`/`off`. Use
  production only in the released app. Playwright tests mock the response and never hit either server.
- Cache each result in a new `scans` store (key = barcode), so a repeat scan works offline and doesn't call the API.
  Each cached result is kept for **7 days** (decided 2026-12-03), then looked up again, so recipe changes and newly
  added products show up. Older ones are cleared when the app opens. If the lookup fails, a week-old answer is used.
  Raise the database to version 2.
- Not found or no kcal: offer quick add with the barcode attached. Your entry is saved to `foods` with `barcode` set,
  and that wins next time.
- **Attribution** (their terms ask for it in the UI, with links): on each scanned entry, "from Open Food Facts" linking to
  the product page. In Settings → Credits: "Contains data from Open Food Facts, available under the Open Database
  License", linking to https://openfoodfacts.org and the ODbL. Don't show their product images in v1, which avoids
  CC BY-SA image credits.
- **Rate limits** (checked 2026-12-01): 15 product reads a minute per IP, and 10 searches a minute. Going over gets a 503, and
  abuse can get an IP banned. Their rule is "1 API call = 1 real scan by a user". So:
  - one request per scan, only after a barcode is read, never while typing
  - no search API calls at all (it's slow, and they say not to use it for search-as-you-type), so the search
    box stays local only
  - a cache hit means no call
  - on a 503 or 429, show "try again in a minute", with no automatic retry loop
- **Share-alike:** the ODbL applies to a *public* adapted database. The cache on the device isn't public, and we
  don't publish scanned data, so nothing more is needed. If crew sync ever shares scanned foods, or we ship a
  bundled Open Food Facts extract, that data has to be offered under the ODbL. Ask reuse@openfoodfacts.org before doing either.

### v1 done when

- [ ] Scanning a real product on Android Chrome fills in the food in under 2 s.
- [ ] Scanning works on iPhone Safari through the fallback.
- [ ] Typing a code works everywhere.
- [ ] A second scan of the same code works offline.
- [ ] Not-found leads to quick add, and the next scan of that code uses your entry.

## Out of scope (later)

Crew sync (Supabase, text only), links to Lift and the recipe box, a zip backup with photos, a share
card, themes, and AI photo estimates (never on our dime).

## Diagnostics and versions (built 2026-12-05)

- **Diagnostics** (Settings, while there are only a few testers): a log kept on the phone of start-ups, updates, the camera and scanner (stream, track mute/end, whether the picture is moving, reader download, read errors), barcode lookups and any errors. **Show diagnostics** opens it with the device details on top and a **Copy** button, to paste into a message. Nothing is sent automatically; no food names or amounts are logged. The last 400 lines are kept.
- Later: set `ON_FOR_EVERYONE` in `diag.js` to false, and testers open the app once with `?debug` to switch it on for that device.
- **Version:** `sw.js` carries a fingerprint of every file the offline copy keeps. Phones only update when `sw.js` changes, so the fingerprint makes every change reach installed apps. After changing any app file, run `node calorie-gallery/tools/version.mjs`; a unit test (run on every PR) fails if you forget. The version shows at the bottom of Settings and in the diagnostics.
## Desktop layout

From 1000 px wide the app is laid out for a desktop, not as a stretched phone:

- A side rail on the left holds the logo and the screens (Today, History, Settings) instead of bottom tabs.
- Today has two columns: the day, its totals or rings and an **Add food** button in a sticky column, and the wall beside it with more frames per row. The floating + button is hidden.
- Settings flows into two columns; History stays a single readable column.
- Below 1000 px (tablets and phones) the layout is unchanged.

## Energy needs estimate (built 2026-12-05)

An optional helper for picking a calorie target. In Settings → Daily targets, **"Not sure? Estimate from your body and activity"** opens a sheet:

- Age, which formula to use (female, male, or prefer not to say, which uses the average), height, weight and activity level. lb/ft-in or kg/cm, defaulting by region, switchable.
- Shows **about N kcal a day** (TDEE: Mifflin–St Jeor resting energy × a standard activity factor, rounded to 10) and the resting figure, noting that such formulas are usually within about 10% either way.
- **Use as calorie target** fills the Calories target. Nothing typed in the sheet is saved: the app keeps no weight, height or age.
- Adults only (18+). Offered only while calories are shown. No weight-loss or weight-gain presets: any adjustment is the person's own edit to the target.

## Meal builder: staples (started 2026-12-11)

The meal builder suggests meals that fill what is left of your targets, from what you usually eat, a mix, or new foods. When it reaches past your own foods it draws on `calorie-gallery/staples.js`: 20 each of protein foods, grains and starches, fruit, vegetables, and fats, nuts and seeds, plus 14 dairy foods and milks. Each is pinned to a USDA id with a short name and an everyday portion. Groups say what a food mostly brings, never whether it is "good". Tests check every id and portion exists in the food list and that each food sits in the group its macros match.
