// "Export everything": every outing as a GPX file (an open format any app reads back, Footnotes
// included), plus outings.json with names, sports, numbers and settings. Exports are the full
// routes, ends included: they're your data. Names inside the export are neutral, so a rename of
// the app doesn't change what an export looks like.
import { fromColumns } from './track.js';
import { makeZip } from './zip.js';

export const FORMAT = 'outings-export';
const TYPE = { run: 'running', ride: 'cycling', walk: 'walking' };
const x = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));

export function toGpx(o, creator = 'outings') {
  const pts = fromColumns(o.points).map(p => {
    let s = `<trkpt lat="${p.lat}" lon="${p.lon}">`;
    if (p.ele != null) s += `<ele>${p.ele}</ele>`;
    if (p.t != null) s += `<time>${new Date(p.t).toISOString()}</time>`;
    if (p.hr != null) s += `<extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>${p.hr}</gpxtpx:hr></gpxtpx:TrackPointExtension></extensions>`;
    return s + '</trkpt>';
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="${x(creator)}" xmlns="http://www.topografix.com/GPX/1/1" xmlns:gpxtpx="http://www.garmin.com/xmlschemas/TrackPointExtension/v1">
<metadata><name>${x(o.name)}</name><time>${x(o.start)}</time></metadata>
<trk><name>${x(o.name)}</name><type>${TYPE[o.sport] ?? ''}</type><trkseg>
${pts.join('\n')}
</trkseg></trk>
</gpx>
`;
}

const slug = s => String(s).toLowerCase().normalize('NFKD').replace(/[^\w]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'outing';

// -> [{ name, bytes }]: outings/<date>-<name>.gpx for each outing, then outings.json.
export function exportFiles(outings, prefs, { app = null, now = new Date() } = {}) {
  const enc = new TextEncoder(), used = new Set(), files = [];
  for (const o of [...outings].sort((a, b) => a.start < b.start ? -1 : 1)) {
    let base = `${o.start.slice(0, 10)}-${slug(o.name)}`, name = base, k = 2;
    while (used.has(name)) name = `${base}-${k++}`;
    used.add(name);
    files.push({ name: `outings/${name}.gpx`, bytes: enc.encode(toGpx(o)) });
  }
  const { mapOk, ...keep } = prefs;   // "you said yes to maps once" isn't worth carrying to a new device
  const json = {
    format: FORMAT, version: 1, exported: now.toISOString(), app,
    prefs: keep,
    outings: outings.map(({ points, ...rest }) => rest),
  };
  files.push({ name: 'outings.json', bytes: enc.encode(JSON.stringify(json, null, 1)) });
  return files;
}

export const exportZip = (outings, prefs, opts = {}) => makeZip(exportFiles(outings, prefs, opts), opts.now);

// Reading an export's outings.json back: the settings to bring over (marked places are added to
// the ones already here, not swapped), or null when it isn't one of ours.
export function readExportJson(text, current) {
  let j;
  try { j = JSON.parse(text); } catch { return null; }
  if (j?.format !== FORMAT || typeof j.prefs !== 'object') return null;
  const p = j.prefs, out = { ...current };
  if (p.units === 'km' || p.units === 'mi') out.units = p.units;
  if (Number.isFinite(p.hideEnds) && p.hideEnds >= 0) out.hideEnds = p.hideEnds;
  if (typeof p.alwaysMap === 'boolean') out.alwaysMap = p.alwaysMap;
  const places = [...(current.places ?? [])];
  for (const pl of Array.isArray(p.places) ? p.places : []) {
    if (!Number.isFinite(pl?.lat) || !Number.isFinite(pl?.lon)) continue;
    if (!places.some(q => q.lat === pl.lat && q.lon === pl.lon)) places.push({ lat: pl.lat, lon: pl.lon, r: Number.isFinite(pl.r) ? pl.r : 500, label: String(pl.label ?? '') || undefined });
  }
  out.places = places;
  return { prefs: out, outings: Array.isArray(j.outings) ? j.outings.length : 0 };
}
