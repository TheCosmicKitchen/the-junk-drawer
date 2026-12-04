// The Diceon Sphere · Duel: the rules. Two factories face each other across three
// lanes. Each turn both sides draft dice from a shared feeder, then both
// machines run at once: dice ride toward the middle, front cards fire across.
// Straight shots crack the first working enemy card in the lane (or hit the
// core if the lane is open); lobbed shots arc over to the core. Lobbers throw
// junk dice onto the other side's belts. No DOM here: view.js draws it, and
// Node can play it headless.

// ============================================================ space
export const W = 1280, H = 640;
export const LY = [122, 254, 386];              // lane centres
export const BELT_DY = 28;                       // the belt runs along each lane's lower part
// side 0 = you (left, dice flow right), side 1 = the foe (right, dice flow left).
// p = distance along the belt from the core; slots are listed back (near the core) to front.
export const SIDE = [
  {entry: 160, dir: 1, slotP: [54, 164, 274, 384], end: 428, coreX: 80},
  {entry: 1010, dir: -1, slotP: [54, 164, 274], end: 318, coreX: 1150},
];
export const px = (side, p) => SIDE[side].entry + SIDE[side].dir * p;
export const slotX = (side, i) => px(side, SIDE[side].slotP[i]);
export const NLANES = 3;

