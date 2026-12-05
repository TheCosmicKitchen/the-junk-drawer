// GPX 1.0 and 1.1 -> Track. Track points (or route points when there is no track), with height,
// time and heart rate from the common TrackPointExtension (any namespace prefix).
import { parseXml, child, children, find, findAll, textOf } from './xml.js';
import { sportFrom } from './sport.js';

export function parseGpx(text) {
  const gpx = parseXml(text);
  if (gpx.name !== 'gpx') throw new Error('Not a GPX file');
  const trk = child(gpx, 'trk');
  let pts = findAll(trk, 'trkpt');
  if (!pts.length) pts = findAll(child(gpx, 'rte'), 'rtept');
  const points = [];
  for (const p of pts) {
    const lat = +p.attrs.lat, lon = +p.attrs.lon;
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || p.attrs.lat == null || p.attrs.lon == null) continue;
    const ele = num(textOf(child(p, 'ele')));
    const t = time(textOf(child(p, 'time')));
    const hr = num(textOf(find(child(p, 'extensions'), 'hr')));
    points.push({ t, lat, lon, ele, hr: hr > 0 ? Math.round(hr) : null });
  }
  return finish({
    sport: sportFrom(textOf(child(trk, 'type'))),
    name: textOf(child(trk, 'name')) || textOf(child(child(gpx, 'metadata'), 'name')) || null,
    points,
  });
}

export const num = s => s === '' || s == null ? null : (Number.isFinite(+s) ? +s : null);
export const time = s => { const t = s ? Date.parse(s) : NaN; return Number.isFinite(t) ? t : null; };

// Sorted by time when every point has one.
export function finish(track) {
  if (track.points.length && track.points.every(p => p.t != null)) track.points.sort((a, b) => a.t - b.t);
  return track;
}
