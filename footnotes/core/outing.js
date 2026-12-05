// A Track (from a parser) -> an outing to keep: its numbers and bests worked out once, its points
// stored as columns. Pure, so the demo and the tests build outings the same way the app does.
import { stats, guessSport, toColumns, fromColumns } from './track.js';
import { outingBests } from './bests.js';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WORD = { run: 'run', ride: 'ride', walk: 'walk' };

export function buildOuting(track, { source = null, file = null, fallbackStart = null } = {}) {
  const points = track.points;
  if (points.length < 2) throw new Error('No route in this file');
  const sport = track.sport ?? guessSport(points);
  const st = stats(points, sport);
  const t0 = points[0].t ?? fallbackStart ?? null;
  const start = new Date(t0 ?? 0).toISOString();
  return {
    id: `${t0 ?? 'x' + Math.round(points[0].lat * 1e5) + Math.round(points[0].lon * 1e5)}-${points.length}-${Math.round(st.distance)}`,
    sport,
    name: track.name?.trim() || defaultName(sport, t0),
    start, source, file,
    points: toColumns(points),
    stats: roundStats(st),
    bests: outingBests(points, sport, st),
  };
}

// The sport changed on the outing page: numbers and bests that depend on it are worked out again.
export function withSport(outing, sport) {
  const points = fromColumns(outing.points);
  const st = stats(points, sport);
  const renamed = outing.name === defaultName(outing.sport, Date.parse(outing.start));
  return { ...outing, sport, name: renamed ? defaultName(sport, Date.parse(outing.start)) : outing.name,
    stats: roundStats(st), bests: outingBests(points, sport, st) };
}

export function defaultName(sport, t) {
  const word = WORD[sport] ?? 'outing';
  return t == null ? word[0].toUpperCase() + word.slice(1) : `${DAYS[new Date(t).getDay()]} ${word}`;
}

function roundStats(s) {
  return { ...s, distance: Math.round(s.distance), climb: Math.round(s.climb),
    elapsed: s.elapsed == null ? null : Math.round(s.elapsed), moving: s.moving == null ? null : Math.round(s.moving) };
}