// ============================================================ helpers
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const easeOut = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
let seed = (Math.random() * 2 ** 32) >>> 0;
export function setSeed(s) { seed = s >>> 0; }
export function rand() {
  seed = (seed + 0x6D2B79F5) >>> 0;
  let t = seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const rnd = (a, b) => a + rand() * (b - a);
export const ri = (a, b) => Math.floor(rnd(a, b + 1));

// ============================================================ cards
// role: 'mod' changes a die and passes it on · 'route' may send it to another lane · 'term' takes it
export const KINDS = {
  // ---- yours: weapons
  cannon:   {cat: 'weapon', role: 'term', cost: 6, max: 3, name: 'Cannon', text: 'Fires the die straight down the lane. Cracks the first enemy card (2 cracks for 8+), or hits the core for pips ×1.5 if the lane is open.'},
  pult:     {cat: 'weapon', role: 'term', cost: 7, max: 3, name: 'Dice-a-pult', short: 'Pult', text: 'Lobs the die over their cards at the core: pips ×1.25. Slow, but nothing stops it.'},
  lobber:   {cat: 'junk', role: 'term', cost: 6, max: 3, name: 'Junk Lobber', short: 'Lobber', text: 'Takes only 1–3s (bigger dice roll past) and throws them onto their belt as junk: a 1 lands as slag, a 2 as lead, a 3 as a fuse. Junk thrown at you goes back as it came, once; after that it crumbles.'},
  // ---- yours: dice work
  forge:    {cat: 'mod', role: 'mod', cost: 5, max: 3, proc: .3, name: 'Forge', text: '+2 pips. Junk passes through unchanged.'},
  doubler:  {cat: 'mod', role: 'mod', cost: 4, max: 3, proc: .3, name: 'Doubler', text: 'Doubles a 1, 2 or 3.'},
  spiker:   {cat: 'mod', role: 'mod', cost: 5, max: 3, proc: .3, name: 'Spikes', text: 'Spiky dice crack cards one extra time.'},
  crusher:  {cat: 'mod', role: 'mod', cost: 4, max: 3, proc: .35, name: 'Crusher', text: 'Smashes a die into that many 1s (up to 4). Great slag for a Lobber.'},
  // ---- yours: routing
  sorter:   {cat: 'route', role: 'route', cost: 3, max: 3, proc: .2, name: 'Hi / Lo', text: '4–6 carry on; 1–3 change lane (the arrow). Tap the arrow to flip it.'},
  trisplit: {cat: 'route', role: 'route', cost: 6, max: 3, proc: .35, name: 'Tri-Split', text: 'A die becomes three, a third of its pips each: one into every lane.'},
  magnet:   {cat: 'route', role: 'mod', cost: 7, max: 3, proc: .3, name: 'Magnet', text: 'Each die it handles pulls the front enemy die in this lane onto your belt.'},
  // ---- yours: defense and economy
  bulwark:  {cat: 'defense', role: 'term', cost: 5, max: 4, name: 'Bulwark', text: 'Builds a wall across this lane: shield = pips. Straight shots hit the wall first. Lobs fly over. Walls halve each turn.'},
  patch:    {cat: 'defense', role: 'term', cost: 5, max: 3, name: 'Patch Bay', text: 'Fixes a crack on the most damaged card in this lane (a wreck comes back early). Nothing to fix: repairs the Works for half the pips.'},
  mint:     {cat: 'pool', role: 'term', cost: 5, max: 3, name: 'Gear Mint', short: 'Mint', text: 'Turns the die into gears: a third of its pips, rounded up.'},
  scrapper: {cat: 'pool', role: 'mod', cost: 3, max: 3, proc: .25, name: 'Scrapper', text: 'Eats junk for 1 gear each. Good dice pass through.'},
  // ---- the foe's
  hammer:    {cat: 'foe', role: 'term', max: 4, name: 'Hammer', foe: true, text: 'Slams straight down the lane: 2 cracks for a 7+, or pips ×1.5 to the Works if the lane is open.'},
  rockchute: {cat: 'foe', role: 'term', max: 3, name: 'Rock Chute', foe: true, text: 'Lobs a rock over your cards at the Works: half the pips.'},
  stoker:    {cat: 'foe', role: 'mod', max: 3, proc: .3, name: 'Stoker', foe: true, text: '+2 pips.'},
  hatchery:  {cat: 'foe', role: 'term', max: 3, name: 'Hatchery', foe: true, text: 'A good die becomes two slag dice on your belt in this lane. Junk it just eats.'},
  plating:   {cat: 'foe', role: 'term', max: 4, name: 'Plating', foe: true, text: 'Walls off its lane: shield = pips.'},
};
export const PALETTE = {
  weapon: ['cannon', 'pult', 'lobber'],
  mod: ['forge', 'doubler', 'spiker', 'crusher'],
  route: ['sorter', 'trisplit', 'magnet'],
  defense: ['bulwark', 'patch', 'mint', 'scrapper'],
};
export const TABS = [['weapon', 'Weapons'], ['mod', 'Dice work'], ['route', 'Routing'], ['defense', 'Defense']];

export const CORE_HP = 50, FOE_HP = 160, START_GEARS = 18, INCOME = 5, SALVAGE = 4;
export const OPEN_MULT = 1.5;
export const SPEED = 150, GAP = 26, RUN_MAX = 15, FOE_PICK_DELAY = .45;

// ============================================================ the foe: the Rust Colossus, as a machine
// Layouts by phase, per lane, back (near its core) to front. Later phases fill in and rebuild.
export const COLOSSUS = [
  {at: 1, name: 'Iron March', feeder: 10, lanes: [[null, 'stoker', 'hammer'], [null, null, 'hatchery'], [null, 'lobber', 'rockchute']],
   desc: 'A Hammer in lane 1, a Hatchery in lane 2, a Lobber and a Rock Chute in lane 3.'},
  {at: .6, name: 'Plated', feeder: 10, lanes: [['plating', 'stoker', 'hammer'], ['rockchute', null, 'hatchery'], [null, 'lobber', 'rockchute']],
   desc: 'It rebuilds its wrecks, plates lane 1 and adds a Rock Chute behind lane 2.'},
  {at: .3, name: 'Meltdown', feeder: 12, lanes: [['plating', 'stoker', 'hammer'], ['rockchute', 'stoker', 'hammer'], ['hammer', 'lobber', 'rockchute']],
   desc: 'Everything it has left: Hammers in every lane, and the feeder grows to 12 dice.'},
];

// ============================================================ state
export let S;
export const opts = {god: false, speed: 1};

export function makeCard(kind, side) {
  return {kind, side, cracks: 0, max: KINDS[kind].max, wreck: 0, busy: 0, wind: 0, load: [], hold: null, outQ: [],
    work: 0, fire: 0, dir: 'D', mode: 0, alt: 0, spin: 0, lever: 0, mag: [], stack: [], charges: 0, pop: 1, hitT: 0, totalCracks: 0, totalDmg: 0};
}
function emptySide(core) {
  return {core, max: core, gears: 0, slots: Array.from({length: NLANES}, () => []), shield: [0, 0, 0], queue: [[], [], []], picks: 0};
}

export function newGame(layout = null) {
  S = {
    t: 0, turn: 1, phase: 'draft', over: null, paused: false,
    sides: [emptySide(CORE_HP), emptySide(FOE_HP)],
    dice: [], proj: [], parts: [], texts: [], shake: 0, banner: null, hitFlash: [0, 0],
    feeder: [], pickTurn: 0, foeT: 0, foePhase: 0, runT: 0, idleT: 0, nextId: 1,
    stats: {cracksDealt: 0, cracksTaken: 0, coreDmg: 0, junkThrown: 0, wrecks: 0},
  };
  const me = S.sides[0];
  me.gears = START_GEARS;
  me.slots = (layout || STARTER).map(row => SIDE[0].slotP.map((_, i) => row[i] ? makeCard(row[i], 0) : null));
  buildFoe(0, true);
  rollFeeder();
  S.banner = {title: 'THE RUST COLOSSUS', desc: 'Draft dice from the feeder into your lanes, then RUN.', t: 0, life: 4};
}
// lane 3's Lobber throws the 1–3s as junk; bigger dice roll past it to the Cannon
export const STARTER = [['forge', null, null, 'cannon'], [null, null, null, 'cannon'], [null, null, 'lobber', 'cannon']];

function buildFoe(ph, fresh) {
  const foe = S.sides[1], def = COLOSSUS[ph];
  for (let l = 0; l < NLANES; l++) for (let i = 0; i < SIDE[1].slotP.length; i++) {
    const want = def.lanes[l][i], cur = foe.slots[l][i];
    if (fresh || !cur) foe.slots[l][i] = want ? makeCard(want, 1) : null;
    else if (cur.wreck || cur.kind !== want) { foe.slots[l][i] = want ? makeCard(want, 1) : cur; if (foe.slots[l][i]) foe.slots[l][i].pop = -.2; }
  }
  S.foePhase = ph;
}

// ============================================================ the feeder (draft)
function rollFeeder() {
  const n = COLOSSUS[S.foePhase].feeder;
  S.feeder = Array.from({length: n}, () => ({v: ri(1, 6), taken: null, lane: -1}));
  S.feeder.sort((a, b) => b.v - a.v);
  S.sides[0].picks = 0; S.sides[1].picks = 0;
  S.phase = 'draft';
  S.pickTurn = S.turn % 2 === 1 ? 0 : 1;
  S.foeT = FOE_PICK_DELAY;
}
export const draftDone = () => S.feeder.every(f => f.taken !== null);
// the die the foe will take next: the biggest one left
export const foeWants = () => { let best = -1; S.feeder.forEach((f, i) => { if (f.taken === null && (best < 0 || f.v > S.feeder[best].v)) best = i; }); return best; };

export function pickDie(idx, lane) {
  const f = S.feeder[idx];
  if (S.phase !== 'draft' || S.pickTurn !== 0 || !f || f.taken !== null || lane < 0 || lane >= NLANES) return false;
  f.taken = 0; f.lane = lane;
  S.sides[0].queue[lane].push(f.v);
  S.sides[0].picks++;
  S.pickTurn = 1; S.foeT = FOE_PICK_DELAY;
  if (draftDone()) S.pickTurn = -1;
  return true;
}
// how much the foe's lane wants a die of value v
function laneWant(l, v) {
  let w = 0;
  for (const c of S.sides[1].slots[l]) if (c && !c.wreck) w += ({hammer: v >= 4 ? 4 : 1, rockchute: v >= 4 ? 3 : 1, lobber: v <= 2 ? 3 : 1.5, hatchery: 2, plating: 1, stoker: .5})[c.kind] || 0;
  return w - S.sides[1].queue[l].length * 1.6;
}
function foePick() {
  const idx = foeWants();
  if (idx < 0) return;
  const f = S.feeder[idx];
  let best = 0;
  for (let l = 1; l < NLANES; l++) if (laneWant(l, f.v) > laneWant(best, f.v)) best = l;
  f.taken = 1; f.lane = best;
  S.sides[1].queue[best].push(f.v);
  S.sides[1].picks++;
  S.pickTurn = draftDone() ? -1 : 0;
}
// the player's half of the draft, done by a simple rule (for headless play and an "auto" button)
export function autoPick() {
  if (S.pickTurn !== 0) return false;
  let idx = -1; S.feeder.forEach((f, i) => { if (f.taken === null && idx < 0) idx = i; });
  if (idx < 0) return false;
  const me = S.sides[0];
  let best = 0, bestScore = -1e9;
  for (let l = 0; l < NLANES; l++) {
    const terms = me.slots[l].filter(c => c && !c.wreck && KINDS[c.kind].role === 'term').length;
    const sc = terms * 2 - me.queue[l].length * 1.5;
    if (sc > bestScore) { bestScore = sc; best = l; }
  }
  return pickDie(idx, best);
}

// ============================================================ building (yours)
export const cardAt = (side, l, i) => S.sides[side].slots[l][i];
const refundFor = c => S.turn === 1 ? (c.paid || 0) : Math.floor((c.paid || 0) / 2);
export function canBuild() { return S.phase === 'draft' && !S.over; }
export function placeCard(l, i, kind) {
  const me = S.sides[0], old = me.slots[l][i], k = KINDS[kind];
  if (!canBuild() || !k || k.foe) return false;
  if (old && old.kind === kind) return false;
  const back = old ? refundFor(old) : 0;
  if (me.gears + back < k.cost) { say(slotX(0, i), LY[l] - 60, `need ${k.cost} ⚙`, '#ffb0a0', 14); return false; }
  me.gears += back - k.cost;
  me.slots[l][i] = {...makeCard(kind, 0), pop: -.15, paid: k.cost};
  return true;
}
export function scrapCard(l, i) {
  const me = S.sides[0], c = me.slots[l][i];
  if (!canBuild() || !c) return false;
  const back = refundFor(c);
  me.gears += back;
  if (back) say(slotX(0, i), LY[l] - 60, `+${back} ⚙`, '#ffd25e', 13);
  burst(slotX(0, i), LY[l], '#a08060', 12, 180, 4, 400, .5, 1);
  me.slots[l][i] = null;
  return true;
}
export function moveCard(l1, i1, l2, i2) {
  if (!canBuild()) return false;
  const sl = S.sides[0].slots, t = sl[l2][i2];
  sl[l2][i2] = sl[l1][i1]; sl[l1][i1] = t;
  return true;
}
export function flipDir(l, i) { const c = cardAt(0, l, i); if (c) { c.dir = c.dir === 'D' ? 'U' : 'D'; c.work = .6; } }
export function routeLane(c, l) {
  const want = l + (c.dir === 'U' ? -1 : 1);
  return want >= 0 && want < NLANES ? want : l + (c.dir === 'U' ? 1 : -1);
}

// ============================================================ fx (data; the view draws it)
export function burst(x, y, col, n, spd, size = 3, g = 0, life = .5, shape = 0) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = spd * (.35 + Math.random() * .65);
    S.parts.push({x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, col, size: size * (.6 + Math.random() * .65), g, life: life * (.7 + Math.random() * .5), t: 0, shape, rot: Math.random() * 6.3, vr: (Math.random() * 2 - 1) * 12});
  }
  if (S.parts.length > 900) S.parts.splice(0, S.parts.length - 900);
}
export function ring(x, y, col, r0, r1, life = .35) { S.parts.push({x, y, vx: 0, vy: 0, col, size: r0, end: r1, g: 0, life, t: 0, shape: 3, rot: 0, vr: 0}); }
export function say(x, y, txt, col, size = 16) { S.texts.push({x, y, txt, col, size, t: 0, life: 1.1}); if (S.texts.length > 80) S.texts.shift(); }
function shake(a) { S.shake = Math.max(S.shake, a); }

