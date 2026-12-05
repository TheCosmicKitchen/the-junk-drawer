// Footnotes: reading GPX, TCX and FIT files, and unpacking .gz and .zip. Run: npm run test:unit
// Every coordinate here is made up (around 0,0 in the sea), never anyone's real route.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseXml, find, textOf } from '../../footnotes/core/xml.js';
import { parseGpx } from '../../footnotes/core/gpx.js';
import { parseTcx } from '../../footnotes/core/tcx.js';
import { parseFit, isFit } from '../../footnotes/core/fit.js';
import { unpack, readTrack } from '../../footnotes/core/unpack.js';
import { sportFrom } from '../../footnotes/core/sport.js';

const GPX = `<?xml version="1.0" encoding="UTF-8"?>
<!-- exported by some watch -->
<gpx version="1.1" creator="Test &amp; Co" xmlns="http://www.topografix.com/GPX/1/1"
     xmlns:gpxtpx="http://www.garmin.com/xmlschemas/TrackPointExtension/v1">
  <metadata><name>Meta name</name></metadata>
  <trk>
    <name>Morning &lt;loop&gt;</name>
    <type>running</type>
    <trkseg>
      <trkpt lat="0.0010" lon="0.0020"><ele>12.5</ele><time>2026-11-01T08:00:05Z</time>
        <extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>141</gpxtpx:hr></gpxtpx:TrackPointExtension></extensions></trkpt>
      <trkpt lat="0.0000" lon="0.0010"><ele>12.0</ele><time>2026-11-01T08:00:00Z</time></trkpt>
      <trkpt lon="0.0030"><time>2026-11-01T08:00:09Z</time></trkpt>
    </trkseg>
    <trkseg>
      <trkpt lat='0.0020' lon='0.0030'/>
    </trkseg>
  </trk>
</gpx>`;

test('the XML reader keeps text, attributes and entities, and drops namespace prefixes', () => {
  const doc = parseXml(GPX);
  assert.equal(doc.name, 'gpx');
  assert.equal(doc.attrs.creator, 'Test & Co');
  assert.equal(textOf(find(doc, 'hr')), '141');
  assert.equal(textOf(find(parseXml('<a><b><![CDATA[x < y]]></b></a>'), 'b')), 'x < y');
  assert.equal(parseXml('<a>&#65;&#x42;</a>').text, 'AB');
  assert.equal(parseXml('<a t="1 > 0"><b/></a>').children[0].name, 'b');
  assert.throws(() => parseXml('just text'));
});

test('a GPX track gives points in time order, with height and heart rate', () => {
  const t = parseGpx(GPX);
  assert.equal(t.sport, 'run');
  assert.equal(t.name, 'Morning <loop>');
  assert.equal(t.points.length, 3);   // the one without a latitude is dropped
  // one point has no time, so the order is left as it was in the file
  assert.deepEqual(t.points[0], { t: Date.UTC(2026, 10, 1, 8, 0, 5), lat: 0.001, lon: 0.002, ele: 12.5, hr: 141 });
  assert.deepEqual(t.points[2], { t: null, lat: 0.002, lon: 0.003, ele: null, hr: null });
});

test('GPX points are sorted by time when every point has one, and routes work without a track', () => {
  const g = GPX.replace(/<trkpt lon[^]*?<\/trkpt>/, '').replace(/<trkseg>\s*<trkpt lat='0.0020'[^]*?<\/trkseg>/, '');
  const t = parseGpx(g);
  assert.deepEqual(t.points.map(p => p.lat), [0, 0.001]);
  const rte = parseGpx('<gpx><rte><name>Plan</name><rtept lat="1" lon="2"/><rtept lat="1.1" lon="2"/></rte></gpx>');
  assert.equal(rte.points.length, 2);
  assert.equal(rte.sport, null);
  assert.throws(() => parseGpx('<kml/>'), /Not a GPX/);
});

test('sport words from files map to run, ride or walk', () => {
  for (const [w, s] of [['running', 'run'], ['Trail Running', 'run'], ['cycling', 'ride'], ['Biking', 'ride'], ['road_biking', 'ride'],
    ['walking', 'walk'], ['hiking', 'walk'], ['Other', null], ['', null], [undefined, null]]) assert.equal(sportFrom(w), s, w);
});

