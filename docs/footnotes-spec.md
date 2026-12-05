# Footnotes spec (v1)

Footnotes is our own open-source log for runs, rides and walks. You bring files from a watch or
another app, and it draws the route, splits, pace and elevation, and finds your bests. It is its own
app in `footnotes/`, not part of Lift. The design mock is `docs/footnotes/mock.html`.

## First principle: you own your data

Footnotes is privacy-forward. Your outings are yours: they live where you put them, you can take
them with you, and you can delete them for real. Every feature is checked against this:

- **Works without an account.** Everything is on this device. Nothing needs a sign-in.
- **No tracking.** No analytics, no third-party scripts, no fonts or CDNs fetched from elsewhere.
- **Private by default.** Route ends are hidden and marked places (home, work) are blanked out of
  everything that's drawn. A map is only loaded when asked for, after saying what it reveals.
- **Delete means delete.** "Delete everything" clears the device's copy, and there's no other copy.
- **Take it with you.** Your files go in as open formats (GPX, TCX, FIT), and one click exports
  everything as open formats: a GPX per outing plus JSON for names and settings (see Export).
- **Sharing is opt-in, one outing at a time,** whenever it comes. It's never public by default.
- **A sync backend, if one comes, is optional.** The app keeps working without it, and it should be
  self-hostable.

Decisions made with the owner (2026-12-05):

- **Name: Footnotes.** **Look: a field notebook on topo paper.** Warm paper, ink, moss for runs,
  lake blue for rides, plum for walks and bests, faint contour lines behind routes. There's no orange.
- **v1 is on-device only.** No account, no backend, no sharing, no friends feed and no cheers.
  Everything stays in the browser on this device. The only network call is optional map tiles (see
  Map). A database may come later, so all storage goes through one small data layer
  (`store.js`); the screens never touch IndexedDB directly, and a sync backend can slot in behind it.
- **Easy to rename.** The name, short name and tagline live in one place (`brand.js`), used for the
  title, headings and file names. Storage keys and ids use a neutral internal prefix (`outings`),
  never the product name, so a rename doesn't strand anyone's data.
- **Import is the way in.** GPX, TCX and FIT files, one or many at once, also `.gz` and `.zip`.
  There's no live recording: a web app on a phone loses GPS when the screen turns off.
