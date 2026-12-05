// Footnotes: a parsed track becomes an outing to keep. Run: npm run test:unit
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseGpx } from '../../footnotes/core/gpx.js';
import { buildOuting, withSport, defaultName } from '../../footnotes/core/outing.js';
import { fromColumns } from '../../footnotes/core/track.js';

const gpx = readFileSync(new URL('../fixtures/footnotes/loop.gpx', import.meta.url), 'utf8');

test('an outing keeps its numbers, bests and points, and the same file gives the same id', () => {
  const o = buildOuting(parseGpx(gpx), { source: 'gpx', file: 'loop.gpx' });
  assert.equal(o.sport, 'run');
  assert.equal(o.name, 'Test loop');
  assert.equal(o.start, '2026-11-14T15:00:00.000Z');
  assert.ok(Math.abs(o.stats.distance - 3000) < 5, String(o.stats.distance));
  assert.equal(o.stats.elapsed, 900);
  assert.deepEqual(Object.keys(o.bests).sort(), ['1k', '1mi', 'climb', 'longest']);
  assert.equal(o.bests['1k'].time, 300);
  assert.equal(fromColumns(o.points).length, 151);
  assert.equal(buildOuting(parseGpx(gpx)).id, o.id);
});

test('a track with no name or sport gets a guessed sport and a plain name', () => {
  const t = parseGpx(gpx.replace('<name>Test loop</name><type>running</type>', ''));
  const o = buildOuting(t);
  assert.equal(o.sport, 'run');                 // 12 km/h
  assert.equal(o.name, defaultName('run', Date.parse(o.start)));
  assert.match(o.name, /day run$/);
  assert.throws(() => buildOuting({ sport: null, name: null, points: [] }), /No route/);
});

test('changing the sport works the bests out again, and renames a plain name', () => {
  const o = buildOuting(parseGpx(gpx.replace('<name>Test loop</name>', '')));
  const ride = withSport(o, 'ride');
  assert.equal(ride.sport, 'ride');
  assert.match(ride.name, /day ride$/);
  assert.equal(ride.bests['1k'], undefined);
  assert.equal(withSport(buildOuting(parseGpx(gpx)), 'walk').name, 'Test loop');
});
