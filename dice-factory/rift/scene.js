// The Diceon Sphere · The Rift: a mockup (helpers shared with the duel mockup).
// The drawing helpers and machine art are the game's own (rows/view.js).
const W = 1280, H = 640;
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
const PHONE = new URLSearchParams(location.search).has('phone');
if (PHONE) document.body.classList.add('phone');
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

const S = {t: 0, shield: 0};
const COL = {
  ink: '#2b2620', card: '#f7f0e1', gold: '#ffd25e', hot: '#ffc2a6', ember: '#ff7a2f', ice: '#c9ecff',
  drop: '#ff5a4a', blk: '#8cc2ff', heal: '#7fe08a', venom: '#7ac943', pip: '#f2c14e',
  route: '#2fae92', mod: '#a66ad6', weapon: '#e2533d', defense: '#3d8be0', pool: '#e0a214', junk: '#6b6f73', foe: '#8a3a28',
};
const TINT = {route: '#d8f0ea', mod: '#eedff8', weapon: '#fde3d8', defense: '#dfeafa', junk: '#e2e2de', foe: '#f1dccd'};
const MEGA = 15, HOPPER_MAX = 8;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const easeOut = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const outDirs = () => [{x: 1, y: 0}];
const angDiff = (a, b) => b - a;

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
  if (outline) { ctx.lineWidth = outline; ctx.strokeStyle = 'rgba(20,14,8,.9)'; ctx.lineJoin = 'round'; ctx.strokeText(s, x, y); }
  ctx.fillStyle = col; ctx.fillText(s, x, y);
}
function fitTxt(s, x, y, size, maxW, col, align = 'center', weight = 800) {
  ctx.font = `${weight} ${size}px system-ui,sans-serif`;
  while (size > 8 && ctx.measureText(s).width > maxW) { size -= 1; ctx.font = `${weight} ${size}px system-ui,sans-serif`; }
  txt(s, x, y, size, col, align, weight);
}
function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const c = s => Math.round(lerp((pa >> s) & 255, (pb >> s) & 255, t));
  return `rgb(${c(16)},${c(8)},${c(0)})`;
}
const PIPS = {1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]]};
function drawDie(x, y, d, rot = 0, s = 1, size = 22, glow = null) {
  if (s <= .01) return;
  const v = d.show ?? d.v, mega = d.v >= MEGA;
  size += d.v > 6 ? Math.min(mega ? 14 : 7, (d.v - 6) * 1.1) : 0;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  const h = size / 2;
  if (glow) circle(0, 0, h + 7, glow);
  if (d.hot) circle(0, 0, h + 6 + Math.sin(S.t * 20) * 1.2, 'rgba(255,120,50,.28)');
  if (d.ice) circle(0, 0, h + 5, 'rgba(180,230,255,.3)');
  rr(-h + 1, -h + 3, size, size, 5, 'rgba(0,0,0,.35)');
  let face = mega ? '#ffe07a' : (d.hot ? COL.hot : (d.ice ? COL.ice : '#fff')), edge = COL.ink, ink = COL.ink;
  // junk dice
  if (d.junk === 'slag') { face = '#5d6165'; edge = '#2a2c2e'; ink = '#c9cdd1'; }
  if (d.junk === 'lead') { face = '#4a5866'; edge = '#1e2730'; ink = '#dfe7ee'; }
  if (d.junk === 'fuse') { face = '#2b2b2b'; edge = '#000'; ink = '#ffb27a'; }
  if (d.junk === 'gum') { face = '#f39ac0'; edge = '#9a3a66'; ink = '#5a1a3a'; }
  if (d.theirs) { edge = '#7a2a1a'; }
  rr(-h, -h, size, size, d.junk === 'gum' ? h : 5, face, edge, 1.8);
  if (d.junk === 'slag') for (const [px, py, r] of [[-5, -6, 3], [5, 4, 2.5], [-3, 6, 2]]) circle(px, py, r, '#45494c');
  if (d.junk === 'lead') { rr(-h + 3, -h - 5, size - 6, 5, 2, '#2e3a44'); }
  if (d.junk === 'fuse') { ctx.beginPath(); ctx.moveTo(h - 3, -h + 2); ctx.quadraticCurveTo(h + 6, -h - 6, h + 2, -h - 11); ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 2; ctx.stroke(); circle(h + 2, -h - 12, 3 + Math.sin(S.t * 30), COL.gold); }
  if (PIPS[v]) for (const [px, py] of PIPS[v]) circle(px * size * .26, py * size * .26, size * .1, ink);
  ctx.restore();
}
function miniDie(x, y, v, s = 10, fill = '#fff') {
  rr(x - s / 2, y - s / 2, s, s, 2, fill, COL.ink, 1);
  if (PIPS[v]) for (const [px, py] of PIPS[v]) circle(x + px * s * .26, y + py * s * .26, s * .09, COL.ink);
}

