// What of a route may be drawn. The full points stay on the device for the numbers; anything drawn
// (thumbnail, route, map) goes through here first.
//   hide the ends     drop the first and last `ends` metres
//   marked places     drop every point within `r` metres of a place; the gap splits the line
import { haversine, profile } from './track.js';

export const DEFAULT_ENDS = 300, DEFAULT_RADIUS = 500;

// -> a list of pieces, each a list of points (two or more). Empty when nothing is left.
export function visible(points, { ends = DEFAULT_ENDS, places = [] } = {}) {
  if (points.length < 2) return [];
  let keep = points;
  if (ends > 0) {
    const { d } = profile(points);
    const total = d[d.length - 1];
    keep = points.filter((_, i) => d[i] >= ends && d[i] <= total - ends);
  }
  const pieces = [];
  let cur = [];
  for (const p of keep) {
    if (places.some(pl => haversine(p, pl) < (pl.r ?? DEFAULT_RADIUS))) {
      if (cur.length) pieces.push(cur);
      cur = [];
    } else cur.push(p);
  }
  if (cur.length) pieces.push(cur);
  return pieces.filter(pc => pc.length > 1);
}

// A place to mark from an outing's start, rounded so the stored value isn't a precise point.
export const placeAt = (p, r = DEFAULT_RADIUS) => ({ lat: Math.round(p.lat * 1e4) / 1e4, lon: Math.round(p.lon * 1e4) / 1e4, r });
