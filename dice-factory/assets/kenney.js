// Kenney placeholder art (CC0, www.kenney.nl) shared by the mockups. See kenney/CREDITS.txt.
// Images load on first use; every draw helper returns false until its image is ready, so
// callers can fall back to their own drawing.
const BASE = new URL('./kenney/', import.meta.url).href;
const IMG = {}, TINTED = {};

export function img(p) {
  if (!IMG[p]) { const i = new Image(); i.src = BASE + p; IMG[p] = i; }
  const i = IMG[p];
  return i.complete && i.naturalWidth ? i : null;
}
// an image recoloured to one colour (Kenney's icons are white glyphs)
export function tinted(p, col) {
  const k = p + col;
  if (TINTED[k]) return TINTED[k];
  const i = img(p);
  if (!i) return null;
  const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight;
  const g = c.getContext('2d');
  g.drawImage(i, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height);
  return (TINTED[k] = c);
}
// a board-game icon centred at (x, y), s pixels wide, optionally tinted
export function icon(ctx, name, x, y, s, col) {
  const p = 'board-icons/' + name + '.png', t = col ? tinted(p, col) : img(p);
  if (!t) return false;
  ctx.drawImage(t, x - s / 2, y - s / 2, s, s);
  return true;
}
// a 9-slice panel: corners keep their shape, edges and middle stretch
export function nine(ctx, p, x, y, w, h, t = 14, r = 14, b = 14, l = 14) {
  const i = img('ui-scifi/' + p + '.png');
  if (!i) return false;
  const W0 = i.naturalWidth, H0 = i.naturalHeight;
  t = Math.min(t, h / 2); b = Math.min(b, h / 2); l = Math.min(l, w / 2); r = Math.min(r, w / 2);
  const sx = [0, l, W0 - r, W0], sy = [0, t, H0 - b, H0], dx = [x, x + l, x + w - r, x + w], dy = [y, y + t, y + h - b, y + h];
  for (let a = 0; a < 3; a++) for (let c = 0; c < 3; c++) {
    const sw = sx[c + 1] - sx[c], sh = sy[a + 1] - sy[a], dw = dx[c + 1] - dx[c], dh = dy[a + 1] - dy[a];
    if (sw > 0 && sh > 0 && dw > 0 && dh > 0) ctx.drawImage(i, sx[c], sy[a], sw, sh, dx[c], dy[a], dw, dh);
  }
  return true;
}
// a three-piece bar: left cap, stretched middle, right cap
export function hbar(ctx, col, x, y, w, h = 24, kind = 'bar_round_gloss_large') {
  const L = img(`ui-scifi/${col}/${kind}_l.png`), M = img(`ui-scifi/${col}/${kind}_m.png`), R = img(`ui-scifi/${col}/${kind}_r.png`);
  if (!L || !M || !R) return false;
  const e = 12 * h / 24; w = Math.max(w, e * 2);
  ctx.drawImage(L, x, y, e, h); ctx.drawImage(M, x + e, y, w - 2 * e, h); ctx.drawImage(R, x + w - e, y, e, h);
  return true;
}
// card categories → Kenney's five panel colours
export const CAT = {weapon: 'Red', foe: 'Red', route: 'Green', defense: 'Blue', mod: 'Yellow', pool: 'Grey', junk: 'Grey', drill: 'Grey'};
export const HEADER = 26;                    // the coloured header strip on a panel, in pixels
// a card: a riveted panel with a coloured header (draw the title on top of it in white)
export function panel(ctx, cat, x, y, w, h) {
  return nine(ctx, `${CAT[cat] || cat || 'Grey'}/button_square_header_large_square_screws`, x, y, w, h, 30, 12, 12, 12);
}
// a small plain tile, for things too small for a header
export function tile(ctx, x, y, w, h) { return nine(ctx, 'Extra/panel_square_screws', x, y, w, h, 10, 10, 10, 10); }
export function button(ctx, on, x, y, w, h) {
  return nine(ctx, on ? 'Blue/button_square_header_small_rectangle_screws' : 'Extra/button_rectangle_depth', x, y, w, h, 10, 10, 10, 10);
}
// a die face 1–6 (blank otherwise), centred, `size` pixels across the die itself
export function die(ctx, x, y, v, size, col) {
  const n = v >= 1 && v <= 6 ? 'dice_' + v : 'dice_empty';
  return icon(ctx, n, x, y, size * 1.3, col);
}
export const INK = '#1a2a40', INK_DIM = '#4a5a70';