// ============================================================ The Diceon Sphere · The Rift: a mockup (no rules)
// A sci-fi station built around a rift into the dice dimension. The rift spills raw dice into the
// Roller; Tethers pull more out; a feed-back chute returns dice to shape what comes out. Pulling
// raises instability, and past the line, things come through.
function wrapText(s, x, y, w, size, col, lh = 1.3, weight = 600, maxLines = 9) {
  ctx.font = `${weight} ${size}px system-ui,sans-serif`;
  let ln = '', yy = y, n = 0;
  for (const wd of String(s).split(' ')) {
    const t = ln ? ln + ' ' + wd : wd;
    if (ctx.measureText(t).width > w && ln) { txt(ln, x, yy, size, col, 'left', weight); yy += size * lh; ln = wd; if (++n >= maxLines) return yy; }
    else ln = t;
  }
  if (ln) { txt(ln, x, yy, size, col, 'left', weight); yy += size * lh; }
  return yy;
}
function tag(x, y, s, col = '#dff6ff', bg = 'rgba(6,14,26,.92)') {
  ctx.font = '900 10px system-ui,sans-serif';
  const w = ctx.measureText(s).width + 12;
  rr(x - w / 2, y - 9, w, 18, 9, bg, col, 1.2);
  txt(s, x, y + .5, 10, col, 'center', 900);
}
const buttons = [];
function button(x, y, w, h, label, on, fn, size = 12) {
  buttons.push({x, y, w, h, fn});
  rr(x, y, w, h, 8, on ? '#3fe0d0' : '#14304a', on ? '#bff7f0' : 'rgba(120,200,255,.3)', 1.5);
  fitTxt(label, x + w / 2, y + h / 2 + 1, size, w - 10, on ? '#04201c' : '#dff6ff', 'center', 900);
}
let view = +(new URLSearchParams(location.search).get('view') || 1) - 1;   // 0 calm · 1 breach
const SF = {bg0: '#081322', bg1: '#0c1b30', panel: '#10233c', edge: 'rgba(120,200,255,.22)', teal: '#3fe0d0', violet: '#a77bff', amber: '#ffc35e', red: '#ff5a6a', ink: '#dff6ff', mute: '#8fb3cc'};

// ============================================================ dice: holographic cubes
function holoDie(x, y, v, size = 16, kind = 'rolled') {
  const h = size / 2;
  const col = kind === 'raw' ? 'rgba(167,123,255,' : kind === 'void' ? 'rgba(40,10,60,' : 'rgba(63,224,208,';
  circle(x, y, h + 5, kind === 'void' ? 'rgba(167,60,255,.28)' : col + '.18)');
  rr(x - h, y - h, size, size, 4, kind === 'void' ? '#1a0b26' : col + '.32)', kind === 'void' ? '#a74bff' : col + '1)', 1.6);
  if (kind === 'raw') { line(x - h + 3, y - h + 3, x + h - 3, y + h - 3, 'rgba(167,123,255,.35)', 1); return; }
  const P = {1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]]};
  const ink = kind === 'void' ? '#c58bff' : '#ffffff';
  for (const [px2, py] of (P[v] || [])) circle(x + px2 * size * .26, y + py * size * .26, size * .09, ink);
}
// a glowing mag-rail between points, with dice sliding along it
function rail(pts, dice, o = {}) {
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const path = () => { ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); };
  path(); ctx.strokeStyle = '#0a1626'; ctx.lineWidth = 14; ctx.stroke();
  path(); ctx.strokeStyle = o.col || 'rgba(63,224,208,.55)'; ctx.lineWidth = 2; ctx.stroke();
  path(); ctx.strokeStyle = o.col || 'rgba(63,224,208,.9)'; ctx.lineWidth = 2; ctx.setLineDash([3, 14]); ctx.lineDashOffset = -S.t * 50; ctx.stroke();
  ctx.restore();
  if (!dice) return;
  const segs = []; let len = 0;
  for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); segs.push([pts[i - 1], pts[i], l]); len += l; }
  dice.forEach((d, k) => {
    let dist = ((k / dice.length + S.t * (o.speed || .12)) % 1) * len;
    for (const [a, b, l] of segs) { if (dist <= l) { const u = dist / l; holoDie(lerp(a[0], b[0], u), lerp(a[1], b[1], u), d.v, o.size || 15, d.kind || 'rolled'); break; } dist -= l; }
  });
}