// ============================================================ dice on belts
const specOf = d => ({v: d.v, hot: !!d.hot, spiky: !!d.spiky, junk: d.junk || null, thrown: d.thrown || 0});
function newDie(spec, side, lane, p, state = 'lane') {
  const d = {id: S.nextId++, side, lane, p, v: spec.v, hot: !!spec.hot, spiky: !!spec.spiky, junk: spec.junk || null, thrown: spec.thrown || 0,
    state, slot: -1, t: 0, wait: 0, pop: spec.pop ? 1 : 0, roll: 0, fromLane: lane, toLane: lane, rot: 0};
  S.dice.push(d);
  return d;
}
const inLane = (d, side, l) => d.side === side && ((d.state === 'lane' || d.state === 'proc') ? d.lane === l : d.state === 'move' && d.toLane === l);
function roomAt(side, l, p, self = null) {
  for (const d of S.dice) if (d !== self && inLane(d, side, l) && Math.abs(d.p - p) < GAP) return false;
  return true;
}
const working = c => c && !c.wreck;
// a Lobber only takes small dice and junk; bigger dice roll past it
const wants = (c, d) => c.kind !== 'lobber' || !!d.junk || d.v <= 3;
function nextCard(side, l, p, d) {
  const sp = SIDE[side].slotP;
  for (let i = 0; i < sp.length; i++) { const c = S.sides[side].slots[l][i]; if (sp[i] > p + .5 && working(c) && (!d || wants(c, d))) return i; }
  return -1;
}
function accepts(c) {
  if (c.hold !== null || c.outQ.length || c.pop < 1) return false;
  if (KINDS[c.kind].role !== 'term') return true;
  return c.busy <= 0 && c.wind <= 0;
}
function deal() {
  for (let s = 0; s < 2; s++) for (let l = 0; l < NLANES; l++) {
    const q = S.sides[s].queue[l];
    if (q.length && roomAt(s, l, 0)) { const d = newDie({v: q.shift()}, s, l, 0); d.roll = .25; }
  }
}
function laneStep(d, dt) {
  const side = d.side, l = d.lane, sp = SIDE[side].slotP;
  const i = nextCard(side, l, d.p, d), c = i >= 0 ? S.sides[side].slots[l][i] : null;
  let goal = i >= 0 ? sp[i] : SIDE[side].end;
  if (c && !accepts(c)) goal = sp[i] - 36;
  for (const o of S.dice) if (o !== d && inLane(o, side, l) && o.p > d.p && o.p - GAP < goal) goal = o.p - GAP;
  const before = d.p;
  d.p = Math.max(before, Math.min(goal, d.p + SPEED * (d.junk === 'lead' ? .5 : 1) * dt));
  d.wait = d.p - before < .01 ? d.wait + dt : 0;
  if (c && d.p >= sp[i] - .01 && accepts(c)) enterCard(d, c, i);
  else if (i < 0 && d.p >= SIDE[side].end - .01) frontEnd(d);
}
function enterCard(d, c, i) {
  // a fuse goes off in the first card it reaches
  if (d.junk === 'fuse') {
    S.dice.splice(S.dice.indexOf(d), 1);
    const x = slotX(d.side, i), y = LY[d.lane];
    burst(x, y, '#ffb27a', 24, 260, 4, 0, .45, 2); ring(x, y, 'rgba(255,220,160,.9)', 10, 70, .4); shake(.3);
    say(x, y - 60, 'FUSE!', '#ffb27a', 17);
    crackCard(d.side, d.lane, i, 1, 1 - d.side);
    return;
  }
  d.state = 'proc'; d.slot = i; d.p = SIDE[d.side].slotP[i];
  const k = KINDS[c.kind];
  d.t = (k.role === 'term' ? .12 : k.proc) * (d.junk === 'lead' ? 2 : 1);
  c.hold = d.id; c.work = 1;
}
// a die that reaches the front with no card to take it is flung down the lane at half strength
function frontEnd(d) {
  S.dice.splice(S.dice.indexOf(d), 1);
  const x = px(d.side, SIDE[d.side].end), y = LY[d.lane] + BELT_DY;
  if (d.junk) { burst(x, y, '#8a8f98', 6, 90, 2.5, 200, .4, 1); return; }
  launchStraight(d.side, d.lane, x, y - 10, specOf(d), .5, 'spill', null);
}

