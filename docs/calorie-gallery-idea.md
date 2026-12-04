# CalorieGallery (idea)

A calorie log that's **free, open source and easy**. A companion to the lift app (The Church of
Iron), but its own app in its own folder (`calorie-gallery/`), usable by someone who never lifts.

The name is the pitch: your day is a **gallery of meal cards**, each with an optional photo and a
calorie number. The photo is the memory aid ("what was that?"); the number is the log.

Status: idea. Nothing built yet. The decisions below are proposals to argue with.

## What the three goals mean

| Goal | What it means in practice |
|---|---|
| **Free** | Costs nothing to use, for anyone, ever. No paid food APIs, no AI calls on our dime, no server we pay for. GitHub Pages hosting, like the rest of the drawer. |
| **Open source** | Code in this public repo. Food data only from sources we may redistribute, with attribution. Anyone can fork it and point it at their own backend. |
| **Easy** | A meal logged in under 10 seconds. A rough "about 600" entry is always allowed: easy beats exact, and a rough log you keep beats a precise one you quit. |

## The tradeoffs

These are where the three goals pull against each other. Each row has a recommendation and what
it costs us.

| # | Decision | Recommendation | What we give up |
|---|---|---|---|
| 1 | **Where the log lives** | **Local-first.** Everything in the browser (IndexedDB), works offline as a PWA, with Export/Import as a JSON file for backups and moving phones. No account needed. | A stranger's log doesn't follow them between devices unless they export/import. Clearing site data loses it (we nag about backups). |
| 2 | **Sync for the crew** | Optional sign-in with the **existing lift account**, syncing entries (text and numbers only) to the junk-drawer Supabase, within its 3-account limit and rate limits. Strangers never get accounts; forks can bring their own Supabase. | Sync is only for us. The public app is single-device. |
| 3 | **Photos** | **Photos stay on the device.** Shrunk (about 512 px, WebP) and stored in IndexedDB beside the entry. The Supabase rule is *text only, no storage buckets, ever* (`supabase/README.md`), and it stays that way. | Photos don't sync, even for the crew; a synced entry shows on another device without its picture. Export can bundle photos in a zip. |
| 4 | **Food database** | Three layers, all free and redistributable: **(a)** a bundled list of common generic foods from **USDA FoodData Central** (public domain/CC0), shipped as static JSON so search works offline with no API key; **(b)** **Open Food Facts** for barcodes (free, no key; ODbL, so we credit it and don't re-host their data as our own database); **(c)** **your own foods and meals**, which quickly become most of what you log. | No restaurant chains or big branded coverage like paid databases (Nutritionix, FatSecret, MyFitnessPal's). Open Food Facts is crowd-sourced, so some entries are wrong; we show where a number came from and let you fix your copy. |
| 5 | **AI "snap a photo, get calories"** | **Not in the free app.** It costs money per photo and is often off by a lot. Maybe later as bring-your-own-key, clearly labelled as a guess. | The flashiest feature. "Gallery" is about remembering, not estimating. |
| 6 | **Barcode scanning** | The browser's `BarcodeDetector` where it exists (Chrome on Android), a small open-source fallback (ZXing, Apache-2.0) elsewhere, and always a box to type the digits. | iPhone scanning is slower and fussier (Safari has no `BarcodeDetector`). |
| 7 | **How precise** | **Calories first.** Protein/carbs/fat optional per entry; protein gets a daily line because lifters care. No micronutrients. | Not a tool for tracking sodium, fibre or vitamins. |
| 8 | **Licence** | MIT for the code (or match whatever the repo settles on); an attributions page for USDA and Open Food Facts. | Nothing real. |

## How it's a companion to Lift

Separate app, separate folder, separate manifest and home-screen icon. Neither needs the other.
When you're signed in to both, small read-only bridges:

- **Bodyweight**: show the latest weigh-in from Lift beside the day's calories (if Lift has it), or
  log it here and Lift can read it.
- **Training days**: mark days with a workout, so "ate more on leg day" is visible.
- **Recipe box**: a recipe with calories per serving can be logged as one tap; "I made this" could
  offer to log a serving.

Bridges only read the other app's data; they never write to it (same rule as Lift's widgets).

## Being kind about it

Calorie apps can feed bad habits. Defaults that help:

- No red numbers, no "over budget" alarms, no streak-breaking guilt.
- A daily target is optional and can be hidden entirely.
- "I didn't log today" is a fine day, not a gap to fill.

## First version (MVP)

1. **Today**: a grid of meal cards (photo or a coloured tile with the food name), total at the top.
2. **Add**: one sheet with search (bundled foods + your foods), barcode, quick "about N kcal", and
   take/pick a photo. Remembers recent and frequent items.
3. **Your foods**: save any entry, or a group of entries as a meal ("usual breakfast").
4. **History**: a calendar of days, each a small gallery; a 7-day average line.
5. **Backup**: export/import JSON (and a zip with photos).
6. **Demo**: `calorie-gallery/?demo`, like Lift.

Later: crew sync (needs a migration in `supabase/sql/`), Lift/recipe bridges, a share card for a
day, themes shared with Lift.

## Open questions

1. Should crew sync be in v1, or is local-first plus export enough to start?
2. Is it fine that photos never leave the phone, even for the crew?
3. Daily target: off by default, or asked for on first run?
4. Do we want a shared look with Lift's themes, or its own style?