// ============================================================ the rift
const RX = 330, RY = 230;
function drawRift(breach) {
  const hot = breach ? 1 : 0;
  // halo
  for (let i = 5; i >= 1; i--) circle(RX, RY, 70 + i * 16, `rgba(${breach ? '255,70,110' : '167,123,255'},${.05 * (6 - i) / 2})`);
  // the ring frame of the station
  ringStroke(RX, RY, 104, '#1e3a5a', 16); ringStroke(RX, RY, 104, 'rgba(120,200,255,.35)', 2);
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; rr(RX + Math.cos(a) * 104 - 6, RY + Math.sin(a) * 104 - 6, 12, 12, 3, '#14304a', 'rgba(63,224,208,.6)', 1.5); }
  // the swirl: arcs turning slowly
  ctx.save(); ctx.beginPath(); ctx.arc(RX, RY, 94, 0, Math.PI * 2); ctx.clip();
  const g = ctx.createRadialGradient(RX, RY, 4, RX, RY, 94);
  g.addColorStop(0, breach ? '#ffd0e0' : '#f0e8ff'); g.addColorStop(.25, breach ? '#ff4a7a' : '#a77bff'); g.addColorStop(.7, breach ? '#5a0a2a' : '#2a1060'); g.addColorStop(1, '#0a0618');
  ctx.fillStyle = g; ctx.fillRect(RX - 100, RY - 100, 200, 200);
  for (let i = 0; i < 7; i++) {
    const a0 = S.t * (.35 + hot * .6) + i * .9, r = 18 + i * 11;
    ctx.beginPath(); ctx.arc(RX, RY, r, a0, a0 + 2.2); ctx.strokeStyle = `rgba(${breach ? '255,180,200' : '220,200,255'},${.5 - i * .05})`; ctx.lineWidth = 3; ctx.stroke();
  }
  // raw dice tumbling in the far side
  for (let i = 0; i < 6; i++) { const a = S.t * .3 + i * 1.05, r = 30 + (i % 3) * 18; holoDie(RX + Math.cos(a) * r, RY + Math.sin(a) * r * .8, 0, 10 + (i % 3) * 2, 'raw'); }
  ctx.restore();
  txt('THE RIFT', RX, RY - 128, 13, SF.violet, 'center', 900);
}
// the Roller: raw dice fall in, rolled dice come out
function drawRoller(x, y, voidLeak) {
  rr(x - 70, y - 40, 140, 82, 14, '#14304a', 'rgba(63,224,208,.7)', 2);
  rr(x - 56, y - 26, 112, 44, 10, '#081322', 'rgba(120,200,255,.3)', 1.5);
  // dice tumbling behind the window
  ctx.save(); ctx.beginPath(); ctx.roundRect(x - 56, y - 26, 112, 44, 10); ctx.clip();
  for (let i = 0; i < 5; i++) { const u = (S.t * .5 + i / 5) % 1; holoDie(x - 50 + u * 100, y - 4 + Math.sin(u * Math.PI * 3 + i) * 8, (i % 6) + 1, 13, voidLeak && i === 2 ? 'void' : 'rolled'); }
  ctx.restore();
  txt('ROLLER', x, y + 30, 11, SF.teal, 'center', 900);
}
// a rig (machine) in the sci-fi style, with module gems and tucked crew
function rig(x, y, r) {
  const w = 132, h = 128, X = x - w / 2, Y = y - h / 2;
  if (r.crew) {
    rr(X + 10 + 2, Y + h - 26 + 4, 124, 64, 10, 'rgba(0,0,0,.4)');
    rr(X + 10, Y + h - 26, 124, 64, 10, '#1a2c48', '#7fb8ff', 2);
    circle(X + 30, Y + h + 22, 11, '#f0c9a0'); ringStroke(X + 30, Y + h + 22, 11, '#0a1626', 1.5);
    rr(X + 19, Y + h + 9, 22, 7, 3, r.crewCol || '#3fe0d0');
    txt(r.crew, X + 46, Y + h + 15, 11, SF.ink, 'left', 900);
    fitTxt(r.crewText, X + 46, Y + h + 29, 9, 84, SF.mute, 'left', 600);
  }
  rr(X + 3, Y + 5, w, h, 12, 'rgba(0,0,0,.45)');
  rr(X, Y, w, h, 12, '#10233c', r.edge || 'rgba(120,200,255,.5)', 2);
  rr(X + 6, Y + 6, w - 12, 20, 6, r.col);
  fitTxt(r.name, x, Y + 16, 12, w - 20, '#04121e', 'center', 900);
  rr(X + 10, Y + 32, w - 20, 50, 8, '#081322');
  r.art(x, Y + 57);
  txt(r.stat, X + 12, Y + 96, 13, SF.ink, 'left', 900);
  // module bays
  (r.mods || []).forEach((m, i) => {
    const mx = X + 20 + i * 26, my = Y + 114;
    if (!m) { ctx.setLineDash([3, 3]); ringStroke(mx, my, 9, 'rgba(120,200,255,.4)', 1.5); ctx.setLineDash([]); return; }
    if (m === 'crew') { circle(mx, my, 9, '#1a2c48'); tri(mx - 4, my - 2, mx + 4, my - 2, mx, my + 4, '#7fb8ff'); return; }
    ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + Math.PI / 6; ctx.lineTo(mx + Math.cos(a) * 9, my + Math.sin(a) * 9); } ctx.closePath();
    ctx.fillStyle = m; ctx.fill(); ctx.strokeStyle = '#04121e'; ctx.lineWidth = 1.5; ctx.stroke();
  });
}
const ART = {
  tether: (x, y) => { ctx.beginPath(); ctx.ellipse(x, y + 4, 22, 10, 0, Math.PI, 0); ctx.fillStyle = '#2a4a6a'; ctx.fill(); line(x, y + 4, x, y - 16, '#7fb8ff', 3); circle(x, y - 18, 5, SF.violet); circle(x, y - 18, 9, 'rgba(167,123,255,.3)'); },
  forge: (x, y) => { rr(x - 18, y - 14, 36, 28, 8, '#2a1a3a', '#ff8a5a', 2); circle(x, y, 9, '#ff8a5a'); circle(x, y, 5, '#ffe0c0'); },
  cannon: (x, y) => { rr(x - 22, y - 6, 44, 12, 4, '#2a4a6a', '#7fb8ff', 1.5); for (let i = 0; i < 4; i++) rr(x - 16 + i * 9, y - 9, 4, 18, 1, SF.teal); circle(x - 16, y + 10, 6, '#14304a'); },
  stab: (x, y) => { for (let i = 0; i < 3; i++) ringStroke(x, y, 6 + i * 6, `rgba(63,224,208,${.8 - i * .2})`, 2); },
};