const TCX = `<?xml version="1.0"?>
<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2">
 <Activities><Activity Sport="Biking"><Id>2026-11-02T17:00:00Z</Id>
  <Lap StartTime="2026-11-02T17:00:00Z"><Track>
   <Trackpoint><Time>2026-11-02T17:00:00Z</Time><Position><LatitudeDegrees>0.01</LatitudeDegrees><LongitudeDegrees>0.02</LongitudeDegrees></Position>
     <AltitudeMeters>30</AltitudeMeters><HeartRateBpm><Value>120</Value></HeartRateBpm></Trackpoint>
   <Trackpoint><Time>2026-11-02T17:00:01Z</Time><HeartRateBpm><Value>121</Value></HeartRateBpm></Trackpoint>
  </Track></Lap>
  <Lap><Track>
   <Trackpoint><Time>2026-11-02T17:00:02Z</Time><Position><LatitudeDegrees>0.011</LatitudeDegrees><LongitudeDegrees>0.02</LongitudeDegrees></Position></Trackpoint>
  </Track></Lap>
 </Activity></Activities>
</TrainingCenterDatabase>`;

test('a TCX activity gives every positioned point across laps', () => {
  const t = parseTcx(TCX);
  assert.equal(t.sport, 'ride');
  assert.equal(t.points.length, 2);
  assert.deepEqual(t.points[0], { t: Date.UTC(2026, 10, 2, 17), lat: 0.01, lon: 0.02, ele: 30, hr: 120 });
  assert.equal(t.points[1].ele, null);
  assert.equal(parseTcx(TCX.replace('Biking', 'Other')).sport, null);
});

// ---- FIT, built byte by byte ----
const FIT_EPOCH = 631065600;
function fitFile(records, { big = false, compressed = false } = {}) {
  const out = [];
  const u8 = n => out.push(n & 0xFF);
  const u16 = n => big ? out.push((n >> 8) & 0xFF, n & 0xFF) : out.push(n & 0xFF, (n >> 8) & 0xFF);
  const u32 = n => { const b = [n & 0xFF, (n >>> 8) & 0xFF, (n >>> 16) & 0xFF, (n >>> 24) & 0xFF]; out.push(...(big ? b.reverse() : b)); };
  const s32 = n => u32(n >>> 0);
  // file_id (0) definition with a developer field, then data
  u8(0x40 | 0x20 | 1); u8(0); u8(big ? 1 : 0); u16(0); u8(1); u8(0); u8(1); u8(0x00);   // field 0: type, enum
  u8(1); u8(0); u8(2); u8(0);                                                         // one dev field, 2 bytes
  u8(1); u8(4); u8(0xAA); u8(0xBB);
  // record (20) definition, local 0: timestamp, lat, long, altitude, hr
  u8(0x40); u8(0); u8(big ? 1 : 0); u16(20); u8(5);
  for (const [num, size, type] of [[253, 4, 0x86], [0, 4, 0x85], [1, 4, 0x85], [2, 2, 0x84], [3, 1, 0x02]]) { u8(num); u8(size); u8(type); }
  // compressed-timestamp records need a definition without the timestamp: local 2
  u8(0x42); u8(0); u8(big ? 1 : 0); u16(20); u8(2); u8(0); u8(4); u8(0x85); u8(1); u8(4); u8(0x85);
  let ts = 0;
  for (const r of records) {
    if (compressed && ts) {
      u8(0x80 | (2 << 5) | (r.ts & 0x1F)); s32(r.lat); s32(r.lon);
    } else {
      u8(0); u32(r.ts); s32(r.lat); s32(r.lon); u16(r.alt ?? 0xFFFF); u8(r.hr ?? 0xFF);
    }
    ts = r.ts;
  }
  // session (18) with sport = 2 (cycling)
  u8(0x43); u8(0); u8(big ? 1 : 0); u16(18); u8(1); u8(5); u8(1); u8(0x00);
  u8(3); u8(2);
  const header = [14, 0x20, 0x08, 0x08, ...[out.length, out.length >> 8, out.length >> 16, out.length >> 24].map(x => x & 0xFF), 0x2E, 0x46, 0x49, 0x54, 0, 0];
  return new Uint8Array([...header, ...out, 0, 0]);
}
const deg = d => Math.round(d / (180 / 2 ** 31));

