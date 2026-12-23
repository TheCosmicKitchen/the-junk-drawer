// The plate loader: what to put on each side of the bar, as a picture and in words.
import * as L from './logic.js';

export const BARS = { lb: [45, 35, 15], kg: [20, 15, 10] };
// Each plate's height in the picture (the tallest is 100) and its color, close to a gym's own.
const LOOK = {
  lb: { 45: [100, '#2f6fc4'], 35: [88, '#e0b12c'], 25: [74, '#3c9a5b'], 10: [56, '#e8e6e1'], 5: [44, '#6f7480'], 2.5: [34, '#b9bec8'] },
  kg: { 25: [100, '#c8423b'], 20: [100, '#2f6fc4'], 15: [88, '#e0b12c'], 10: [74, '#3c9a5b'], 5: [56, '#e8e6e1'], 2.5: [44, '#6f7480'], 1.25: [34, '#b9bec8'] },
};
const DARK_INK = new Set(['#e0b12c', '#e8e6e1', '#b9bec8']);

// { perSide, total, exact } for a weight, or null when it is less than the bar.
export function load(weight, unit, bar) {
  const r = weight == null ? null : L.plateLoadout(Number(weight), bar, L.PLATES[unit]);
  return r && { ...r, exact: Math.abs(r.total - weight) < 1e-6 };
}
// "2 × 45 + 10 each side"
export function words(perSide) {
  if (!perSide.length) return 'Just the bar';
  const n = new Map();
  for (const p of perSide) n.set(p, (n.get(p) || 0) + 1);
  return [...n].map(([p, k]) => (k > 1 ? k + ' × ' : '') + L.fmtLoad(p)).join(' + ') + ' each side';
}
// One end of the bar, plates in the order they go on. It widens as plates are added and the page
// scales it down to fit.
export function svg(perSide, unit) {
  const W = 23, GAP = 2, start = 74, width = Math.max(300, start + perSide.length * (W + GAP) + 34);
  const plates = perSide.map((p, i) => {
    const [h, color] = LOOK[unit][p] || [60, '#6f7480'], x = start + i * (W + GAP), text = L.fmtLoad(p);
    return '<rect x="' + x + '" y="' + (55 - h / 2) + '" width="' + W + '" height="' + h + '" rx="4" fill="' + color + '" stroke="rgba(0,0,0,.35)"/>' +
      '<text x="' + (x + W / 2) + '" y="59" text-anchor="middle" font-size="' + (text.length > 3 ? 9.5 : 12) + '" font-weight="700" fill="' + (DARK_INK.has(color) ? '#1b1b1b' : '#fff') + '">' + text + '</text>';
  }).join('');
  return '<svg class="plate-pic" viewBox="0 0 ' + width + ' 110" role="img" aria-label="' + words(perSide) + '">' +
    '<rect x="0" y="52" width="64" height="6" fill="#8d929c"/><rect x="60" y="48" width="' + (width - 64) + '" height="14" rx="3" fill="#a9aeb8"/>' +
    '<rect x="60" y="43" width="10" height="24" rx="2" fill="#8d929c"/>' + plates + '</svg>';
}