- **Private by default.** Routes are drawn with their ends hidden and marked places blanked out.
- **v1 has:** import, logbook, outing page, automatic bests, privacy trimming, an optional
  OpenStreetMap map, and export everything (added with the owner's OK the same day).
- **Not v1:** offline install (PWA), live recording, sharing, a database.
- **Never, without a separate design and patent check:** segments, leaderboards, heatmaps.
  We don't use Strava's API either: its terms limit showing data to others, and open files do the job.

## Not a copy

This is our own take on a common idea (a training log for GPS files). Use our own words: an
**outing**, the **logbook**, **bests**, **hide the ends**, **marked places**. Don't borrow another
product's name, colours, layouts, icons or wording. Users bring their own files, and we read open,
documented formats.

## Layout

```
footnotes/
  brand.js          the name, short name and tagline: the one place to rename the app
  index.html        app shell and CSS; loads app.js as a module
  app.js            screens and events (plain DOM, no framework, no build step)
  store.js          the data layer: IndexedDB, plus memoryStore() for ?demo (nothing saved)
  demo.js           made-up outings for ?demo
  map.js            loads Leaflet only when a map is asked for (PR 5)
  vendor/leaflet/   Leaflet 1.9.x, BSD-2, with its licence (PR 5)
  core/             pure modules: no DOM and no storage, unit-tested, reusable in a later toolbox
    xml.js                 tiny XML reader for GPX/TCX
    gpx.js tcx.js fit.js   file text or bytes  -> Track
    unpack.js              .gz/.zip -> files (DecompressionStream)
    track.js               distance, time, moving time, climb, splits, pace, sport guess
    bests.js               fastest stretch for set distances; longest; most climbing
    privacy.js             hide the ends, blank marked places
tests/unit/footnotes-*.test.mjs   node:test
tests/e2e/footnotes.spec.mjs      Playwright, against footnotes/?demo
```

Add a card to the root `index.html` and a row to `README.md`.

## Track (what every parser returns)

```js
{ sport: 'run' | 'ride' | 'walk' | null,   // from the file when it says, else null
  name: string | null,
  points: [{ t: ms since epoch | null, lat, lon, ele: m | null, hr: bpm | null }] }
```

- **GPX 1.1** (and 1.0): `trkpt` lat/lon, `ele`, `time`, heart rate from the Garmin
  `TrackPointExtension` `hr` (read any namespace prefix). Sport comes from `trk/type`
  (running, cycling/biking/ride, walking/hiking).
- **TCX**: `Trackpoint` with `Position`, `AltitudeMeters`, `Time`, `HeartRateBpm/Value`. Sport comes
  from `Activity@Sport` (Running, Biking; Other → null).
- **FIT**: our own small decoder for the documented binary layout. It handles normal and
  compressed-timestamp headers, definition messages in either byte order, and skips developer
  fields. It reads `record` (20) for timestamp, position (semicircles), altitude/enhanced altitude
  and heart rate, and `session` (18) or `sport` (12) for the sport. Invalid-value sentinels are dropped.
- Points without a position are dropped. Points are sorted by time when there's time.
- GPX and TCX go through a small XML reader of our own (`core/xml.js`, elements, attributes and
  text; namespace prefixes ignored). The same code runs in the browser and in Node's tests, with no
  `DOMParser` and no dependency.

## Outing (what is kept)

IndexedDB `outings` (a neutral name, not the product's), version 1. Stores: `outings` (keyPath `id`, index `start`) and `prefs`.

```js
{ id,                 // start time + point count + rounded distance: a re-import is skipped
  sport, name,        // editable on the outing page
  start: ISO, source: 'gpx' | 'tcx' | 'fit', file: original file name,
  points: { t: [], lat: [], lon: [], ele: [], hr: [] },   // columns, compact
  stats: { distance, elapsed, moving, climb, avgHr, maxHr },
  bests: { '1k': { time, from, to }, ... } }              // indices into points
```

The full points stay on this device. Everything that is *drawn* (thumbnail, route, map) uses the
trimmed points. Stats and bests use the full track.

Prefs: `units` ('km' | 'mi', default from the browser locale: `en-US` → mi), `hideEnds` (m,
default 300, 0 = off), `places` ([{ lat, lon, r }], default r 500 m), `alwaysMap` (false), `mapOk` (false until you agree to the first map).

## Maths (`core/track.js`)

- Distance: haversine on a 6 371 008.8 m sphere. A step faster than 100 km/h counts as a GPS jump
  and is skipped (both distance and time).
- Moving time: steps under 60 s at ≥ 0.5 m/s (run, walk) or ≥ 1 m/s (ride). Files without times
  have no time stats.
- Climb: a hysteresis of 3 m (a rise counts once the height is 3 m over the last low), so GPS noise
  doesn't add up.
- Splits: every whole km or mile, by the units pref. The time at each boundary is interpolated
  between points. Each split has its time, pace and height change, and the last part split is shown
  as it is.
- Pace for runs and walks (min/km or min/mi); speed for rides (km/h or mph).
- Sport guess, when the file doesn't say: median moving speed < 7 km/h → walk, < 16 → run, else
  ride. It can be changed on the outing page.

## Bests (`core/bests.js`)

- Fastest stretch of a set distance anywhere inside an outing. Two pointers over cumulative distance
  and time, with the start interpolated, in O(n).
  - Run: 1 km, 1 mile, 5 km, 10 km, half marathon (21.0975 km), marathon (42.195 km).
  - Ride: 10 km, 20 km, 40 km, 100 km.
  - Walk: none timed.
- Per sport: longest (distance) and most climbing.
- The Bests screen shows all time and this year. An outing that sets one gets a plum "new" mark. It
  is all recomputed from the kept outings, so deleting an outing just works.

## Privacy (`core/privacy.js`)

- **Hide the ends:** drop the first and last `hideEnds` metres of the route.
- **Marked places:** drop every point within `r` of a marked place. A gap splits the line, so the
  route is drawn as a list of pieces. Mark one from an outing ("Mark this start as a place"). There's
  no map needed, and you can remove marks in Settings.
- If nothing is left after trimming, draw no route and say why.

## Screens

Four tabs: **Logbook · Bests · Add · Settings**.

- **Logbook:** this week's distance, moving time and climb, with a Mon–Sun strip. Below it, outings
  newest first: a sport tag, day and time, name, three numbers, and a route thumbnail drawn as a
  shape on paper (no map, no place names). Months are grouped when you scroll back.
- **Outing:** the route on contour paper (trimmed); a "Show map" button (PR 5); the headline
  numbers; an elevation profile; a splits table with the fastest split in plum; heart rate when there
  is any; bests set here; edit name and sport; mark start as a place; delete.
- **Bests:** by sport, all time / this year, each linking to its outing.
- **Add:** a file drop zone and picker (multiple; `.gpx .tcx .fit .gz .zip`). Each file shows a line
  with its result (added / already here / couldn't read, and why).
- **Settings:** units, hide-the-ends distance, marked places, always show map, and "Delete
  everything on this device".

Look: system fonts, tabular numbers, light and dark (dark is ink-blue paper, not black). Phone
first, and it reads well at 1440 wide (centered column, about 720 px).

## Map (PR 5)

- Leaflet, vendored, loaded only on "Show map" (or when `alwaysMap` is on).
- Tiles: `tile.openstreetmap.org` with the attribution "© OpenStreetMap contributors" linked to
  the copyright page. That's light use under the OSM tile policy: on demand only, no prefetching, no
  offline download. The tile URL is one constant, so it can be pointed at another provider later.
- The map fits the trimmed route. Showing a map tells the tile server roughly where the route is,
  so the button says so the first time.

## Export (PR 6)

- Settings → **Export everything** downloads `<slug>-export-YYYY-MM-DD.zip` (slug from `brand.js`):
  `outings/<date>-<name>.gpx` per outing (whole routes, ends included: they're yours; heart rate in
  the TrackPointExtension) and `outings.json` (`format: "outings-export"`, v1: names, sports,
  numbers, settings, no points).
- Add reads the zip back. Outings keep their ids, so ones already here say so. The JSON brings units,
  hidden ends and marked places over; marked places are added, not swapped. The one-time map "yes"
  isn't carried.
- Our own zip writer (`core/zip.js`, stored entries, CRC-32). No library.

## Demo and tests

- `?demo`: six made-up outings around a public park (synthetic shapes, not anyone's real routes),
  kept in memory only.
- Unit: each parser on a small fixture (GPX with HR, TCX, a FIT built in the test from bytes);
  distance, moving time, climb with noise, splits at km and mile, bests windows (including an
  interpolated start), sport guess; hide the ends and marked-place gaps.
- e2e (phone and desktop): the logbook draws; an outing shows splits; Bests lists the demo bests;
  importing a GPX fixture adds an outing and a second import of it says "already here"; no console
  errors.

## PRs

1. This spec and the mock.
2. `core/` parsers + unpack + unit tests.
3. `core/` track maths, bests, privacy + unit tests.
4. The app: shell, store, demo, Logbook, Outing, Bests, Add, Settings, e2e, root card and README.
5. The optional OpenStreetMap map (vendored Leaflet).
6. Export everything (GPX + JSON), and reading it back.