export function updateDice(dt) {
  deal();
  for (const d of S.dice.slice()) {
    d.pop = Math.max(0, d.pop - dt * 3.5);
    if (d.roll > 0) { d.roll -= dt; d.rot = Math.sin(S.t * 26 + d.id) * .6; } else d.rot *= Math.exp(-8 * dt);
    if (d.state === 'lane') laneStep(d, dt);
    else if (d.state === 'proc') { d.t -= dt; if (d.t <= 0) finishCard(d); }
    else if (d.state === 'move') {
      d.t += dt / .3;
      if (d.t >= 1) { d.lane = d.toLane; d.state = 'lane'; }
    }
  }
  emitAll();
}

function finishCard(d) {
  const side = d.side, l = d.lane, i = d.slot, c = S.sides[side].slots[l][i];
  S.dice.splice(S.dice.indexOf(d), 1);
  if (!c || c.wreck) return;
  c.hold = null;
  const k = KINDS[c.kind], sp = specOf(d), v = sp.v, x = slotX(side, i), y = LY[l] - 50;
  if (k.role === 'term') { consume(c, sp, side, l, i); return; }
  const out = [], pop = o => Object.assign(o, {pop: true});
  const junk = !!sp.junk;
  switch (c.kind) {
    case 'forge': case 'stoker': out.push({spec: junk ? sp : pop({...sp, v: Math.min(12, v + 2), hot: true}), move: 0}); if (!junk) say(x, y, '+2', '#ffc2a6', 14); break;
    case 'doubler': out.push({spec: !junk && v <= 3 ? pop({...sp, v: v * 2}) : sp, move: 0}); if (!junk && v <= 3) say(x, y, '×2', '#7fe0c6', 14); break;
    case 'spiker': out.push({spec: junk ? sp : pop({...sp, spiky: true}), move: 0}); break;
    case 'crusher': {
      if (junk) { out.push({spec: sp, move: 0}); break; }
      const n = Math.min(4, v);
      for (let q = 0; q < n; q++) out.push({spec: pop({...sp, v: 1, hot: false}), move: 0});
      say(x, y, `${n} × 1`, '#7fe0c6', 14);
      break;
    }
    case 'sorter': out.push({spec: sp, move: v >= 4 && !junk ? 0 : 1}); c.lever = v >= 4 && !junk ? 0 : 1; break;
    case 'trisplit': {
      if (junk) { out.push({spec: sp, move: 0}); break; }
      const third = Math.max(1, Math.round(v / 3));
      for (let ll = 0; ll < NLANES; ll++) out.push({spec: pop({...sp, v: third}), toLane: ll});
      say(x, y, `${third} × 3`, '#7fe0c6', 14);
      break;
    }
    case 'magnet': {
      out.push({spec: sp, move: 0});
      // pull the front enemy die in this lane onto your belt
      const o = 1 - side;
      let best = null;
      for (const e of S.dice) if (e.side === o && e.lane === l && e.state === 'lane' && (!best || e.p > best.p)) best = e;
      if (best) {
        S.dice.splice(S.dice.indexOf(best), 1);
        out.push({spec: pop(specOf(best)), move: 0});
        say(x, y - 14, 'yoink!', '#ff8a73', 15);
        burst(px(o, best.p), LY[l] + BELT_DY, '#ff8a73', 8, 120, 2.5, 0, .3);
      }
      break;
    }
    case 'scrapper':
      if (junk) { S.sides[side].gears += 1; say(x, y, '+1 ⚙', '#ffd25e', 13); burst(x, LY[l] + BELT_DY, '#8a8f98', 8, 120, 2.5, 200, .4, 1); }
      else out.push({spec: sp, move: 0});
      break;
    default: out.push({spec: sp, move: 0});
  }
  c.outQ.push(...out);
}

