// The Diceon Sphere: the playable deck. Draws sim.js as a station deck inside the sphere and
// runs the card layer: a deck of machines and one-shots, a hand of 5, 3 energy a shift, and a
// draft reward after every shift. Art: Kenney's CC0 sprites (see assets/kenney/CREDITS.txt).
import * as K from '../assets/kenney.js';
import {
  S, opts, W, H, ROWS, SLOTS, LANE_X0, LANE_X1, SLOT_W, SLOT_H, slotX, rowY, FOE_X, FOE_Y, MITE_Y,
  ROW_KINDS, KINDS, FOES, PHASES, LV_XP, MAX_LVL, MEGA, fmtDmg, lerp, clamp, easeOut, rand, setSeed,
  newGame, chooseFoe, curIntent, shellOpen, effArmor, cardAt, isBuried, cardsInRow, routeRow, placeCard, removeCard,
  tapCard, flipDir, startRun, update, projPos, purgeMites, strike, idx,
} from './sim.js';
import {CARDS, STARTER_DECK, STARTER_BOARD, draftChoices} from './cards.js';

// ============================================================ theme the sim for the sphere
Object.assign(ROW_KINDS.armory, {name: 'Fire line', end: 'Fire', col: '#ff6a4a'});
Object.assign(ROW_KINDS.exchange, {name: 'Flux line', end: 'Flux', col: '#ffc35e'});
Object.assign(ROW_KINDS.masonry, {name: 'Shield line', end: 'Block', col: '#5aa8ff'});
const FOE_LOOK = {
  colossus: {name: 'The Void Mothership', ship: 'space-redux/Enemies/enemyBlack5.png', w: 130, h: 104},
  swarm:    {name: 'The Swarm Carrier', ship: 'space-redux/ufoRed.png', w: 110, h: 110},
  shell:    {name: 'The Ironclad Hulk', ship: 'space-redux/Enemies/enemyBlack4.png', w: 124, h: 100},
  lock:     {name: 'The Cipher Lock', ship: 'space-redux/Enemies/enemyBlue5.png', w: 120, h: 100},
  dummy:    {name: 'Training Drone', ship: 'space-redux/ufoBlue.png', w: 100, h: 100},
};
for (const [id, f] of Object.entries(FOE_LOOK)) FOES[id].name = f.name;
// tuning for the deck game: more dice a shift, shorter fights (the sim's numbers were set for the rows sandbox)
export const TUNE = {extraDice: 3, hullScale: .45};
for (const [id, f] of Object.entries(FOES)) {
  if (id === 'dummy') continue;
  f.hp = Math.round(f.hp * TUNE.hullScale);
  for (const ph of f.phases) ph.roll += TUNE.extraDice;
}

const QS = new URLSearchParams(location.search);
const PHONE = QS.has('phone') || (!QS.has('desktop') && matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600);
if (PHONE) document.body.classList.add('phone');
if (QS.has('seed')) setSeed(+QS.get('seed'));

// ============================================================ canvas
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
let stageRotated = false;
function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (PHONE) {
    const vw = window.innerWidth, vh = window.innerHeight;
    stageRotated = vh > vw;
    const long = stageRotated ? vh : vw, short = stageRotated ? vw : vh;
    const s = Math.min(long / W, short / H), cw = W * s, ch = H * s;
    Object.assign(cv.style, {width: cw + 'px', height: ch + 'px', left: (vw - cw) / 2 + 'px', top: (vh - ch) / 2 + 'px', transform: stageRotated ? 'rotate(90deg)' : 'none'});
    cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
    ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
    return;
  }
  cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
fitCanvas();
window.addEventListener('resize', fitCanvas);
window.addEventListener('orientationchange', () => setTimeout(fitCanvas, 200));
if (PHONE) {
  const st = document.getElementById('start');
  st.classList.add('show');
  document.getElementById('start-btn').addEventListener('click', async () => {
    st.classList.remove('show');
    try { await document.documentElement.requestFullscreen({navigationUI: 'hide'}); } catch (_) { /* not allowed here */ }
    try { await screen.orientation.lock('landscape'); } catch (_) { /* not allowed here */ }
    setTimeout(fitCanvas, 250);
  });
}

