// Footnotes: "export everything" makes open files that read back as the same outings.
// Run: npm run test:unit. Tracks are made up (in the sea near 0,0).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { crc32, makeZip } from '../../footnotes/core/zip.js';
import { exportFiles, exportZip, toGpx, readExportJson, FORMAT } from '../../footnotes/core/export.js';
import { unpack, readTrack } from '../../footnotes/core/unpack.js';
import { parseGpx } from '../../footnotes/core/gpx.js';
import { buildOuting } from '../../footnotes/core/outing.js';

const gpx = readFileSync(new URL('../fixtures/footnotes/loop.gpx', import.meta.url), 'utf8');
const run = { ...buildOuting(parseGpx(gpx), { source: 'gpx', file: 'loop.gpx' }), name: 'Loop & <friends>' };
const ride = buildOuting(parseGpx(gpx.replace('<type>running</type>', '<type>cycling</type>').replace(/2026-11-14/g, '2026-11-15')), { source: 'gpx' });
const withHr = buildOuting({ sport: 'walk', name: 'Walk', points: [
  { t: Date.UTC(2026, 0, 2, 9), lat: 0.02, lon: 0.02, ele: 3.5, hr: 101 },
  { t: Date.UTC(2026, 0, 2, 9, 0, 10), lat: 0.0201, lon: 0.02, ele: null, hr: null },
] });
const prefs = { units: 'mi', hideEnds: 200, places: [{ lat: 0.0101, lon: 0.0099, r: 400, label: 'Home' }], alwaysMap: false, mapOk: true };

test('crc32 matches the standard check value', () => {
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xCBF43926);
  assert.equal(crc32(new Uint8Array()), 0);
});

test('a zip we write is one we (and anyone) can read', async () => {
  const enc = new TextEncoder();
  const zip = makeZip([{ name: 'a/one.txt', bytes: enc.encode('one') }, { name: 'two.txt', bytes: enc.encode('twö') }]);
  const files = await unpack('x.zip', zip);
  assert.deepEqual(files.map(f => [f.name, new TextDecoder().decode(f.bytes)]), [['one.txt', 'one'], ['two.txt', 'twö']]);
});

test('every outing comes back from its GPX with the same id, name, sport and numbers', () => {
  for (const o of [run, ride, withHr]) {
    const back = buildOuting(readTrack('x.gpx', new TextEncoder().encode(toGpx(o))).track);
    assert.equal(back.id, o.id);
    assert.equal(back.name, o.name);
    assert.equal(back.sport, o.sport);
    assert.deepEqual(back.stats, o.stats);
    assert.deepEqual(back.points, o.points);
  }
  assert.match(toGpx(run), /<name>Loop &amp; &lt;friends&gt;<\/name>/);
});

test('the export holds a GPX per outing, named by day, and a JSON without the points', async () => {
  const twin = { ...run, id: 'other', start: run.start };   // same day and name: gets a suffix
  const files = exportFiles([ride, run, twin], prefs, { app: 'Footnotes', now: new Date(Date.UTC(2026, 11, 5)) });
  assert.deepEqual(files.map(f => f.name), [
    'outings/2026-11-14-loop-friends.gpx', 'outings/2026-11-14-loop-friends-2.gpx', 'outings/2026-11-15-test-loop.gpx', 'outings.json']);
  const json = JSON.parse(new TextDecoder().decode(files.at(-1).bytes));
  assert.equal(json.format, FORMAT);
  assert.equal(json.outings.length, 3);
  assert.equal(json.outings[0].points, undefined);
  assert.equal(json.prefs.mapOk, undefined);
  assert.deepEqual(json.prefs.places, prefs.places);

  const unpacked = await unpack('export.zip', exportZip([run, ride], prefs));
  assert.equal(unpacked.length, 3);
  const ids = unpacked.filter(f => f.name.endsWith('.gpx')).map(f => buildOuting(readTrack(f.name, f.bytes).track).id);
  assert.deepEqual(ids.sort(), [run.id, ride.id].sort());
});

test("an export's JSON brings settings over and adds its marked places to yours", () => {
  const json = new TextDecoder().decode(exportFiles([run], prefs).at(-1).bytes);
  const mine = { units: 'km', hideEnds: 300, places: [{ lat: 1, lon: 1, r: 500 }], alwaysMap: false, mapOk: false };
  const r = readExportJson(json, mine);
  assert.equal(r.outings, 1);
  assert.equal(r.prefs.units, 'mi');
  assert.equal(r.prefs.hideEnds, 200);
  assert.equal(r.prefs.mapOk, false);                 // never carried over
  assert.equal(r.prefs.places.length, 2);
  assert.equal(readExportJson(json, r.prefs).prefs.places.length, 2);   // importing twice adds nothing
  assert.equal(readExportJson('{"format":"other"}', mine), null);
  assert.equal(readExportJson('not json', mine), null);
});