function emitAll() {
  for (let s = 0; s < 2; s++) for (let l = 0; l < NLANES; l++) S.sides[s].slots[l].forEach((c, i) => {
    if (!c || !c.outQ.length || c.hold !== null) return;
    const o = c.outQ[0], p = SIDE[s].slotP[i] + 1;
    let to = l;
    if (o.toLane !== undefined) to = o.toLane;
    else if (o.move === 1) to = routeLane(c, l);
    if (!roomAt(s, to, p)) return;
    c.outQ.shift();
    const d = newDie(o.spec, s, l, p, to === l ? 'lane' : 'move');
    if (to !== l) { d.fromLane = l; d.toLane = to; d.t = 0; }
  });
}

// ============================================================ what terminals do
function consume(c, sp, side, l, i) {
  const x = slotX(side, i), y = LY[l], me = S.sides[side], dir = SIDE[side].dir, junkV = sp.junk ? 1 : sp.v;
  c.work = 1;
  switch (c.kind) {
    case 'cannon': launchStraight(side, l, x + dir * 34, y - 6, sp, 1, 'cannon', c); c.fire = 1; c.busy = .5; break;
    case 'pult': c.load = [sp]; c.wind = .4; c.busy = 1.8; break;
    case 'hammer': c.load = [sp]; c.wind = .5; c.busy = 1.4; break;
    case 'rockchute': launchLob(side, l, x, y - 30, sp, .5, 'rock', c); c.fire = 1; c.busy = 1.1; break;
    case 'lobber':
      // junk that has already been thrown back once crumbles
      if (sp.junk && sp.thrown >= 2) { burst(x, y + BELT_DY, '#8a8f98', 8, 120, 2.5, 200, .4, 1); say(x, y - 60, 'crumbles', '#c9cdd1', 12); c.busy = .3; break; }
      throwJunk(side, l, x, y - 30, sp.junk || ['slag', 'lead', 'fuse'][sp.v - 1] || 'fuse', c, 0, (sp.thrown || 0) + 1); c.fire = 1; c.busy = .7; break;
    case 'hatchery':
      if (sp.junk) { burst(x, y + BELT_DY, '#8a8f98', 8, 120, 2.5, 200, .4, 1); c.busy = .3; break; }
      throwJunk(side, l, x, y - 30, 'slag', c); throwJunk(side, l, x, y - 30, 'slag', c, .25); c.fire = 1; c.busy = 1.2; break;
    case 'bulwark': case 'plating': me.shield[l] += junkV; say(x, y - 60, `+${junkV} wall`, '#8cc2ff', 14); c.busy = .3; break;
    case 'patch': {
      let tgt = -1;
      me.slots[l].forEach((cc, j) => { if (cc && (cc.cracks > 0 || cc.wreck) && (tgt < 0 || cc.cracks + cc.wreck * 9 > me.slots[l][tgt].cracks + me.slots[l][tgt].wreck * 9)) tgt = j; });
      if (tgt >= 0) {
        const cc = me.slots[l][tgt];
        if (cc.wreck) { cc.wreck = 0; cc.cracks = cc.max - 1; say(slotX(side, tgt), y - 60, 'rebuilt!', '#7fe08a', 15); }
        else { cc.cracks--; say(slotX(side, tgt), y - 60, 'fixed', '#7fe08a', 14); }
      } else {
        const h = Math.ceil(junkV / 2);
        me.core = Math.min(me.max, me.core + h); say(x, y - 60, `+${h} Works`, '#7fe08a', 14);
      }
      c.busy = .35;
      break;
    }
    case 'mint': { const g = Math.ceil(junkV / 3); me.gears += g; say(x, y - 60, `+${g} ⚙`, '#ffd25e', 14); c.busy = .25; break; }
  }
}