// ============================================================ drawing helpers
function rr(x, y, w, h, r, fill, stroke, lw) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2; ctx.stroke(); }
}
function circle(x, y, r, fill) { ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); }
function ringStroke(x, y, r, col, w) { ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(); }
function line(x0, y0, x1, y1, col, w) { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.stroke(); }
function tri(ax, ay, bx, by, cx, cy, fill) { ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(cx, cy); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }
function txt(s, x, y, size, col, align = 'left', weight = 700, outline = 0) {
  ctx.font = `${weight} ${size}px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  if (outline) { ctx.lineWidth = outline; ctx.strokeStyle = 'rgba(4,8,16,.9)'; ctx.lineJoin = 'round'; ctx.strokeText(s, x, y); }
  ctx.fillStyle = col; ctx.fillText(s, x, y);
}
function fitTxt(s, x, y, size, maxW, col, align = 'center', weight = 800) {
  ctx.font = `${weight} ${size}px system-ui,sans-serif`;
  while (size > 7 && ctx.measureText(s).width > maxW) { size -= 1; ctx.font = `${weight} ${size}px system-ui,sans-serif`; }
  txt(s, x, y, size, col, align, weight);
}
function wrapText(s, x, y, w, size, col, lh = 1.25, weight = 600, maxLines = 9, align = 'left') {
  ctx.font = `${weight} ${size}px system-ui,sans-serif`;
  const lines = []; let ln = '';
  for (const wd of String(s).split(' ')) { const t = ln ? ln + ' ' + wd : wd; if (ctx.measureText(t).width > w && ln) { lines.push(ln); ln = wd; } else ln = t; }
  if (ln) lines.push(ln);
  lines.slice(0, maxLines).forEach((l, i) => txt(l, align === 'center' ? x + w / 2 : x, y + i * size * lh, size, col, align, weight));
}
function spr(p, x, y, w, h, rot = 0, alpha = 1) {
  const i = K.img(p); if (!i) return false;
  ctx.save(); ctx.globalAlpha *= alpha; ctx.translate(x, y); ctx.rotate(rot); ctx.drawImage(i, -w / 2, -h / 2, w, h); ctx.restore(); return true;
}
const sprN = (p, x, y, s = 1, rot = 0, alpha = 1) => { const i = K.img(p); return i ? spr(p, x, y, i.naturalWidth * s, i.naturalHeight * s, rot, alpha) : false; };
const GLOWS = {};
function glow(x, y, r, col, alpha = 1) {
  if (!GLOWS[col]) {
    const i = K.img('particles/light_03.png'); if (!i) return;
    const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight;
    const g = c.getContext('2d'); g.drawImage(i, 0, 0); g.globalCompositeOperation = 'multiply'; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height);
    GLOWS[col] = c;
  }
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= alpha; ctx.drawImage(GLOWS[col], x - r, y - r, r * 2, r * 2); ctx.restore();
}
const B = n => `space-ext/Building/spaceBuilding_${String(n).padStart(3, '0')}.png`;
const SF = {teal: '#3fe0d0', violet: '#a77bff', amber: '#ffc35e', red: '#ff5a6a', ink: '#dff6ff', mute: '#8fb3cc', blue: '#5aa8ff'};
const CAT_PANEL = {weapon: 'Red', mod: 'Yellow', route: 'Green', defense: 'Blue', pool: 'Grey', junk: 'Grey'};
const CAT_COL = {weapon: '#ff6a4a', mod: '#ffc35e', route: '#3fe0d0', defense: '#5aa8ff', pool: '#c9d6e0', action: '#a77bff'};
const catOf = c => c.type === 'action' ? 'action' : KINDS[c.kind].cat;

// ============================================================ machine art from station parts
// each machine: a base plate, a working part, a glow colour and an icon
const ART = {
  cannon:    {base: 11, top: 'twin', glow: '#ff6a4a'},
  pult:      {base: 12, glow: '#ff6a4a'},
  gatling:   {base: 13, top: 'triple', glow: '#ff9a4a'},
  rico:      {base: 19, icon: 'arrow_rotate', glow: '#ff6a4a'},
  rocket:    {base: 1, top: 'rocket', glow: '#ff6a4a'},
  combo:     {base: 9, icon: 'dice_3D', glow: '#ffc35e'},
  sticky:    {base: 8, icon: 'exploding', glow: '#ff4a6a', baseS: 1.5},
  tesla:     {base: 20, top: 'arc', glow: '#8cdcff'},
  lance:     {base: 19, top: 'lance', glow: '#ff4aff'},
  meteor:    {base: 3, icon: 'exploding_6', glow: '#ff8a3a'},
  pipgat:    {base: 13, icon: 'spinner', glow: '#ffc35e'},
  sandblast: {base: 19, icon: 'arrow_diagonal', glow: '#d8c79a'},
  catalyst:  {base: 12, icon: 'flask_full', glow: '#7ac943'},
  rampart:   {base: 12, icon: 'shield', glow: '#5aa8ff'},
  forge:     {base: 7, core: 6, glow: '#ff7a2f'},
  doubler:   {base: 9, icon: 'arrow_cross', glow: '#ffc35e'},
  drum:      {base: 9, core: 8, spin: true, glow: '#3fe0d0'},
  flipper:   {base: 9, icon: 'flip_head', glow: '#ffc35e'},
  frost:     {base: 9, icon: 'hexagon_outline', glow: '#8cdcff'},
  spiker:    {base: 9, icon: 'sword', glow: '#c9d6e0'},
  inflate:   {base: 9, icon: 'arrow_diagonal', glow: '#ff8ac0'},
  compressor:{base: 7, icon: 'puzzle', glow: '#ffd25e'},
  grinder:   {base: 9, icon: 'spinner', glow: '#ffc35e'},
  pipforge:  {base: 7, icon: 'crown_a', glow: '#ffc35e'},
  venomvat:  {base: 3, icon: 'flask_full', glow: '#7ac943'},
  siphon:    {base: 20, icon: 'dice_out', glow: '#a77bff'},
  mint:      {base: 2, core: 4, glow: '#ffc35e', tall: true},
  sorter:    {base: 5, icon: 'arrow_right_curve', glow: '#3fe0d0', tall: true},
  switch:    {base: 5, icon: 'arrow_cross', glow: '#3fe0d0', tall: true},
  oddeven:   {base: 5, icon: 'dice', glow: '#3fe0d0', tall: true},
  alt:       {base: 5, icon: 'arrow_horizontal', glow: '#3fe0d0', tall: true},
  prism:     {base: 18, icon: 'hexagon_out', glow: '#8cdcff'},
  trisplit:  {base: 18, icon: 'arrow_diagonal_cross', glow: '#3fe0d0'},
  echo:      {base: 18, icon: 'cards_flip', glow: '#a77bff'},
  crusher:   {base: 9, icon: 'arrow_cross_divided', glow: '#c9d6e0'},
  overflow:  {base: 5, icon: 'arrow_reserve', glow: '#3fe0d0', tall: true},
  bulwark:   {base: 20, icon: 'shield', glow: '#5aa8ff'},
  thorns:    {base: 20, icon: 'sword', glow: '#d9b8f2'},
  parry:     {base: 20, icon: 'lock_closed', glow: '#5aa8ff'},
  patch:     {base: 18, icon: 'hand_hexagon', glow: '#7fe08a'},
};
// draw a machine centred at (x, y), fitting a box about `s` wide
function machineArt(kind, x, y, s = 70, c = null) {
  const a = ART[kind] || {base: 9, icon: 'hexagon', glow: '#c9d6e0'};
  const work = c ? Math.max(c.work || 0, c.fire || 0) : 0, k = s / 70;
  glow(x, y, s * .55, a.glow, .35 + .5 * work);
  const bi = K.img(B(a.base));
  if (bi) { const sc = (a.tall ? s * .95 / bi.naturalHeight : s * .78 / Math.max(bi.naturalWidth, bi.naturalHeight)) * (a.baseS || 1); spr(B(a.base), x, y, bi.naturalWidth * sc, bi.naturalHeight * sc); }
  if (a.core) { glow(x, y, s * .3, a.glow, .7 + .3 * Math.sin(S.t * 6 + x)); sprN(B(a.core), x, y, k * (a.core === 4 || a.core === 8 ? .95 : .55), a.spin ? S.t * 3 : 0); }
  if (a.top === 'twin') { const r = -.25 - (c ? c.fire * .15 : 0); sprN(B(21), x - 7 * k, y - 4 * k, .75 * k, r); sprN(B(21), x + 7 * k, y - 4 * k, .75 * k, r); }
  if (a.top === 'triple') for (let i = -1; i <= 1; i++) sprN(B(21), x + i * 8 * k, y - 6 * k, .6 * k);
  if (a.top === 'rocket') { sprN('space-ext/Rockets/spaceRockets_001.png', x, y - 2 * k, .26 * k); }
  if (a.top === 'arc') { for (let i = 0; i < 3; i++) { const an = S.t * 3 + i * 2.1; line(x, y, x + Math.cos(an) * 22 * k, y + Math.sin(an) * 22 * k, `rgba(140,220,255,${.5 + .4 * work})`, 2); } circle(x, y, 6 * k, '#dff6ff'); }
  if (a.top === 'lance') { line(x, y, x + 26 * k, y - 18 * k, `rgba(255,120,255,${.5 + .5 * work})`, 4); circle(x, y, 5 * k, '#ffd0ff'); }
  if (a.icon) { circle(x, y, 13 * k, 'rgba(8,16,30,.75)'); K.icon(ctx, a.icon, x, y, 22 * k, a.glow); }
}

// ============================================================ the card layer
const G = {deck: [], hand: [], discard: [], installed: {}, energy: 3, maxEnergy: 3, sel: -1, draft: null, turnSeen: 0, msg: null, burned: 0};
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function draw(n) {
  for (let i = 0; i < n; i++) {
    if (!G.deck.length) { G.deck = shuffle(G.discard); G.discard = []; }
    if (!G.deck.length) return;
    G.hand.push(G.deck.pop());
  }
}
function startShift() {
  G.discard.push(...G.hand); G.hand = [];
  G.energy = G.maxEnergy; G.sel = -1; G.burned = 0;
  draw(5);
}
function newRun(foe) {
  newGame();
  opts.free = true;               // energy pays for machines here, not gears
  G.deck = shuffle([...STARTER_DECK]); G.hand = []; G.discard = []; G.installed = {}; G.draft = null;
  chooseFoe(foe);
  S.gears = 0;
  for (const [r, c, id] of STARTER_BOARD) { placeCard(r, c, CARDS[id].kind); G.installed[idx(r, c)] = id; }
  G.turnSeen = S.turn;
  startShift();
}
const say = (s, col = SF.ink) => { G.msg = {s, col, t: 2.2}; };
// play card i from the hand; target: {r} for a line, {r, c} for a slot
function play(i, target) {
  const id = G.hand[i], c = CARDS[id];
  if (!c || S.tphase !== 'plan' || S.over) return false;
  if (c.cost > G.energy) { say('Not enough energy', SF.red); return false; }
  if (c.type === 'machine') {
    if (!target || target.c === undefined) return false;
    const k = idx(target.r, target.c), old = G.installed[k];
    if (old && CARDS[old].kind === c.kind) { say('That machine is already there', SF.red); return false; }
    if (old) { removeCard(target.r, target.c, false); G.discard.push(old); }
    if (!placeCard(target.r, target.c, c.kind)) return false;
    G.installed[k] = id;
  } else {
    if (c.target === 'line' && (!target || target.r === undefined)) return false;
    if (!castAction(id, target)) return false;
    G.discard.push(id);
  }
  G.energy -= c.cost;
  G.hand.splice(i, 1);
  G.sel = -1;
  return true;
}
function castAction(id, t) {
  const roll = S.roll || [];
  const asSpec = v => typeof v === 'number' ? {v} : v;
  switch (id) {
    case 'voidtap': for (let i = 0; i < 4; i++) S.queue[t.r].push({v: 1 + Math.floor(rand() * 6)}); say(`+4 dice into the ${ROW_KINDS[S.rows[t.r]].name}`, SF.violet); return true;
    case 'overclock': S.overclock[t.r] = true; say(`${ROW_KINDS[S.rows[t.r]].name} overclocked`, SF.teal); return true;
    case 'loaded': {
      const order = roll.map((v, i) => [asSpec(v).v, i]).sort((a, b) => a[0] - b[0]).slice(0, 3);
      for (const [, i] of order) roll[i] = {...asSpec(roll[i]), v: 6};
      say('Three dice became 6s', SF.amber); return true;
    }
    case 'reforge': for (let i = 0; i < roll.length; i++) { const d = asSpec(roll[i]); roll[i] = {...d, v: Math.min(12, d.v + 2), hot: true}; } say('The roll comes out hot', '#ff8a5a'); return true;
    case 'surge': { const n = roll.length; for (let i = 0; i < n; i++) roll.push({...asSpec(roll[i])}); say(`${n} dice copied`, SF.violet); return true; }
    case 'shield': S.block += 12; say('+12 block', SF.blue); return true;
    case 'patch': S.hp = Math.min(S.maxHp, S.hp + 8); say('+8 hull', '#7fe08a'); return true;
    case 'grant': S.gears += 6; say('+6 flux', SF.amber); return true;
    case 'purge': { const n = purgeMites(); say(n ? `${n} drones destroyed` : 'No drones to purge', SF.red); return true; }
    case 'strike': strike(20); say('Orbital strike: 20', SF.red); return true;
    case 'supply': draw(2); say('Drew 2', SF.ink); return true;
    case 'stasis': S.foe.count += 1; say('The mothership waits a turn', SF.teal); return true;
    case 'refit': { let n = 0; for (let c = 0; c < SLOTS; c++) { const m = cardAt(t.r, c); if (m && m.lvl < MAX_LVL) { m.lvl++; m.xp = Math.max(m.xp, LV_XP[m.lvl - 1]); m.lvlFlash = 1.2; n++; } } say(`${n} machines levelled up`, SF.amber); return true; }
    case 'burnout': G.energy += 2; S.hp = Math.max(1, S.hp - 4); say('+2 energy, −4 hull', '#ff8a5a'); return true;
  }
  return false;
}
function burnFlux() {
  if (S.tphase !== 'plan' || S.gears < 8) { say('Burning flux costs 8', SF.red); return; }
  S.gears -= 8; G.energy += 1; G.burned++; say('8 flux → +1 energy', SF.amber);
}
function runShift() {
  if (S.tphase !== 'plan' || S.over || G.draft) return;
  G.discard.push(...G.hand); G.hand = []; G.sel = -1;
  startRun();
}
// after each shift: a draft, then a new hand
function onNewTurn() {
  G.turnSeen = S.turn;
  G.draft = draftChoices(rand, 3);
}
function takeDraft(id) {
  if (id) G.discard.push(id);
  G.draft = null;
  startShift();
}

// ============================================================ layout
const BELT_DY = 30;
const HAND_Y = 452, CARD_W = 118, CARD_H = 178;
const handPos = i => ({x: 22 + i * (CARD_W + 10), y: HAND_Y});
const slotRect = (r, c) => ({x: slotX(c) - SLOT_W / 2, y: rowY(r) - SLOT_H / 2, w: SLOT_W, h: SLOT_H});
const UI = {hover: null, hoverCard: -1, hoverDraft: -1, buttons: []};

// ============================================================ drawing: the deck
function drawDeck() {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0a1222'); g.addColorStop(1, '#060a14');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // deck plates under the three lines
  for (let x = 0; x < 950; x += 64) for (let y = 52; y < 418; y += 64) {
    const h = ((x / 64) * 7 + (y / 64) * 13) % 6;
    ctx.fillStyle = h === 0 ? '#17253c' : ((x + y) / 64) % 2 ? '#131f35' : '#121d32'; ctx.fillRect(x, y, 64, 64);
    ctx.fillStyle = 'rgba(255,255,255,.035)'; ctx.fillRect(x, y, 64, 1.5);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(x, y + 62.5, 64, 1.5);
    for (const [px, py] of [[5, 5], [59, 5], [5, 59], [59, 59]]) circle(x + px, y + py, 1.4, 'rgba(160,200,240,.16)');
  }
  for (let r = 0; r < ROWS; r++) {
    const rk = ROW_KINDS[S.rows[r]], y = rowY(r);
    rr(6, y - 58, 936, 116, 12, null, rk.col + '33', 1.5);
    // line header: the collector at the mouth
    rr(10, y - 56, 112, 112, 10, 'rgba(8,14,26,.85)', rk.col + '88', 1.5);
    rr(10, y - 56, 6, 112, [10, 0, 0, 10], rk.col);
    txt(rk.name.toUpperCase(), 24, y - 42, 11, rk.col, 'left', 900);
    glow(64, y + 2, 30, '#a77bff', .8);
    sprN(B(20), 64, y + 2, .7); sprN(B(12), 64, y, .55);
    const q = S.tphase === 'plan' ? previewFor(r) : S.queue[r];
    q.slice(0, 6).forEach((it, i) => { const v = typeof it === 'number' ? it : it.v; dieAt(26 + (i % 6) * 14, y + 42, {v: Math.min(6, v), hot: it.hot}, 11); });
    if (q.length > 6) txt(`+${q.length - 6}`, 116, y + 42, 9, SF.ink, 'right', 900);
    if (S.overclock && S.overclock[r]) tagAt(64, y - 26, 'OVERCLOCK', SF.teal);
    // the belt
    beltLine(LANE_X0 - 6, LANE_X1 + 4, y + BELT_DY);
    // the line's end port
    const ex = LANE_X1 + 10, n = cardsInRow(r);
    rr(ex, y - 50, 56, 100, 10, 'rgba(8,14,26,.85)', rk.col + 'aa', 1.5);
    K.icon(ctx, {armory: 'exploding', exchange: 'dollar', masonry: 'shield'}[S.rows[r]], ex + 28, y - 18, 26, rk.col);
    txt(rk.end.toUpperCase(), ex + 28, y + 8, 10, rk.col, 'center', 900);
    txt(`+${n * 10}%`, ex + 28, y + 24, 10, n ? SF.amber : SF.mute, 'center', 900);
  }
}
function beltLine(x0, x1, y) {
  rr(x0, y - 12, x1 - x0, 24, 7, '#22324a', '#3b4c62', 2);
  rr(x0 + 3, y - 8, x1 - x0 - 6, 16, 5, 'rgba(63,224,208,.12)');
  ctx.save(); ctx.beginPath(); ctx.rect(x0, y - 12, x1 - x0, 24); ctx.clip();
  const off = S.tphase === 'run' ? (S.t * 60) % 18 : 0;
  for (let x = x0 + off; x < x1; x += 18) line(x, y - 6, x + 5, y, 'rgba(63,224,208,.35)', 2), line(x + 5, y, x, y + 6, 'rgba(63,224,208,.35)', 2);
  ctx.restore();
}
function previewFor(r) {
  const extra = S.queue[r] || [];
  if (!S.roll) return extra;
  return [...extra, ...S.roll.filter((_, i) => i % ROWS === r)];
}
function tagAt(x, y, s, col) {
  ctx.font = '900 9px system-ui,sans-serif'; const w = ctx.measureText(s).width + 10;
  rr(x - w / 2, y - 8, w, 16, 8, 'rgba(6,12,24,.92)', col, 1); txt(s, x, y + .5, 9, col, 'center', 900);
}
function dieAt(x, y, d, size = 18, rot = 0) {
  const v = d.show ?? d.v;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  if (d.hot) circle(0, 0, size * .75, 'rgba(255,120,50,.4)');
  if (d.ice) circle(0, 0, size * .75, 'rgba(140,220,255,.4)');
  if (d.venom) circle(0, 0, size * .75, 'rgba(122,201,67,.45)');
  if (d.v >= MEGA) circle(0, 0, size * .85, 'rgba(255,210,94,.45)');
  if (v >= 1 && v <= 6 && K.die(ctx, 0, 0, v, size, d.hot ? '#ffc2a6' : d.ice ? '#c9ecff' : d.venom ? '#d7f2b8' : null)) { ctx.restore(); return; }
  rr(-size / 2, -size / 2, size, size, 4, d.v >= MEGA ? '#ffe07a' : '#ffffff', '#1a2a40', 1.5);
  txt(String(v), 0, 1, size * .6, '#1a2a40', 'center', 900);
  ctx.restore();
}
function drawSlots() {
  const sel = G.sel >= 0 ? CARDS[G.hand[G.sel]] : null;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < SLOTS; c++) {
    const q = slotRect(r, c), m = cardAt(r, c), hov = UI.hover && UI.hover.r === r && UI.hover.c === c;
    if (!m) {
      ctx.setLineDash([5, 5]); rr(q.x + 4, q.y + 4, q.w - 8, q.h - 8, 10, 'rgba(6,12,24,.4)', hov && sel && sel.type === 'machine' ? SF.teal : 'rgba(120,200,255,.22)', 1.5); ctx.setLineDash([]);
      if (hov && sel && sel.type === 'machine') { ctx.globalAlpha = .55; machineArt(sel.kind, q.x + q.w / 2, q.y + q.h / 2 - 8, 64); ctx.globalAlpha = 1; }
    } else drawMachine(r, c, m, hov);
    if (isBuried(r, c)) {
      rr(q.x + 2, q.y + 2, q.w - 4, q.h - 4, 10, 'rgba(40,10,60,.85)', SF.violet, 1.5);
      for (let i = 0; i < 6; i++) circle(q.x + 18 + (i * 29) % (q.w - 30), q.y + 22 + (i * 23) % (q.h - 40), 7 + (i % 3) * 3, 'rgba(167,123,255,.35)');
      txt('VOID FOG', q.x + q.w / 2, q.y + q.h / 2 - 6, 11, '#e0d0ff', 'center', 900, 3);
      txt(`${S.buried.get(idx(r, c))} turns`, q.x + q.w / 2, q.y + q.h / 2 + 10, 10, '#e0d0ff', 'center', 800, 3);
    }
  }
}
function drawMachine(r, c, m, hov) {
  const q = slotRect(r, c), info = KINDS[m.kind], cx = q.x + q.w / 2;
  const pop = easeOut(clamp(m.pop ?? 1, 0, 1));
  ctx.save(); ctx.translate(cx, q.y + q.h / 2); ctx.scale(pop, pop); ctx.translate(-cx, -(q.y + q.h / 2));
  rr(q.x + 4, q.y + 4, q.w - 8, q.h - 8, 10, 'rgba(8,16,30,.7)', m.lvlFlash > 0 ? SF.amber : hov ? SF.teal : CAT_COL[info.cat] + '66', m.lvlFlash > 0 ? 3 : 1.5);
  machineArt(m.kind, cx, q.y + 38, 62, m);
  // name plate
  rr(q.x + 6, q.y + q.h - 30, q.w - 12, 15, 6, 'rgba(4,8,16,.9)');
  rr(q.x + 6, q.y + q.h - 30, 4, 15, [6, 0, 0, 6], CAT_COL[info.cat]);
  const id = G.installed[idx(r, c)];
  fitTxt(id ? CARDS[id].name : info.name, cx + 2, q.y + q.h - 22, 9, q.w - 20, SF.ink, 'center', 800);
  for (let i = 0; i < m.lvl; i++) txt('★', q.x + 12 + i * 9, q.y + 10, 8, SF.amber, 'center', 900);
  if (info.role === 'route' && m.kind !== 'trisplit') {
    const up = routeRow(m, r) < r, ax = q.x + q.w - 14, ay = up ? q.y + 10 : q.y + q.h - 40;
    rr(ax - 9, ay - 7, 18, 14, 5, '#1b6b59'); if (up) tri(ax, ay - 5, ax - 5, ay + 4, ax + 5, ay + 4, '#fff'); else tri(ax, ay + 5, ax - 5, ay - 4, ax + 5, ay - 4, '#fff');
  }
  if (m.kind === 'sorter' || m.kind === 'switch') fitTxt(m.kind === 'sorter' ? (m.mode ? 'lo stays' : 'hi stays') : (m.mode ? 'all move' : 'all stay'), cx, q.y + 64, 8, q.w - 16, SF.teal, 'center', 800);
  const held = (m.load && m.load.length) || (m.mag && m.mag.length) || (m.stack && m.stack.length) || 0;
  if (held) tagAt(q.x + q.w - 16, q.y + 12, `${held}`, SF.amber);
  if (m.kind === 'parry') tagAt(q.x + q.w - 18, q.y + 12, `${m.charges}/3`, SF.blue);
  ctx.restore();
}
function drawDice() {
  for (const d of S.dice) dieAt(d.x, d.y + BELT_DY, d, 17 + 5 * d.pop, d.rot);
}

// ============================================================ drawing: the enemy window
function drawEnemy() {
  const x = 952, y = 52, w = 320, h = 366, f = S.foe, look = FOE_LOOK[S.enc], ph = PHASES[f.phase];
  rr(x, y, w, h, 14, '#04060d', f.enraged ? SF.red : 'rgba(120,200,255,.3)', 2);
  ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.clip();
  for (let i = 0; i < 50; i++) circle(x + (i * 53) % w, y + (i * 37) % h, (i % 3) * .4 + .4, 'rgba(220,220,255,.4)');
  // the void behind the ship
  glow(x + w / 2, y + 150, 140, '#8a5aff', .55);
  ctx.save(); ctx.translate(x + w / 2, y + 150); ctx.scale(1, .3); ctx.rotate(S.t * .2);
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(0, 0, 60 + i * 14, 0, Math.PI * 2); ctx.strokeStyle = `rgba(255,${200 - i * 30},${150 + i * 40},${.5 - i * .12})`; ctx.lineWidth = 5 - i; ctx.stroke(); }
  ctx.restore();
  // the ship
  const shake = f.hit > 0 ? (Math.random() - .5) * 6 : 0, lunge = f.lunge * 30 * Math.sin(f.lunge * Math.PI);
  glow(FOE_X, FOE_Y, 70, f.flash > 0 ? '#ffffff' : '#ff3a5a', .4 + .4 * f.flash);
  spr(look.ship, FOE_X + shake - lunge, FOE_Y - 10, look.w, look.h, Math.PI / 2 + Math.PI);
  ctx.restore();
  // name, phase and hull
  txt(FOES[S.enc].name.toUpperCase(), x + w / 2, y + 18, 13, SF.ink, 'center', 900);
  fitTxt(`phase ${f.phase + 1}: ${ph.name}`, x + w / 2, y + 36, 10, w - 20, SF.mute, 'center', 800);
  const frac = S.enc === 'dummy' ? 1 : f.hp / f.max;
  if (!K.hbar(ctx, 'Extra', x + 14, y + 46, w - 28, 18, 'bar_shadow_round_large')) rr(x + 14, y + 46, w - 28, 18, 9, '#081322');
  K.hbar(ctx, 'Red', x + 16, y + 47, (w - 32) * frac, 16);
  txt(S.enc === 'dummy' ? `${fmtDmg(S.practice || 0)} dealt` : `${Math.ceil(f.hp)} / ${f.max}`, x + w / 2, y + 55, 10, '#fff', 'center', 900, 3);
  // status
  const badges = [];
  if (ph.armor) badges.push([shellOpen() ? 'OPEN ×1.5' : `armor ${effArmor()}`, shellOpen() ? SF.amber : '#c9d6e0']);
  if (f.poison >= 1) badges.push([`venom ${Math.round(f.poison)}`, '#7ac943']);
  if (f.burn > 0) badges.push([`burning ${f.burn}`, '#ff7a2f']);
  if (f.bombs.length) badges.push([`limpets ${f.bombs.length}`, '#ffb0a0']);
  if (f.stun > 0) badges.push(['STUNNED', SF.teal]);
  let bx = x + 14;
  for (const [t, c] of badges) { ctx.font = '900 10px system-ui,sans-serif'; const bw = ctx.measureText(t).width + 12; rr(bx, y + 248, bw, 18, 9, 'rgba(6,12,24,.9)', c, 1.2); txt(t, bx + bw / 2, y + 257, 10, c, 'center', 900); bx += bw + 4; }
  if (ph.locks) { txt('LOCK', x + 14, y + 82, 9, '#8fe08f', 'left', 900); f.locks.forEach((v, i) => dieAt(x + 30 + i * 26, y + 100, {v}, 20)); }
  // intent
  const it = curIntent();
  if (it.type !== 'none') {
    const now = f.count <= 1 && f.stun <= 0;
    rr(x + 14, y + 274, w - 28, 34, 10, now ? '#4a1420' : '#121c2e', now ? SF.red : 'rgba(120,200,255,.3)', 1.5);
    K.icon(ctx, {slam: 'sword', rocks: 'exploding', brood: 'pawns', bury: 'hexagon_question'}[it.type], x + 34, y + 291, 20, now ? '#ffb0bc' : SF.ink);
    let what = {slam: `SLAM ${it.dmg}`, rocks: `BARRAGE ${it.dmg} × ${it.n}`, brood: `DRONES × ${it.n}`, bury: `VOID FOG × ${it.n}`}[it.type];
    txt(what, x + 52, y + 291, 14, '#fff', 'left', 900);
    txt(f.stun > 0 ? 'stunned' : f.count <= 1 ? 'NEXT SHIFT' : `in ${f.count} shifts`, x + w - 24, y + 291, 10, now ? '#ffb0bc' : SF.mute, 'right', 900);
  }
  // drones
  for (const m of S.mites) {
    const i = S.mites.indexOf(m); if (i >= 16) break;
    const my = MITE_Y + (i >= 8 ? 16 : -6);
    spr(m.big ? 'space-redux/Enemies/enemyRed3.png' : 'space-redux/Enemies/enemyRed1.png', m.x + (m.hit > 0 ? (Math.random() - .5) * 4 : 0), my, m.big ? 30 : 22, m.big ? 26 : 18, Math.PI);
    rr(m.x - 11, my + 13, 22, 3, 1.5, 'rgba(0,0,0,.6)'); rr(m.x - 11, my + 13, 22 * clamp(m.hp / m.max, 0, 1), 3, 1.5, '#ff8a73');
  }
  if (!S.mites.length) txt('no drones', x + w / 2, MITE_Y + 4, 10, 'rgba(160,190,220,.35)', 'center', 700);
}
function drawProj() {
  for (const p of S.proj) {
    if (p.t < 0) continue;
    const q = projPos(p), d = p.dice || [];
    if (p.kind === 'pip') { circle(q.x, q.y, 3, SF.amber); continue; }
    if (p.kind === 'lance') { line(p.x0, p.y0, q.x, q.y, 'rgba(255,120,255,.8)', 4); glow(q.x, q.y, 16, '#ff4aff', .9); continue; }
    if (p.kind === 'rocket') { glow(q.x - 10, q.y, 14, '#ffc35e', .9); sprN('space-ext/Missiles/spaceMissiles_001.png', q.x, q.y, .5, Math.atan2(p.y1 - p.y0, p.x1 - p.x0) + Math.PI / 2); txt(`×${d.length}`, q.x, q.y - 18, 10, SF.amber, 'center', 900, 3); continue; }
    if (p.kind === 'meteor') glow(q.x, q.y, 24, '#ff8a3a', .9);
    d.slice(0, 4).forEach((dd, i) => dieAt(q.x + (i - (Math.min(4, d.length) - 1) / 2) * 12, q.y, dd, p.kind === 'bullet' ? 12 : 16, p.rot));
  }
}
function drawFx() {
  for (const p of S.parts) {
    const k = 1 - p.t / p.life;
    ctx.globalAlpha = clamp(k, 0, 1);
    if (p.shape === 3) ringStroke(p.x, p.y, lerp(p.size, p.end, 1 - k), p.col, 3);
    else if (p.shape === 1) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.col; ctx.fillRect(-p.size, -p.size, p.size * 2, p.size * 2); ctx.restore(); }
    else circle(p.x, p.y, p.size * k, p.col);
  }
  ctx.globalAlpha = 1;
  for (const t of S.texts) {
    const k = t.t / t.life;
    ctx.globalAlpha = clamp(1.4 - k * 1.4, 0, 1);
    txt(t.txt.replace(/⚙/g, '◇'), t.x, t.y - 30 * easeOut(k), t.size, t.col, 'center', 900, 4);
  }
  ctx.globalAlpha = 1;
}

// ============================================================ drawing: hud, hand, buttons
function button(x, y, w, h, label, fn, on = false, col) {
  UI.buttons.push({x, y, w, h, fn});
  if (col) rr(x, y, w, h, 10, col, '#ffffff', 1.5);
  else if (!K.button(ctx, on, x, y, w, h)) rr(x, y, w, h, 8, on ? SF.teal : '#14304a');
  fitTxt(label, x + w / 2, y + h / 2 + 1, 12, w - 10, col ? '#04121e' : K.INK, 'center', 900);
}
function drawHud() {
  rr(0, 0, W, 46, 0, '#04070d'); line(0, 46, W, 46, 'rgba(120,200,255,.2)', 1.5);
  txt('THE DICEON SPHERE', 14, 16, 14, SF.teal, 'left', 900);
  txt(`shift ${S.turn} · ${S.tphase === 'plan' ? 'plan' : S.tphase === 'run' ? 'running' : 'enemy turn'}`, 14, 34, 11, SF.mute, 'left', 700);
  // hull
  txt('HULL', 214, 14, 9, SF.mute, 'left', 900);
  if (!K.hbar(ctx, 'Extra', 214, 22, 170, 18, 'bar_shadow_round_large')) rr(214, 22, 170, 18, 9, '#081322');
  K.hbar(ctx, S.hp / S.maxHp < .3 ? 'Red' : 'Green', 216, 23, 166 * clamp(S.hp / S.maxHp, 0, 1), 16);
  txt(`${Math.ceil(S.hp)} / ${S.maxHp}`, 299, 31, 10, '#fff', 'center', 900, 3);
  const stat = (x, icon, v, col, label) => { K.icon(ctx, icon, x, 24, 20, col); txt(String(v), x + 14, 20, 16, SF.ink, 'left', 900); txt(label, x + 14, 37, 9, SF.mute, 'left', 800); };
  stat(408, 'shield', Math.round(S.block), SF.blue, 'block');
  stat(478, 'sword', Math.round(S.thorns), '#d9b8f2', 'thorns');
  stat(552, 'dollar', S.gears, SF.amber, 'flux');
  stat(626, 'resource_iron', Math.floor(S.pips), '#f2c14e', 'pip tank');
  // energy orbs
  txt('ENERGY', 712, 14, 9, SF.mute, 'left', 900);
  for (let i = 0; i < Math.max(G.maxEnergy, G.energy); i++) { const on = i < G.energy; circle(722 + i * 22, 31, 9, on ? SF.violet : 'rgba(167,123,255,.15)'); if (on) glow(722 + i * 22, 31, 14, '#a77bff', .6); }
  button(812, 9, 112, 28, 'Burn 8 ◇ → ⚡', burnFlux);
  txt(`deck ${G.deck.length} · discard ${G.discard.length}`, W - 14, 16, 11, SF.mute, 'right', 700);
  button(W - 130, 24, 116, 18, 'New run', () => { S.picker = true; }, false);
}
function cardFace(x, y, w, h, id, o = {}) {
  const c = CARDS[id], cat = catOf(c), col = CAT_COL[cat], lift = o.lift || 0;
  y -= lift;
  rr(x + 3, y + 5, w, h, 12, 'rgba(0,0,0,.5)');
  if (!K.panel(ctx, cat === 'action' ? 'Grey' : CAT_PANEL[cat], x, y, w, h)) rr(x, y, w, h, 12, '#dde6ee');
  if (cat === 'action') rr(x + 1, y + 1, w - 2, h - 2, 11, null, SF.violet, 2.5);
  if (o.selected) rr(x - 3, y - 3, w + 6, h + 6, 14, null, '#ffffff', 3);
  fitTxt(c.name, x + w / 2 - 6, y + 13, 11, w - 34, '#ffffff', 'center', 900);
  // energy cost
  circle(x + w - 13, y + 13, 10, '#0c1426'); ringStroke(x + w - 13, y + 13, 10, SF.violet, 2); txt(String(c.cost), x + w - 13, y + 14, 11, '#ffffff', 'center', 900);
  // art
  rr(x + 7, y + 30, w - 14, 64, 8, '#0c1b30');
  ctx.save(); ctx.beginPath(); ctx.roundRect(x + 7, y + 30, w - 14, 64, 8); ctx.clip();
  if (c.type === 'machine') machineArt(c.kind, x + w / 2, y + 62, 58);
  else { glow(x + w / 2, y + 62, 40, '#a77bff', .7); K.icon(ctx, c.icon, x + w / 2, y + 62, 40, '#e0d0ff'); }
  ctx.restore();
  txt(c.type === 'machine' ? `MACHINE · ${({weapon: 'weapon', mod: 'dice work', route: 'routing', defense: 'defense', pool: 'economy'})[cat] || cat}` : (c.target === 'line' ? 'ONE-SHOT · pick a line' : 'ONE-SHOT'), x + w / 2, y + 104, 8, cat === 'action' ? '#6a4ab0' : K.INK_DIM, 'center', 900);
  wrapText(c.text, x + 8, y + 120, w - 16, 9.5, K.INK, 1.22, 600, 5);
  if (o.dim) { rr(x, y, w, h, 12, 'rgba(4,8,16,.55)'); }
}
function drawHand() {
  rr(0, HAND_Y - 12, W, H - HAND_Y + 12, 0, '#04070d'); line(0, HAND_Y - 12, W, HAND_Y - 12, 'rgba(120,200,255,.2)', 1.5);
  G.hand.forEach((id, i) => {
    const p = handPos(i), c = CARDS[id];
    cardFace(p.x, p.y, CARD_W, CARD_H, id, {lift: G.sel === i ? 16 : UI.hoverCard === i ? 8 : 0, selected: G.sel === i, dim: c.cost > G.energy || S.tphase !== 'plan'});
  });
  if (!G.hand.length && S.tphase === 'plan') txt('No cards in hand', 200, HAND_Y + 80, 13, SF.mute, 'center', 700);
  // the info panel and RUN
  const ix = 22 + 5 * (CARD_W + 10) + 6, iw = W - ix - 168;
  rr(ix, HAND_Y, iw, CARD_H - 4, 12, '#0c1426', 'rgba(120,200,255,.2)', 1.5);
  const sel = G.sel >= 0 ? CARDS[G.hand[G.sel]] : null;
  let title = 'Plan the shift', body = 'Play cards with energy: machines onto a slot, one-shots right away (some ask for a line). Tap a router to flip it, right-click a machine to scrap it back to your discard. Then RUN SHIFT and watch the dice flow.';
  if (sel) { title = sel.name; body = sel.type === 'machine' ? 'Click an empty slot (or a machine to replace it) to install. ' + sel.text : sel.target === 'line' ? 'Click a line to use it on. ' + sel.text : sel.text; }
  else if (UI.hover && cardAt(UI.hover.r, UI.hover.c)) { const m = cardAt(UI.hover.r, UI.hover.c), id = G.installed[idx(UI.hover.r, UI.hover.c)]; title = `${id ? CARDS[id].name : KINDS[m.kind].name} · level ${m.lvl}`; body = (id ? CARDS[id].text : KINDS[m.kind].text) + ` · ${fmtDmg(m.totalDmg)} damage so far.`; }
  else if (S.tphase === 'run') { title = 'Running'; body = 'Dice ride the lines through your machines; weapons fire at the ship and its drones.'; }
  else if (S.tphase === 'foe') { title = 'Enemy turn'; body = PHASES[S.foe.phase].desc; }
  fitTxt(title, ix + 12, HAND_Y + 18, 13, iw - 24, SF.ink, 'left', 900);
  wrapText(body, ix + 12, HAND_Y + 40, iw - 24, 11, SF.mute, 1.35, 600, 8);
  if (G.msg) { const a = clamp(G.msg.t / .4, 0, 1); ctx.globalAlpha = a; tagAt(ix + iw / 2, HAND_Y + CARD_H - 22, G.msg.s, G.msg.col); ctx.globalAlpha = 1; }
  const rx = W - 156, ry = HAND_Y, rw = 142, rh = CARD_H - 4;
  if (S.over) button(rx, ry, rw, rh, S.over === 'won' ? 'NEXT RUN' : 'TRY AGAIN', () => { S.picker = true; }, false, SF.amber);
  else if (S.tphase === 'plan') button(rx, ry, rw, rh, 'RUN SHIFT ▶', runShift, false, SF.teal);
  else button(rx, ry, rw, rh, opts.speed > 1 ? 'FAST ⏩' : 'FAST', () => { opts.speed = opts.speed > 1 ? 1 : 3; }, false, '#5a7aa0');
}
function drawBanner() {
  const b = S.banner;
  if (!b) return;
  const a = clamp(Math.min(b.t / .25, (b.life - b.t) / .4), 0, 1);
  ctx.globalAlpha = a;
  const w = b.small ? 520 : 620, h = b.small ? 52 : 76, x = 474 - w / 2, y = b.small ? 392 : 160;
  rr(x, y, w, h, 14, 'rgba(6,12,24,.94)', b.small ? 'rgba(120,200,255,.3)' : SF.amber, 2);
  fitTxt(b.title.replace(/⚙/g, '◇'), x + w / 2, y + (b.small ? 18 : 26), b.small ? 15 : 22, w - 30, b.small ? SF.ink : SF.amber, 'center', 900);
  fitTxt(b.desc.replace(/⚙/g, '◇').replace(/gears/g, 'flux'), x + w / 2, y + (b.small ? 37 : 52), 11, w - 30, SF.mute, 'center', 600);
  ctx.globalAlpha = 1;
}
function drawDraft() {
  ctx.fillStyle = 'rgba(2,4,10,.82)'; ctx.fillRect(0, 0, W, H);
  txt(`SHIFT ${S.turn - 1} DONE · ADD A CARD TO YOUR DECK`, W / 2, 92, 22, SF.amber, 'center', 900, 4);
  txt('Pick one, or skip. New cards go into your discard pile.', W / 2, 122, 13, SF.mute, 'center', 600);
  const w = 168, h = 252;
  G.draft.forEach((id, i) => {
    const x = W / 2 - (3 * w + 2 * 30) / 2 + i * (w + 30), y = 160;
    UI.buttons.push({x, y, w, h, fn: () => takeDraft(id)});
    ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.scale(UI.hoverDraft === i ? 1.04 : 1, UI.hoverDraft === i ? 1.04 : 1); ctx.translate(-(x + w / 2), -(y + h / 2));
    cardFace(x, y, w, h, id, {selected: UI.hoverDraft === i});
    ctx.restore();
  });
  button(W / 2 - 80, 440, 160, 36, 'Skip', () => takeDraft(null));
}
function drawPicker() {
  ctx.fillStyle = 'rgba(2,4,10,.92)'; ctx.fillRect(0, 0, W, H);
  txt('THE DICEON SPHERE', W / 2, 62, 34, SF.teal, 'center', 900, 4);
  txt('Pick what comes out of the void. Your deck starts with 12 cards; each shift you draw 5 and get 3 energy.', W / 2, 98, 14, SF.mute, 'center', 600);
  const ids = ['colossus', 'swarm', 'shell', 'lock', 'dummy'], cw = 226, gap = 14, x0 = (W - ids.length * cw - (ids.length - 1) * gap) / 2;
  ids.forEach((id, i) => {
    const f = FOES[id], look = FOE_LOOK[id], x = x0 + i * (cw + gap), y = 128, h = 420;
    UI.buttons.push({x, y, w: cw, h, fn: () => { newRun(id); }});
    rr(x, y, cw, h, 14, '#0a1222', 'rgba(120,200,255,.3)', 1.5);
    txt(f.tag, x + cw / 2, y + 20, 10, SF.mute, 'center', 900);
    fitTxt(look.name, x + cw / 2, y + 42, 15, cw - 20, SF.ink, 'center', 900);
    rr(x + 12, y + 58, cw - 24, 140, 10, '#04060d');
    glow(x + cw / 2, y + 128, 70, '#8a5aff', .5);
    spr(look.ship, x + cw / 2, y + 128, look.w * .8, look.h * .8, Math.PI);
    txt(id === 'dummy' ? 'free play' : `${f.hp} hull · ${f.phases.length} phase${f.phases.length > 1 ? 's' : ''}`, x + cw / 2, y + 214, 11, '#ff8a73', 'center', 900);
    wrapText(f.desc.replace(/mites/g, 'drones').replace(/Mites/g, 'Drones').replace(/slots/g, 'slots'), x + 14, y + 240, cw - 28, 11, '#c9d6e0', 1.35, 600, 6);
    rr(x + 30, y + h - 46, cw - 60, 32, 10, SF.teal);
    txt('LAUNCH', x + cw / 2, y + h - 30, 14, '#04121e', 'center', 900);
  });
}
function drawOver() {
  if (!S.over) return;
  ctx.fillStyle = 'rgba(2,4,10,.6)'; ctx.fillRect(0, 48, 946, 380);
  txt(S.over === 'won' ? 'THE SHIP FALLS' : 'THE STATION IS LOST', 474, 210, 38, S.over === 'won' ? SF.amber : SF.red, 'center', 900, 5);
  txt(`${S.turn} shifts · ${fmtDmg(S.stats.dmg)} damage · deck of ${G.deck.length + G.discard.length + G.hand.length + Object.keys(G.installed).length} cards`, 474, 250, 14, SF.ink, 'center', 700, 3);
}

// ============================================================ input
function toLocal(e) {
  const r = cv.getBoundingClientRect();
  if (stageRotated) return {x: (e.clientY - r.top) * W / r.height, y: (r.right - e.clientX) * H / r.width};
  return {x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height};
}
const inBox = (p, b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
function slotAt(p) { for (let r = 0; r < ROWS; r++) for (let c = 0; c < SLOTS; c++) if (inBox(p, slotRect(r, c))) return {r, c}; return null; }
function lineAt(p) { for (let r = 0; r < ROWS; r++) if (p.x >= 6 && p.x <= 942 && Math.abs(p.y - rowY(r)) <= 58) return r; return -1; }
function cardAtPoint(p) { for (let i = G.hand.length - 1; i >= 0; i--) { const q = handPos(i); if (inBox(p, {x: q.x, y: q.y - 16, w: CARD_W, h: CARD_H + 16})) return i; } return -1; }
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('pointermove', e => {
  const p = toLocal(e);
  UI.hover = slotAt(p);
  UI.hoverCard = cardAtPoint(p);
  UI.hoverDraft = -1;
  if (G.draft) G.draft.forEach((_, i) => { const x = W / 2 - (3 * 168 + 60) / 2 + i * 198; if (inBox(p, {x, y: 160, w: 168, h: 252})) UI.hoverDraft = i; });
});
cv.addEventListener('pointerdown', e => {
  const p = toLocal(e);
  const b = UI.buttons.find(bb => inBox(p, bb));
  if (b && e.button === 0) { b.fn(); return; }
  if (S.picker || G.draft || S.over) return;
  // the hand
  const ci = cardAtPoint(p);
  if (ci >= 0) {
    const c = CARDS[G.hand[ci]];
    if (G.sel === ci) { G.sel = -1; return; }
    if (c.type === 'action' && !c.target) { play(ci); return; }
    G.sel = ci; return;
  }
  if (S.tphase !== 'plan') return;
  const s = slotAt(p), sel = G.sel >= 0 ? CARDS[G.hand[G.sel]] : null;
  if (e.button === 2) {
    if (sel) { G.sel = -1; return; }
    if (s && cardAt(s.r, s.c)) { const k = idx(s.r, s.c), id = G.installed[k]; removeCard(s.r, s.c, false); if (id) G.discard.push(id); delete G.installed[k]; say('Scrapped: the card goes to your discard', SF.mute); }
    return;
  }
  if (sel && sel.type === 'machine' && s) { play(G.sel, s); return; }
  if (sel && sel.target === 'line') { const r = lineAt(p); if (r >= 0) play(G.sel, {r}); return; }
  if (s && cardAt(s.r, s.c)) {
    const m = cardAt(s.r, s.c), q = slotRect(s.r, s.c);
    if (KINDS[m.kind].role === 'route' && m.kind !== 'trisplit') {
      const up = routeRow(m, s.r) < s.r, ay = up ? q.y + 10 : q.y + q.h - 40;
      if (Math.abs(p.x - (q.x + q.w - 14)) < 14 && Math.abs(p.y - ay) < 12) flipDir(s.r, s.c); else tapCard(s.r, s.c);
    }
  }
});
window.addEventListener('keydown', e => {
  if (e.key === ' ') { e.preventDefault(); if (S.tphase === 'plan') runShift(); else opts.speed = opts.speed > 1 ? 1 : 3; }
  else if (/^[1-9]$/.test(e.key) && S.tphase === 'plan' && !G.draft) { const i = +e.key - 1; if (i < G.hand.length) { const c = CARDS[G.hand[i]]; if (c.type === 'action' && !c.target) play(i); else G.sel = G.sel === i ? -1 : i; } }
  else if (e.key === 'Escape') G.sel = -1;
  else if (e.key === 'p') S.paused = !S.paused;
});

// ============================================================ frame
newGame();
S.picker = true;
function render() {
  UI.buttons.length = 0;
  ctx.save();
  if (S.shake > 0) ctx.translate((Math.random() - .5) * S.shake * 10, (Math.random() - .5) * S.shake * 10);
  drawDeck(); drawSlots(); drawDice(); drawEnemy(); drawProj(); drawFx();
  ctx.restore();
  drawHud(); drawHand(); drawBanner(); drawOver();
  if (S.hitFlash > 0) { ctx.fillStyle = `rgba(255,40,60,${S.hitFlash * .22})`; ctx.fillRect(0, 0, W, H); }
  if (G.draft) drawDraft();
  if (S.picker) drawPicker();
}
let last = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  update(dt);
  // machines pop in as soon as they're played (the sim only animates them while running)
  for (const c of S.slots) if (c && c.pop < 1) c.pop = Math.min(1, c.pop + dt / .3);
  if (G.msg) { G.msg.t -= dt; if (G.msg.t <= 0) G.msg = null; }
  if (!S.picker && !S.over && S.tphase === 'plan' && S.turn !== G.turnSeen && !G.draft) onNewTurn();
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// test hook
window.__sphere = {S: () => S, G, newRun, play, runShift, takeDraft, step: (n = 1, dt = 1 / 30) => { for (let i = 0; i < n; i++) { update(dt); if (!S.picker && !S.over && S.tphase === 'plan' && S.turn !== G.turnSeen && !G.draft) onNewTurn(); } render(); }};