// ============================================================ the scene
function station(breach) {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, SF.bg1); g.addColorStop(1, SF.bg0);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // starfield and deck grid
  for (let i = 0; i < 80; i++) circle((i * 97) % W, 50 + (i * 53) % 420, (i % 3) * .5 + .5, 'rgba(200,230,255,.25)');
  rr(8, 50, 942, 424, 16, 'rgba(16,35,60,.55)', SF.edge, 1.5);
  ctx.strokeStyle = 'rgba(120,200,255,.05)'; ctx.lineWidth = 1;
  for (let x = 8; x < 950; x += 32) { ctx.beginPath(); ctx.moveTo(x, 50); ctx.lineTo(x, 474); ctx.stroke(); }
  // tether beams pulling from the rift (pulses travel toward the rigs)
  const T1 = [110, 120], T2 = [110, 340];
  for (const [tx, ty] of [T1, T2]) {
    ctx.save(); ctx.strokeStyle = 'rgba(167,123,255,.35)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(tx + 50, ty); ctx.lineTo(RX - 70, RY + (ty - RY) * .3); ctx.stroke();
    ctx.strokeStyle = 'rgba(220,200,255,.9)'; ctx.lineWidth = 2; ctx.setLineDash([4, 12]); ctx.lineDashOffset = S.t * 60; ctx.stroke(); ctx.restore();
    for (let k = 0; k < 2; k++) { const u = (S.t * .35 + k / 2) % 1; holoDie(lerp(RX - 70, tx + 50, u), lerp(RY + (ty - RY) * .3, ty, u), 0, 12, 'raw'); }
  }
  drawRift(breach);
  // raw dice spilling down into the Roller
  for (let k = 0; k < 3; k++) { const u = (S.t * .5 + k / 3) % 1; holoDie(RX + Math.sin(k * 2) * 10, lerp(RY + 70, 382, u), 0, 12, breach && k === 1 ? 'void' : 'raw'); }
  drawRoller(RX, 410, breach);
  // tether rigs bring their raw dice down to the roller too
  rail([[T1[0], T1[1] + 64], [T1[0], 410], [RX - 70, 410]], [{v: 0, kind: 'raw'}, {v: 0, kind: 'raw'}], {col: 'rgba(167,123,255,.7)', speed: .1, size: 12});
  rail([[T2[0] + 66, T2[1] + 30], [RX - 70, 420]], [{v: 0, kind: 'raw'}], {col: 'rgba(167,123,255,.7)', speed: .12, size: 12});
  rig(T1[0], T1[1], {name: 'TETHER', col: SF.violet, art: ART.tether, stat: '+3 dice · +1 ⚠', mods: [null]});
  rig(T2[0], T2[1], {name: 'TETHER', col: SF.violet, art: ART.tether, stat: '+3 dice · +1 ⚠', mods: ['crew'], crew: 'Rift Tech', crewText: '−1 instability a turn', crewCol: SF.violet});
  // rolled dice head out to the factory
  rail([[RX + 70, 410], [520, 410], [520, 300], [580, 300]], [{v: 6}, {v: 3}, {v: 5}, {v: 6}, {v: 2}], {speed: .1});
  rig(650, 300, {name: 'PLASMA FORGE', col: '#ff8a5a', art: ART.forge, stat: '+2 · 12/s', mods: ['#ff8a5a', 'crew'], crew: 'Stoker', crewText: '×2 this shift', crewCol: '#ff8a5a'});
  rail([[716, 300], [800, 300]], [{v: 6}, {v: 7}], {speed: .14});
  rig(866, 300, {name: 'RAIL CANNON', col: SF.teal, art: ART.cannon, stat: '×1 dmg · 10/s', mods: ['#ffc35e', null]});
  // the feed-back chute: 6s returned to the rift to tune it
  rail([[650, 236], [650, 120], [RX + 110, 120], [RX + 76, RY - 50]], [{v: 6}, {v: 6}, {v: 6}], {col: 'rgba(255,195,94,.85)', speed: .09});
  rig(650, 120 - 4, {name: 'RESONATOR', col: SF.amber, art: ART.stab, stat: 'feeds 6s back', mods: []});
  tag(RX + 160, 100, 'feeding 6s back: more 6s come out', SF.amber);
  tag(RX, 470 - 4, 'spill: 4 raw dice a turn, free', SF.violet);
  if (breach) {
    // something comes through
    const cx = RX + 40, cy = RY + 20;
    ctx.save(); ctx.translate(cx, cy);
    rr(-34, -40, 78, 70, 14, '#3a1420', '#ff5a6a', 3);
    for (let i = 0; i < 4; i++) line(-30 + i * 18, 30, -38 + i * 22, 56, '#ff5a6a', 4);
    circle(-6, -14, 10, '#1a0810'); circle(-6, -14, 6, '#ff5a6a'); circle(18, -14, 6, '#1a0810'); circle(18, -14, 3.5, '#ff5a6a');
    ctx.restore();
    tag(cx + 6, cy - 62, 'A RIFT CONSTRUCT IS COMING THROUGH', SF.red);
    // void dice leaking onto the rail
    for (let k = 0; k < 3; k++) holoDie(420 + k * 30, 410, 3, 14, 'void');
    tag(445, 386, 'void dice leaking', '#c58bff');
    ctx.fillStyle = `rgba(255,40,80,${.06 + .04 * Math.sin(S.t * 4)})`; ctx.fillRect(8, 50, 942, 424);
  }
}
// ============================================================ the side panel: the rift's numbers
function panel(breach) {
  const x = 960, y = 50, w = 308, h = 424;
  rr(x, y, w, h, 16, SF.panel, breach ? SF.red : SF.edge, breach ? 2.5 : 1.5);
  txt('THE RIFT', x + 16, y + 22, 13, SF.violet, 'left', 900);
  // dice per turn
  txt('DICE A TURN', x + 16, y + 48, 10, SF.mute, 'left', 900);
  [['spill', '4', SF.violet], ['tethers ×2', '+6', SF.violet], ['total', '10', SF.ink]].forEach(([k, v, c], i) => { txt(k, x + 16, y + 68 + i * 18, 12, SF.mute, 'left', 700); txt(v, x + 150, y + 68 + i * 18, 13, c, 'right', 900); });
  // what comes out: tuned by what you feed back
  txt('WHAT COMES OUT', x + 172, y + 48, 10, SF.mute, 'left', 900);
  const bias = [10, 12, 14, 15, 18, 31];
  bias.forEach((b, i) => { const bh = b * 1.6; rr(x + 172 + i * 20, y + 116 - bh, 16, bh, 3, i === 5 ? SF.amber : 'rgba(63,224,208,.7)'); txt(String(i + 1), x + 180 + i * 20, y + 126, 9, SF.mute, 'center', 800); });
  txt('6s ×2 from feeding', x + 172, y + 142, 9, SF.amber, 'left', 800);
  // instability gauge
  const v = breach ? .88 : .62, gx = x + 16, gy = y + 172, gw = w - 32;
  txt('INSTABILITY', gx, gy, 11, breach ? SF.red : SF.ink, 'left', 900);
  txt(`${Math.round(v * 100)}%`, gx + gw, gy, 15, breach ? SF.red : SF.amber, 'right', 900);
  rr(gx, gy + 14, gw, 18, 9, '#081322', SF.edge, 1);
  const grad = ctx.createLinearGradient(gx, 0, gx + gw, 0); grad.addColorStop(0, SF.teal); grad.addColorStop(.55, SF.amber); grad.addColorStop(1, SF.red);
  rr(gx + 2, gy + 16, (gw - 4) * v, 14, 7, grad);
  [[.5, 'void dice'], [.8, 'constructs'], [1, 'anomaly']].forEach(([t, l]) => { const lx = gx + gw * t; line(lx, gy + 10, lx, gy + 36, '#ffffff', 1.5); txt(l, Math.min(lx, gx + gw - 2), gy + (t === 1 ? 58 : 46), 9, t >= .8 ? SF.red : SF.amber, t === 1 ? 'right' : 'center', 800); });
  txt('EACH TURN', gx, gy + 76, 10, SF.mute, 'left', 900);
  [['tethers ×2', '+2', SF.red], ['Resonator', '+1', SF.red], ['Rift Tech', '−1', SF.teal], ['Stabilizer', '—', SF.mute]].forEach(([k, val, c], i) => { txt(k, gx, gy + 96 + i * 18, 12, SF.mute, 'left', 700); txt(val, gx + 140, gy + 96 + i * 18, 13, c, 'right', 900); });
  txt('net', gx + 172, gy + 96, 12, SF.mute, 'left', 700); txt('+2 / turn', gx + gw, gy + 96, 14, SF.amber, 'right', 900);
  wrapText(breach ? 'Past 80%: a rift construct crawls out and digs in next to your station. Clear it, or calm the rift by feeding it void dice.' : 'Pull harder to keep up with the scale curve, but every tether pushes instability toward the line where things come through.', gx, gy + 184, gw, 12, breach ? '#ffb0bc' : SF.ink, 1.35, 600, 4);
}
// ============================================================ hand and hud
const HAND = [
  {kind: 'RIG', name: 'Tether', col: SF.violet, text: '+3 dice a turn · +1 instability', cost: 2},
  {kind: 'MODULE', name: 'Stabilizer', col: SF.teal, text: 'soaks 2 instability a turn · permanent', cost: 2},
  {kind: 'MODULE', name: 'Resonator', col: SF.amber, text: 'what you feed back, comes back more', cost: 1},
  {kind: 'CREW', name: 'Rift Tech', col: '#7fb8ff', text: 'tucks under a rig: −1 instability a turn', cost: 1},
  {kind: 'RIG', name: 'Loaded Roller', col: SF.teal, text: 'keeps any 5 or 6 it rolls', cost: 3},
];
function drawHand() {
  rr(0, 482, W, H - 482, 0, '#060e1a');
  for (let k = 0; k < 3; k++) rr(18 + k * 2, 502 - k * 2, 64, 92, 8, '#14304a', '#04121e', 2);
  txt('DECK', 52, 538, 11, SF.ink, 'center', 900); txt('11', 52, 558, 18, SF.ink, 'center', 900);
  HAND.forEach((c, i) => {
    const x = 104 + i * 132, y = 494, w = 122, h = 134;
    rr(x + 2, y + 4, w, h, 12, 'rgba(0,0,0,.45)');
    rr(x, y, w, h, 12, SF.panel, c.col, 2);
    txt(c.kind, x + 10, y + 14, 9, c.col, 'left', 900);
    circle(x + w - 14, y + 14, 10, c.col); txt(String(c.cost), x + w - 14, y + 15, 11, '#04121e', 'center', 900);
    rr(x + 8, y + 26, w - 16, 44, 8, '#081322');
    const a = {Tether: ART.tether, Stabilizer: ART.stab, Resonator: ART.stab, 'Loaded Roller': ART.cannon}[c.name];
    if (a) a(x + w / 2, y + 50); else { circle(x + w / 2, y + 48, 12, '#f0c9a0'); rr(x + w / 2 - 12, y + 34, 24, 8, 3, SF.violet); }
    fitTxt(c.name, x + w / 2, y + 86, 14, w - 14, SF.ink, 'center', 900);
    wrapText(c.text, x + 10, y + 104, w - 20, 9.5, SF.mute, 1.25, 600, 3);
  });
  rr(780, 494, 488, 134, 14, SF.panel, SF.edge, 1.5);
  txt(view ? 'BREACH' : 'THE STATION CORE', 796, 514, 13, view ? SF.red : SF.ink, 'left', 900);
  wrapText(view
    ? 'You pulled too hard: instability hit 88%. A construct is coming through the rift and void dice are leaking into the Roller. Play Stabilizers, tuck a Rift Tech under a Tether, or feed the rift junk to calm it.'
    : 'The rift spills a few raw dice a turn into the Roller, which gives them faces. Tethers pull more out. The Resonator feeds 6s back, so more 6s come out. Every pull raises instability: that’s the price of scale.', 796, 536, 456, 12, SF.ink, 1.35, 600, 6);
}
function drawHud() {
  rr(0, 0, W, 44, 0, '#060e1a'); line(0, 44, W, 44, SF.edge, 1.5);
  txt('STATION KESTREL · SHIFT 6', 16, 22, 15, SF.teal, 'left', 900);
  ['Calm (62%)', 'Breach (88%)'].forEach((l, k) => button(560 + k * 150, 8, 140, 28, l, k === view, () => { view = k; }, 12));
  txt('◇ 214 flux', 1260, 22, 15, SF.amber, 'right', 900);
}
function draw() { buttons.length = 0; station(view === 1); panel(view === 1); drawHand(); drawHud(); }
cv.addEventListener('pointerdown', e => {
  const r = cv.getBoundingClientRect();
  const p = stageRotated ? {x: (e.clientY - r.top) * W / r.height, y: (r.right - e.clientX) * H / r.width} : {x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height};
  const b = buttons.find(bb => p.x >= bb.x && p.x <= bb.x + bb.w && p.y >= bb.y && p.y <= bb.y + bb.h);
  if (b) b.fn();
});
window.addEventListener('keydown', e => { if (e.key === '1' || e.key === '2') view = +e.key - 1; });
let last = performance.now();
function frame(now) { S.t += Math.min(.05, (now - last) / 1000); last = now; draw(); requestAnimationFrame(frame); }
requestAnimationFrame(frame);
window.__rift = {S, setView: v => { view = v; }, draw};