// a shot straight down the lane: resolved when it lands, against whatever is there then
function launchStraight(side, l, x0, y0, spec, mult, kind, src) {
  const o = 1 - side, ti = frontCard(o, l);
  const x1 = ti >= 0 ? slotX(o, ti) - SIDE[side].dir * 30 : SIDE[o].coreX - SIDE[side].dir * 80;
  S.proj.push({kind, side, lane: l, spec, mult, src, x0, y0, x1, y1: LY[l] - 6, t: 0, dur: Math.max(.2, Math.abs(x1 - x0) / 900), arc: kind === 'spill' ? 20 : 8, rot: 0});
}
function launchLob(side, l, x0, y0, spec, mult, kind, src) {
  const o = 1 - side;
  S.proj.push({kind, side, lane: l, spec, mult, src, x0, y0, x1: SIDE[o].coreX + rnd(-30, 30), y1: LY[l] - 20, t: 0, dur: .9, arc: 160, rot: 0, lob: true});
}
function throwJunk(side, l, x0, y0, junk, src, delay = 0, thrown = 1) {
  const o = 1 - side, p = rnd(110, 230);
  S.proj.push({kind: 'junk', junk, thrown, side, lane: l, src, landP: p, x0, y0, x1: px(o, p), y1: LY[l] + BELT_DY, t: -delay, dur: .85, arc: 140, rot: 0});
  if (side === 0) S.stats.junkThrown++;
}
// the front-most working card on a side in a lane (-1: the lane is open)
export function frontCard(side, l) {
  const sl = S.sides[side].slots[l];
  for (let i = sl.length - 1; i >= 0; i--) if (working(sl[i])) return i;
  return -1;
}
export const laneOpen = (side, l) => frontCard(side, l) < 0;