test('a FIT file gives its records as points, in either byte order', () => {
  const base = Date.UTC(2026, 10, 3, 7) / 1000 - FIT_EPOCH;
  const recs = [
    { ts: base, lat: deg(0.05), lon: deg(-0.04), alt: (21 + 500) * 5, hr: 150 },
    { ts: base + 1, lat: deg(0.0501), lon: deg(-0.04) },
    { ts: base + 2, lat: 0x7FFFFFFF, lon: 0x7FFFFFFF },   // no fix: dropped
  ];
  for (const big of [false, true]) {
    const bytes = fitFile(recs, { big });
    assert.ok(isFit(bytes));
    const t = parseFit(bytes);
    assert.equal(t.sport, 'ride');
    assert.equal(t.points.length, 2);
    assert.equal(t.points[0].t, Date.UTC(2026, 10, 3, 7));
    assert.ok(Math.abs(t.points[0].lat - 0.05) < 1e-6 && Math.abs(t.points[0].lon + 0.04) < 1e-6);
    assert.equal(t.points[0].ele, 21);
    assert.equal(t.points[0].hr, 150);
    assert.deepEqual([t.points[1].ele, t.points[1].hr], [null, null]);
  }
});

test('FIT compressed timestamps count on from the last full one, rolling over 32 seconds', () => {
  const base = 1_000_000_030;   // low five bits: 30
  const bytes = fitFile([
    { ts: base, lat: deg(0.1), lon: deg(0.1) },
    { ts: base + 1, lat: deg(0.1001), lon: deg(0.1) },   // offset 31
    { ts: base + 3, lat: deg(0.1002), lon: deg(0.1) },   // offset 1: rolled over
  ], { compressed: true });
  const t = parseFit(bytes);
  assert.deepEqual(t.points.map(p => p.t / 1000 - FIT_EPOCH), [base, base + 1, base + 3]);
  assert.throws(() => parseFit(new Uint8Array(20)), /Not a FIT/);
});

test('files are read by what is inside them, and .gz and .zip are unpacked', async () => {
  const enc = new TextEncoder();
  assert.equal(readTrack('x.txt', enc.encode('﻿' + GPX)).source, 'gpx');
  assert.equal(readTrack('x', enc.encode(TCX)).source, 'tcx');
  assert.equal(readTrack('a.fit', fitFile([{ ts: 1e9, lat: 0, lon: 0 }])).source, 'fit');
  assert.throws(() => readTrack('notes.txt', enc.encode('hello')), /Not a GPX, TCX or FIT/);

  const squash = async (bytes, f) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream(f))).arrayBuffer());
  const gz = await squash(fitFile([{ ts: 1e9, lat: 0, lon: 0 }]), 'gzip');
  const [one] = await unpack('ride.fit.gz', gz);
  assert.equal(one.name, 'ride.fit');
  assert.ok(isFit(one.bytes));

  const zip = makeZip([
    ['export/run.gpx', enc.encode(GPX), 0],
    ['export/ride.tcx', await squash(enc.encode(TCX), 'deflate-raw'), 8, enc.encode(TCX).length],
    ['export/old.fit.gz', gz, 0],
    ['__MACOSX/._run.gpx', enc.encode('junk'), 0],
    ['export/', new Uint8Array(), 0],
  ]);
  const files = await unpack('export.zip', zip);
  assert.deepEqual(files.map(f => f.name), ['run.gpx', 'ride.tcx', 'old.fit']);
  assert.deepEqual(files.map(f => readTrack(f.name, f.bytes).source), ['gpx', 'tcx', 'fit']);
});

// A minimal zip: local headers, central directory, end record (CRCs left at 0; we don't check them).
function makeZip(entries) {
  const enc = new TextEncoder();
  const parts = [], central = [];
  let off = 0;
  const le = (n, w) => Array.from({ length: w }, (_, i) => (n >>> (8 * i)) & 0xFF);
  for (const [name, data, method, rawSize = data.length] of entries) {
    const nb = enc.encode(name);
    const local = [...le(0x04034B50, 4), ...le(20, 2), 0, 0, ...le(method, 2), 0, 0, 0, 0, ...le(0, 4), ...le(data.length, 4), ...le(rawSize, 4), ...le(nb.length, 2), 0, 0];
    central.push([...le(0x02014B50, 4), ...le(20, 2), ...le(20, 2), 0, 0, ...le(method, 2), 0, 0, 0, 0, ...le(0, 4), ...le(data.length, 4), ...le(rawSize, 4),
      ...le(nb.length, 2), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...le(off, 4), ...nb]);
    parts.push(...local, ...nb, ...data);
    off += local.length + nb.length + data.length;
  }
  const cd = central.flat();
  return new Uint8Array([...parts, ...cd, ...le(0x06054B50, 4), 0, 0, 0, 0, ...le(entries.length, 2), ...le(entries.length, 2), ...le(cd.length, 4), ...le(off, 4), 0, 0]);
}
