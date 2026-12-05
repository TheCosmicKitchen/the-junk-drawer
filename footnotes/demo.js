// Made-up outings for ?demo: wobbly loops around a big public park, drawn by a seeded random walk.
// They aren't anyone's real routes. Kept in memory only.
import { buildOuting } from './core/outing.js';

const PARK = { lat: 37.7694, lon: -122.4862 };   // Golden Gate Park, San Francisco (a public place)
const M_LAT = 111320;

function rng(seed) {   // mulberry32
  return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

// A loop of about `dist` metres, at `v` m/s give or take, starting `daysAgo` days back at `hour`.
function loop({ seed, dist, v, daysAgo, hour, hr = 0, hills = 20, lead = 0 }) {
  const r = rng(seed), step = 10, n = Math.round(dist / step);
  const start = new Date();
  start.setDate(start.getDate() - daysAgo);
  start.setHours(hour, Math.floor(r() * 50), 0, 0);
  const m = M_LAT * Math.cos(PARK.lat * Math.PI / 180);
  let x = (r() - 0.5) * 2000, y = (r() - 0.5) * 800, a = r() * 6.28, t = start.getTime();
  const wob = 1 + r() * 2, ph = r() * 6;
  const points = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    a = 2 * Math.PI * f + 0.7 * Math.sin(f * 6.28 * wob + ph) + (r() - 0.5) * 0.15;
    x += Math.cos(a) * step; y += Math.sin(a) * step;
    const pace = v * (1 + 0.08 * Math.sin(f * 40 + seed) + (f > lead && f < lead + 0.25 ? 0.12 : 0));
    t += step / pace * 1000;
    const ele = 40 + hills * Math.sin(f * 6.28 * 2 + seed) + hills * 0.4 * Math.sin(f * 50) + r() * 0.8;
    points.push({ t: Math.round(t), lat: PARK.lat + y / M_LAT, lon: PARK.lon + x / m, ele, hr: hr ? Math.round(hr + 12 * Math.sin(f * 9) + r() * 3) : null });
  }
  return points;
}

const PLAN = [
  { sport: 'run', name: 'Long one by the lake', seed: 7, dist: 12100, v: 3.05, daysAgo: 1, hour: 7, hr: 152 },
  { sport: 'ride', name: 'Commute home', seed: 3, dist: 6300, v: 6.1, daysAgo: 3, hour: 17, hills: 12 },
  { sport: 'walk', name: null, seed: 11, dist: 3000, v: 1.42, daysAgo: 5, hour: 12, hills: 6 },
  { sport: 'run', name: 'Quick five', seed: 21, dist: 5200, v: 3.4, daysAgo: 8, hour: 6, hr: 160, lead: 0.3 },
  { sport: 'run', name: null, seed: 5, dist: 10300, v: 3.1, daysAgo: 16, hour: 8, hr: 149 },
  { sport: 'ride', name: 'Out past the windmills', seed: 13, dist: 42000, v: 7.2, daysAgo: 40, hour: 9, hills: 35 },
];

export function demoOutings() {
  return PLAN.map(p => buildOuting({ sport: p.sport, name: p.name, points: loop(p) }, { source: 'gpx', file: 'demo' }));
}