export const projPos = p => { const k = clamp(p.t / p.dur, 0, 1); return {x: lerp(p.x0, p.x1, k), y: lerp(p.y0, p.y1, k) - p.arc * 4 * k * (1 - k)}; };
export function updateProj(dt) {
  for (const p of S.proj.slice()) {
    p.t += dt; p.rot += dt * 10;
    if (p.t < p.dur) continue;
    S.proj.splice(S.proj.indexOf(p), 1);
    if (S.over) continue;
    if (p.kind === 'junk') landJunk(p);
    else if (p.lob) { const dmg = (p.spec.junk ? 1 : p.spec.v) * p.mult; hurtCore(1 - p.side, dmg, p.x1, p.y1, p.src); }
    else resolveStraight(p);
  }
}
function landJunk(p) {
  const o = 1 - p.side;
  let pp = p.landP;
  for (let k = 0; k < 12 && !roomAt(o, p.lane, pp); k++) pp += GAP;
  pp = Math.min(pp, SIDE[o].end - 4);
  const d = newDie({v: p.junk === 'fuse' ? 6 : p.junk === 'lead' ? 4 : 1, junk: p.junk, thrown: p.thrown}, o, p.lane, pp);
  d.pop = 1;
  burst(p.x1, p.y1, '#8a8f98', 8, 130, 2.5, 300, .35, 1);
}
function resolveStraight(p) {
  const o = 1 - p.side, l = p.lane, side = S.sides[o];
  const pips = p.spec.junk ? 1 : p.spec.v;
  let dmg = pips * p.mult;
  const x = p.x1, y = p.y1;
  // the wall across the lane soaks it first
  if (side.shield[l] > 0) {
    const soak = Math.min(side.shield[l], dmg);
    side.shield[l] -= soak; dmg -= soak;
    say(x, y - 30, `wall −${Math.round(soak)}`, '#8cc2ff', 14);
    burst(x, y, '#8cc2ff', 10, 200, 3, 0, .3, 2);
    if (dmg <= 0) return;
  }
  const ti = frontCard(o, l);
  if (ti >= 0) {
    if (pips < 2) { say(x, y - 30, 'clink', '#c9d6da', 12); return; }
    let n = p.kind === 'slam' ? 1 + (pips >= 7 ? 1 : 0) : 1 + (pips >= 8 ? 1 : 0) + (p.spec.spiky ? 1 : 0);
    if (p.kind === 'spill') n = 1;
    crackCard(o, l, ti, n, p.side);
    if (p.src) p.src.totalCracks += n;
  } else hurtCore(o, dmg * OPEN_MULT, x, y, p.src);   // an open lane: the core is exposed
}
export function crackCard(side, l, i, n, by) {
  const c = S.sides[side].slots[l][i];
  if (!c || c.wreck) return;
  c.cracks += n; c.hitT = .3;
  const x = slotX(side, i), y = LY[l];
  burst(x, y, '#ffe27a', 10, 220, 2.5, 0, .3, 2);
  if (side === 1) S.stats.cracksDealt += n; else S.stats.cracksTaken += n;
  if (c.cracks >= c.max) {
    c.cracks = c.max; c.wreck = 2; c.load = []; c.wind = 0; c.outQ = []; c.hold = null;
    // dice inside fall back onto the belt
    for (const d of S.dice) if (d.side === side && d.lane === l && d.state === 'proc' && d.slot === i) { d.state = 'lane'; d.p += 1; }
    burst(x, y, '#a08060', 26, 300, 5, 500, .8, 1); ring(x, y, 'rgba(255,200,150,.9)', 20, 90, .5); shake(.5);
    say(x, y - 64, 'WRECKED!', side === 1 ? '#ffd25e' : '#ff8a73', 19);
    if (side === 1) { S.stats.wrecks++; S.sides[0].gears += SALVAGE; say(x, y - 40, `+${SALVAGE} ⚙ salvage`, '#ffd25e', 13); }
  } else say(x, y - 64, n > 1 ? `CRACK ×${n}` : 'crack', side === 1 ? '#ffe7a0' : '#ffb0a0', 15);
}
function hurtCore(side, dmg, x, y, src) {
  if (dmg <= 0 || S.over) return;
  const s = S.sides[side];
  if (!(side === 0 && opts.god)) s.core = Math.max(0, s.core - dmg);
  S.hitFlash[side] = 1;
  if (src) src.totalDmg += dmg;
  if (side === 1) S.stats.coreDmg += dmg;
  say(x, y - 40, `-${Math.round(dmg)}`, side === 1 ? '#ff8a73' : '#ff5a4a', Math.min(30, 16 + dmg * .6));
  burst(x, y, side === 1 ? '#ffe27a' : '#ff8a73', 14, 260, 3, 0, .35, 2); shake(side === 0 ? .4 : .2);
  if (s.core <= 0) {
    S.over = side === 1 ? 'won' : 'lost';
    burst(SIDE[side].coreX, 250, '#ffd25e', 60, 420, 5, 300, 1, 1); shake(1);
  }
}

