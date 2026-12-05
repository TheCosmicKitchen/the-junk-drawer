// Bests: the fastest stretch of set distances inside any outing, plus the longest and the most
// climbing, per sport. Worked out from the outings themselves, so deleting one just works.
import { profile, stats } from './track.js';

export const DISTANCES = {
  run: [['1k', 1000], ['1mi', 1609.344], ['5k', 5000], ['10k', 10000], ['half', 21097.5], ['marathon', 42195]],
  ride: [['10k', 10000], ['20k', 20000], ['40k', 40000], ['100k', 100000]],
  walk: [],
};
export const LABELS = { '1k': '1 km', '1mi': '1 mile', '5k': '5 km', '10k': '10 km', '20k': '20 km', '40k': '40 km', '100k': '100 km',
  half: 'Half marathon', marathon: 'Marathon', longest: 'Longest', climb: 'Most climbing' };

// Fastest time (s) to cover `meters`, with the start interpolated between points:
// { time, from, to } (point indices), or null when the outing is shorter or has no times.
// Two pointers over cumulative distance, O(n).
export function fastest(prof, meters) {
  const { d, t } = prof;
  const n = d.length;
  if (!t || n < 2 || d[n - 1] < meters) return null;
  let best = null, i = 0;
  for (let j = 1; j < n; j++) {
    const s = d[j] - meters;                    // where the stretch ending at j starts
    if (s < 0) continue;
    while (i + 1 < j && d[i + 1] <= s) i++;
    const span = d[i + 1] - d[i];
    const ts = span > 0 ? t[i] + (t[i + 1] - t[i]) * (s - d[i]) / span : t[i];
    const time = t[j] - ts;
    if (time > 0 && (!best || time < best.time)) best = { time, from: i, to: j };
  }
  return best;
}

// Everything an outing could set: { key: value } with seconds for distances, metres for
// longest and climb. Keys are per sport (see DISTANCES).
export function outingBests(points, sport, st = stats(points, sport)) {
  const prof = profile(points);
  const out = {};
  for (const [key, m] of DISTANCES[sport] ?? []) {
    const f = fastest(prof, m);
    if (f) out[key] = { time: Math.round(f.time), from: f.from, to: f.to };
  }
  if (st.distance > 0) out.longest = { dist: Math.round(st.distance) };
  if (st.climb > 0) out.climb = { rise: Math.round(st.climb) };
  return out;
}

const better = (key, a, b) => key === 'longest' ? a.dist > b.dist : key === 'climb' ? a.rise > b.rise : a.time < b.time;
export const valueOf = (key, v) => key === 'longest' ? v.dist : key === 'climb' ? v.rise : v.time;

// The standing bests from outings ({ id, sport, start (ISO), bests }), optionally only those
// starting on or after `since` (ISO). -> { sport: { key: { ...value, id, start } } }
export function standing(outings, since = null) {
  const out = {};
  for (const o of outings) {
    if (since && o.start < since) continue;
    const s = (out[o.sport] ??= {});
    for (const [key, v] of Object.entries(o.bests ?? {})) {
      const cur = s[key];
      if (!cur || better(key, v, cur) || (valueOf(key, v) === valueOf(key, cur) && o.start < cur.start))
        s[key] = { ...v, id: o.id, start: o.start };
    }
  }
  return out;
}

// Which bests each outing set when it happened (beat everything before it of the same sport):
// -> Map(id -> [key]). The first outing of a sport sets all of its own.
export function setWhen(outings) {
  const run = {}, out = new Map();
  for (const o of [...outings].sort((a, b) => a.start < b.start ? -1 : a.start > b.start ? 1 : 0)) {
    const s = (run[o.sport] ??= {});
    const keys = [];
    for (const [key, v] of Object.entries(o.bests ?? {})) {
      if (!s[key] || better(key, v, s[key])) { s[key] = v; keys.push(key); }
    }
    out.set(o.id, keys);
  }
  return out;
}
