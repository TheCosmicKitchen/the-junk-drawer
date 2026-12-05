// TCX (Training Center XML) -> Track. Every Trackpoint with a Position, across all laps.
import { parseXml, child, find, findAll, textOf } from './xml.js';
import { sportFrom } from './sport.js';
import { num, time, finish } from './gpx.js';

export function parseTcx(text) {
  const doc = parseXml(text);
  if (doc.name !== 'TrainingCenterDatabase') throw new Error('Not a TCX file');
  const act = find(doc, 'Activity') ?? find(doc, 'Course');
  const points = [];
  for (const p of findAll(act, 'Trackpoint')) {
    const pos = child(p, 'Position');
    const lat = num(textOf(child(pos, 'LatitudeDegrees'))), lon = num(textOf(child(pos, 'LongitudeDegrees')));
    if (lat == null || lon == null) continue;
    const hr = num(textOf(child(child(p, 'HeartRateBpm'), 'Value')));
    points.push({ t: time(textOf(child(p, 'Time'))), lat, lon, ele: num(textOf(child(p, 'AltitudeMeters'))), hr: hr > 0 ? hr : null });
  }
  return finish({ sport: sportFrom(act?.attrs.Sport), name: textOf(child(act, 'Name')) || textOf(child(act, 'Notes')) || null, points });
}
