// The numbers behind an outing: distance, time, moving time, climb, splits and a sport guess.
// Pure functions over a list of points { t (ms or null), lat, lon, ele (m or null), hr (bpm or null) }.

const R = 6371008.8;                     // mean Earth radius, m
const JUMP = 100 / 3.6;                  // a step faster than 100 km/h is a GPS jump
const PAUSE = 60;                        // s: a longer gap between points is a pause
const MOVING = { run: 0.5, walk: 0.5, ride: 1 };   // m/s
const CLIMB_STEP = 3;                    // m of hysteresis for climb
export const KM = 1000, MILE = 1609.344;

const rad = d => d * Math.PI / 180;
export function haversine(a, b) {
  const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export const hasTime = points => points.length > 1 && points.every(p => p.t != null);

// Cumulative distance (m) and time (s from the first point, or null without times) at each point.
// A GPS jump adds no distance.
export function profile(points) {
  const n = points.length, d = new Float64Array(n);
  const timed = hasTime(points);
  const t = timed ? new Float64Array(n) : null;
  for (let i = 1; i < n; i++) {
    let step = haversine(points[i - 1], points[i]);
    if (timed) {
      t[i] = (points[i].t - points[0].t) / 1000;
      const dt = t[i] - t[i - 1];
      if (dt > 0 && step / dt > JUMP) step = 0;
    }
    d[i] = d[i - 1] + step;
  }
  return { d, t };
}

// Total climb in metres, with hysteresis so noise doesn't add up: once the height is CLIMB_STEP
// over the lowest point since the last top, the rise counts, and keeps counting while it rises.
export function climb(eles) {
  const e = eles.filter(x => x != null);
  if (e.length < 2) return 0;
  let gain = 0, up = false, low = e[0], peak = e[0];
  for (const x of e) {
    if (up) {
      if (x > peak) { gain += x - peak; peak = x; } else if (x <= peak - CLIMB_STEP) { up = false; low = x; }
    } else {
      if (x < low) low = x; else if (x >= low + CLIMB_STEP) { up = true; gain += x - low; peak = x; }
    }
  }
  return gain;
}

export function stats(points, sport) {
  const { d, t } = profile(points);
  const n = points.length;
  const distance = n ? d[n - 1] : 0;
  let moving = null, elapsed = null;
  if (t) {
    elapsed = t[n - 1];
    moving = 0;
    const min = MOVING[sport] ?? MOVING.run;
    for (let i = 1; i < n; i++) {
      const dt = t[i] - t[i - 1], dd = d[i] - d[i - 1];
      if (dt > 0 && dt < PAUSE && dd / dt >= min) moving += dt;
    }
  }
  const hrs = points.map(p => p.hr).filter(h => h > 0);
  return {
    distance, elapsed, moving,
    climb: climb(points.map(p => p.ele)),
    avgHr: hrs.length ? Math.round(hrs.reduce((a, b) => a + b, 0) / hrs.length) : null,
    maxHr: hrs.length ? Math.max(...hrs) : null,
  };
}

// The value of `ys` at distance `x`, interpolated along cumulative distances `xs` (sorted).
// `ys` entries may be null: the nearest known values around x are used.
export function at(xs, ys, x) {
  const n = xs.length;
  let lo = 0, hi = n - 1;
  while (lo < n && ys[lo] == null) lo++;
  while (hi >= 0 && ys[hi] == null) hi--;
  if (lo > hi) return null;
  if (x <= xs[lo]) return ys[lo];
  if (x >= xs[hi]) return ys[hi];
  while (hi - lo > 1) {
    let m = (lo + hi) >> 1;
    while (m > lo && ys[m] == null) m--;          // step back to a point with a value
    if (m === lo) { m = (lo + hi) >> 1; while (m < hi && ys[m] == null) m++; if (m === hi) break; }
    if (xs[m] <= x) lo = m; else hi = m;
  }
  const span = xs[hi] - xs[lo];
  return span > 0 ? ys[lo] + (ys[hi] - ys[lo]) * (x - xs[lo]) / span : ys[lo];
}

// Splits every `unit` metres (KM or MILE): [{ n, dist (m), time (s or null), rise (m or null) }].
// The last part split is included when it's at least 1% of a unit.
export function splits(points, unit = KM) {
  if (points.length < 2) return [];
  const { d, t } = profile(points);
  const ele = points.map(p => p.ele);
  const hasEle = ele.some(e => e != null);
  const total = d[d.length - 1], out = [];
  for (let start = 0, n = 1; start < total; start += unit, n++) {
    const end = Math.min(total, start + unit);
    if (end - start < unit * 0.01) break;
    out.push({
      n, dist: end - start,
      time: t ? at(d, t, end) - at(d, t, start) : null,
      rise: hasEle ? at(d, ele, end) - at(d, ele, start) : null,
    });
  }
  return out;
}

// Seconds per unit (pace) and units per hour (speed).
export const pace = (dist, secs, unit = KM) => dist > 0 && secs ? secs / (dist / unit) : null;
export const speed = (dist, secs, unit = KM) => secs > 0 ? (dist / unit) / (secs / 3600) : null;

// When a file doesn't say: the median moving speed decides (km/h): < 7 walk, < 16 run, else ride.
export function guessSport(points) {
  const { d, t } = profile(points);
  if (!t) return 'run';
  const v = [];
  for (let i = 1; i < points.length; i++) {
    const dt = t[i] - t[i - 1];
    if (dt > 0 && dt < PAUSE) { const s = (d[i] - d[i - 1]) / dt; if (s >= 0.3) v.push(s * 3.6); }
  }
  if (!v.length) return 'walk';
  v.sort((a, b) => a - b);
  const m = v[v.length >> 1];
  return m < 7 ? 'walk' : m < 16 ? 'run' : 'ride';
}

// Kept on the device as columns (smaller than one object per point).
export function toColumns(points) {
  const c = { t: [], lat: [], lon: [], ele: [], hr: [] };
  for (const p of points) {
    c.t.push(p.t); c.lat.push(+p.lat.toFixed(6)); c.lon.push(+p.lon.toFixed(6));
    c.ele.push(p.ele == null ? null : Math.round(p.ele * 10) / 10); c.hr.push(p.hr);
  }
  return c;
}
export const fromColumns = c => c.lat.map((lat, i) => ({ t: c.t[i], lat, lon: c.lon[i], ele: c.ele[i], hr: c.hr[i] }));