export function updateCards(dt) {
  for (let s = 0; s < 2; s++) for (let l = 0; l < NLANES; l++) S.sides[s].slots[l].forEach((c, i) => {
    if (!c) return;
    if (c.pop < 1) c.pop = Math.min(1, c.pop + dt / .3);
    c.hitT = Math.max(0, c.hitT - dt);
    c.work = Math.max(0, c.work - dt / .3); c.fire = Math.max(0, c.fire - dt / .4);
    c.lever = lerp(c.lever, c.mode, 1 - Math.exp(-20 * dt));
    if (c.wreck) return;
    c.busy = Math.max(0, c.busy - dt);
    if (c.wind > 0) {
      c.wind -= dt;
      if (c.wind <= 0 && c.load.length) {
        const x = slotX(s, i), y = LY[l];
        if (c.kind === 'pult') launchLob(s, l, x, y - 30, c.load[0], 1.25, 'pult', c);
        if (c.kind === 'hammer') { launchStraight(s, l, x + SIDE[s].dir * 34, y - 6, c.load[0], 1, 'slam', c); shake(.3); }
        c.fire = 1; c.load = [];
      }
    }
  });
}

// ============================================================ turns
export function startRun() {
  if (S.phase !== 'draft' || !draftDone() || S.over) return false;
  S.phase = 'run'; S.runT = 0; S.idleT = 0;
  S.turnStart = {cracksDealt: S.stats.cracksDealt, coreDmg: S.stats.coreDmg, core: S.sides[0].core, wrecks: S.stats.wrecks};
  return true;
}
function lineBusy() {
  if (S.proj.length) return true;
  for (const sd of S.sides) if (sd.queue.some(q => q.length)) return true;
  if (S.dice.some(d => d.state !== 'lane' || d.wait < .3)) return true;
  for (const sd of S.sides) for (const row of sd.slots) for (const c of row) if (c && !c.wreck && (c.wind > 0 || c.outQ.length)) return true;
  return false;
}
function endRun() {
  const st = S.turnStart;
  // wrecks come back with one bolt left; walls halve
  for (const sd of S.sides) {
    for (const row of sd.slots) for (const c of row) if (c && c.wreck) { c.wreck--; if (!c.wreck) { c.cracks = c.max - 1; c.pop = -.2; } }
    sd.shield = sd.shield.map(v => Math.floor(v / 2));
  }
  S.sides[0].gears += INCOME;
  // the foe changes as it breaks down
  const foe = S.sides[1], nx = COLOSSUS[S.foePhase + 1];
  let phaseMsg = null;
  if (nx && foe.core / foe.max <= nx.at) { buildFoe(S.foePhase + 1, false); phaseMsg = nx; }
  S.turn++;
  rollFeeder();
  if (phaseMsg) S.banner = {title: `PHASE ${S.foePhase + 1} · ${phaseMsg.name}`, desc: phaseMsg.desc, t: 0, life: 4};
  else S.banner = {title: `TURN ${S.turn - 1}: ${S.stats.cracksDealt - st.cracksDealt} cracks · ${Math.round(S.stats.coreDmg - st.coreDmg)} to the core`,
    desc: `The Works took ${Math.round(st.core - S.sides[0].core)} · +${INCOME} ⚙ income`, t: 0, life: 2.6, small: true};
}
export function update(rawDt) {
  const dt = rawDt * opts.speed;
  S.t += dt;
  S.shake = Math.max(0, S.shake - rawDt * 2.4);
  S.hitFlash = S.hitFlash.map(v => Math.max(0, v - rawDt * 2));
  updateFx(dt);
  if (S.banner) { S.banner.t += rawDt; if (S.banner.t > S.banner.life) S.banner = null; }
  if (S.paused) return;
  for (const sd of S.sides) for (const row of sd.slots) for (const c of row) if (c && c.pop < 1) c.pop = Math.min(1, c.pop + rawDt / .3);
  if (S.over) { updateProj(dt); return; }
  if (S.phase === 'draft') {
    if (S.pickTurn === 1) { S.foeT -= dt; if (S.foeT <= 0) foePick(); }
    return;
  }
  S.runT += dt;
  updateCards(dt); updateDice(dt); updateProj(dt);
  S.idleT = lineBusy() ? 0 : S.idleT + dt;
  if (S.idleT > .6 || S.runT > RUN_MAX) endRun();
}
function updateFx(dt) {
  const keep = [];
  for (const p of S.parts) { p.t += dt; if (p.t >= p.life) continue; p.vy += p.g * dt; const k = Math.exp(-2.2 * dt); p.vx *= k; p.vy *= k; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; keep.push(p); }
  S.parts = keep;
  for (const t of S.texts.slice()) { t.t += dt; if (t.t >= t.life) S.texts.splice(S.texts.indexOf(t), 1); }
}

// ============================================================ headless play
// Plays a whole fight with the auto-drafter and a fixed board.
export function playFight({seed: sd = 1, layout = null, maxTurns = 30, dt = 1 / 20} = {}) {
  setSeed(sd);
  newGame(layout);
  while (!S.over && S.turn <= maxTurns) {
    let g = 0;
    while (S.phase === 'draft' && !draftDone() && g++ < 200) { if (S.pickTurn === 0) autoPick(); else update(1); }
    startRun();
    g = 0;
    while (S.phase === 'run' && !S.over && g++ < 4000) update(dt);
  }
  return {won: S.over === 'won', lost: S.over === 'lost', turns: S.turn, works: Math.round(S.sides[0].core), foe: Math.round(S.sides[1].core), ...S.stats};
}
