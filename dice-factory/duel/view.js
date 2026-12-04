// The Diceon Sphere · Duel: the view. Draws sim.js in the game's art and turns
// taps, clicks and keys into sim actions. No rules live here.
import {
  S, opts, W, H, LY, BELT_DY, SIDE, px, slotX, NLANES, lerp, clamp, easeOut, ri, KINDS, PALETTE, TABS,
  CORE_HP, FOE_HP, COLOSSUS, OPEN_MULT, newGame, setSeed, pickDie, autoPick, draftDone, foeWants, cardAt, canBuild,
  placeCard, scrapCard, moveCard, flipDir, routeLane, frontCard, laneOpen, projPos, startRun, update, playFight,
} from './sim.js';

const QS = new URLSearchParams(location.search);
const PHONE = QS.has('phone') || (!QS.has('desktop') && matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600);
if (PHONE) document.body.classList.add('phone');
if (QS.has('seed')) setSeed(+QS.get('seed'));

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

newGame();

const COL = {
  ink: '#2b2620', card: '#f7f0e1', gold: '#ffd25e', hot: '#ffc2a6', ember: '#ff7a2f', ice: '#c9ecff',
  drop: '#ff5a4a', blk: '#8cc2ff', heal: '#7fe08a', venom: '#7ac943', pip: '#f2c14e',
  route: '#2fae92', mod: '#a66ad6', weapon: '#e2533d', defense: '#3d8be0', pool: '#e0a214', junk: '#6b6f73', foe: '#8a3a28',
};
const TINT = {route: '#d8f0ea', mod: '#eedff8', weapon: '#fde3d8', defense: '#dfeafa', pool: '#fbefc8', junk: '#e2e2de', foe: '#f1dccd'};
const MEGA = 15, HOPPER_MAX = 8;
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
function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const c = s => Math.round(lerp((pa >> s) & 255, (pb >> s) & 255, t));
  return `rgb(${c(16)},${c(8)},${c(0)})`;
}
const PIPS = {1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]]};
function drawDie(x, y, d, rot = 0, s = 1, size = 22, glow = null) {
  if (s <= .01) return;
  const v = d.v;
  size += !d.junk && v > 6 ? Math.min(7, (v - 6) * 1.1) : 0;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  const h = size / 2;
  if (glow) circle(0, 0, h + 7, glow);
  if (d.hot && !d.junk) circle(0, 0, h + 6 + Math.sin(S.t * 20) * 1.2, 'rgba(255,120,50,.28)');
  if (d.spiky && !d.junk) for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Math.PI / 8; tri(Math.cos(a) * (h + 6), Math.sin(a) * (h + 6), Math.cos(a - .3) * h, Math.sin(a - .3) * h, Math.cos(a + .3) * h, Math.sin(a + .3) * h, '#4a4f54'); }
  rr(-h + 1, -h + 3, size, size, 5, 'rgba(0,0,0,.35)');
  let face = d.hot ? COL.hot : '#fff', edge = COL.ink, ink = COL.ink, pips = v;
  if (d.junk === 'slag') { face = '#5d6165'; edge = '#2a2c2e'; ink = '#c9cdd1'; pips = 1; }
  if (d.junk === 'lead') { face = '#4a5866'; edge = '#1e2730'; ink = '#dfe7ee'; pips = 0; }
  if (d.junk === 'fuse') { face = '#2b2b2b'; edge = '#000'; ink = '#ffb27a'; pips = 0; }
  if (d.theirs && !d.junk) edge = '#8a2a1a';
  rr(-h, -h, size, size, 5, face, edge, d.theirs && !d.junk ? 2.4 : 1.8);
  if (d.junk === 'slag') for (const [px2, py, r] of [[-5, -6, 3], [5, 4, 2.5]]) circle(px2 * size / 22, py * size / 22, r * size / 22, '#45494c');
  if (d.junk === 'lead') { rr(-h + 3, -h - 5, size - 6, 5, 2, '#2e3a44'); txt('Pb', 0, 1, size * .42, ink, 'center', 900); }
  if (d.junk === 'fuse') { ctx.beginPath(); ctx.moveTo(h - 3, -h + 2); ctx.quadraticCurveTo(h + 6, -h - 6, h + 2, -h - 11); ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 2; ctx.stroke(); circle(h + 2, -h - 12, 3 + Math.sin(S.t * 30), COL.gold); circle(0, 0, size * .22, '#4a4a4a'); }
  if (PIPS[pips]) for (const [qx, qy] of PIPS[pips]) circle(qx * size * .26, qy * size * .26, size * .1, ink);
  else if (pips > 6) txt(String(pips), 0, 1, size * .6, ink, 'center', 900);
  ctx.restore();
}
function miniDie(x, y, v, s = 10, fill = '#fff') {
  rr(x - s / 2, y - s / 2, s, s, 2, fill, COL.ink, 1);
  if (PIPS[v]) for (const [qx, qy] of PIPS[v]) circle(x + qx * s * .26, y + qy * s * .26, s * .09, COL.ink);
}

// ============================================================ machine art (shared with the ashcan and rows)
function drawIcon(m) {
  const dark = '#2b373c', b = m.work > 0 ? Math.sin((1 - m.work) * Math.PI) : 0, fire = m.fire || 0;
  const t = S ? S.t : 0;
  switch (m.kind) {
    case 'chute': {
      const sh = Math.sin(t * 70) * 2 * m.work;
      ctx.beginPath(); ctx.moveTo(-18 + sh, -12); ctx.lineTo(18 + sh, -12); ctx.lineTo(7, 7); ctx.lineTo(-7, 7); ctx.fillStyle = '#8ea3ab'; ctx.fill();
      ctx.fillStyle = '#5f727a'; ctx.fillRect(-5, 7, 10, 10);
      const hop = m.hopper ? m.hopper.length : 0, fill = hop / HOPPER_MAX;
      rr(-22, 20, 44, 5, 2.5, 'rgba(0,0,0,.3)');
      if (fill > 0) rr(-22, 20, 44 * fill, 5, 2.5, fill > .8 ? COL.drop : '#7fe0c6');
      for (let i = 0; i < 3; i++) miniDie(-10 + i * 10, -19 - Math.sin(t * 50 + i) * 3 * m.work, 3 + i, 9);
      break;
    }
    case 'sorter': case 'oddeven': case 'coin': {
      if (m.kind === 'coin') { circle(-4, 0, 11, '#f0b429'); ringStroke(-4, 0, 11, '#9a6a05', 2); txt('?', -4, 1, 13, '#7a5404', 'center', 900); }
      const la = lerp(-.95, .95, m.lever);
      if (m.kind !== 'coin') { line(-20, 0, 0, 0, dark, 5); circle(0, 0, 6, '#f0b429'); }
      const tip = {x: Math.cos(la) * 14, y: Math.sin(la) * 14};
      if (m.kind !== 'coin') { line(0, 0, tip.x, tip.y, dark, 4); circle(tip.x, tip.y, 4.5, m.lever < .5 ? COL.weapon : COL.defense); }
      break;
    }
    case 'switch': {
      const o = outDirs(m)[0], rel = angDiff(Math.atan2(m.dir.y, m.dir.x), Math.atan2(o.y, o.x));
      ctx.save(); ctx.rotate(rel);
      line(-14, 0, 6, 0, COL.gold, 6); tri(16, 0, 4, -9, 4, 9, COL.gold);
      ctx.restore(); circle(-16, 0, 5, dark);
      break;
    }
    case 'alt': {
      line(-14, -6, 12, -6, m.alt ? '#7a8a90' : COL.gold, 4); tri(18, -6, 10, -12, 10, 0, m.alt ? '#7a8a90' : COL.gold);
      line(-14, 6, 12, 6, m.alt ? COL.gold : '#7a8a90', 4); tri(18, 6, 10, 0, 10, 12, m.alt ? COL.gold : '#7a8a90');
      break;
    }
    case 'prism': {
      tri(0, -16, -16, 12, 16, 12, 'rgba(190,240,255,.9)');
      ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(-16, 12); ctx.lineTo(16, 12); ctx.closePath(); ctx.strokeStyle = '#3d8be0'; ctx.lineWidth = 2; ctx.stroke();
      line(-22, -2, -6, 2, '#ffffff', 2.5);
      line(6, 2, 22, -4, '#e2533d', 2.5); line(6, 4, 20, 14, '#3d8be0', 2.5);
      break;
    }
    case 'crusher': {
      const j = 6 * b;
      ctx.fillStyle = '#6b767d';
      ctx.beginPath(); ctx.moveTo(-18 + j, -14); for (let i = 0; i < 4; i++) { ctx.lineTo(-10 + j + (i % 2) * 6, -10 + i * 7); } ctx.lineTo(-18 + j, 14); ctx.fill();
      ctx.beginPath(); ctx.moveTo(18 - j, -14); for (let i = 0; i < 4; i++) { ctx.lineTo(10 - j - (i % 2) * 6, -10 + i * 7); } ctx.lineTo(18 - j, 14); ctx.fill();
      miniDie(0, 0, 1, 8);
      break;
    }
    case 'echo': {
      const sl = 5 * b;
      rr(-17, -15, 18, 18, 4, '#fff', COL.ink, 2); rr(-3 + sl, -3 + sl, 18, 18, 4, '#d4f3ea', COL.ink, 2);
      circle(-8, -6, 2.3, COL.ink); circle(6 + sl, 6 + sl, 2.3, COL.ink);
      break;
    }
    case 'overflow': {
      line(-18, 0, 12, 0, COL.ink, 4); tri(20, 0, 10, -7, 10, 7, COL.ink);
      ctx.setLineDash([3, 3]); line(0, 0, 0, 14, '#1b6b59', 3); ctx.setLineDash([]); tri(0, 20, -6, 12, 6, 12, '#1b6b59');
      for (let i = 0; i < 3; i++) miniDie(-14 + i * 0, -10 - i * 0, 0, 0);
      break;
    }
    case 'fuser': {
      circle(0, 0, 15, '#5d6e75'); circle(0, 0, 11, '#ffd25e');
      txt('+', 0, 1, 20, COL.ink, 'center', 900);
      if (m.held) miniDie(-14, -14, m.held.v, 12);
      break;
    }
    case 'silo': {
      rr(-12, -22, 24, 42, 8, '#7b858c', dark, 2);
      const n = m.outQ ? m.outQ.length : 0;
      for (let i = 0; i < Math.min(8, n); i++) miniDie(-5 + (i % 2) * 10, 14 - Math.floor(i / 2) * 9, 1 + (i % 6), 8);
      if (m.mode === 1) { rr(-16, -4, 32, 10, 3, COL.drop); txt('HOLD', 0, 1, 8, '#fff', 'center', 900); }
      break;
    }
    case 'bounce': {
      const sq = 1 - .4 * b;
      ctx.beginPath(); for (let i = 0; i <= 6; i++) ctx.lineTo((i % 2 ? 8 : -8), 14 - i * 4 * sq); ctx.strokeStyle = '#59636a'; ctx.lineWidth = 3; ctx.stroke();
      rr(-14, 14 - 24 * sq - 4, 28, 5, 2, COL.route);
      rr(-14, 14, 28, 5, 2, dark);
      break;
    }
    case 'forge': {
      const f = Math.sin(t * 9) * 2, fl = 1 + .7 * b;
      ctx.beginPath(); ctx.moveTo(-13, 6); ctx.lineTo(-15, -6 * fl); ctx.lineTo(-7, -2 * fl); ctx.lineTo(-4, (-17 - f) * fl); ctx.lineTo(2, -4 * fl); ctx.lineTo(9, (-11 + f) * fl); ctx.lineTo(13, 6); ctx.fillStyle = COL.ember; ctx.fill();
      ctx.beginPath(); ctx.moveTo(-7, 6); ctx.lineTo(-4, (-6 - f) * fl); ctx.lineTo(2, 0); ctx.lineTo(5, -6 * fl); ctx.lineTo(7, 6); ctx.fillStyle = '#ffd04a'; ctx.fill();
      rr(-18, 6, 36, 12, 3, '#3a4046');
      break;
    }
    case 'doubler': {
      const slam = 11 * b;
      ctx.fillStyle = '#5a646b'; ctx.fillRect(-3, -25 + slam, 6, 9);
      ctx.fillStyle = '#7b858c'; ctx.fillRect(-16, -18 + slam, 32, 7); ctx.fillRect(-16, 11, 32, 7);
      txt('x2', 0, 3, 14, COL.ink, 'center', 800);
      break;
    }
    case 'drum': {
      circle(0, 0, 18, '#5d6e75'); circle(0, 0, 13, COL.route);
      m.spin = (m.spin || 0) + (.02 + m.work * .5);
      for (let i = 0; i < 3; i++) { const a = m.spin + i * Math.PI / 3; line(-Math.cos(a) * 13, -Math.sin(a) * 13, Math.cos(a) * 13, Math.sin(a) * 13, '#1b6b59', 3); }
      circle(0, 0, 3.5, '#f0b429');
      break;
    }
    case 'flipper': {
      ctx.save(); ctx.rotate(b * Math.PI);
      miniDie(-8, 0, 1, 14); miniDie(8, 0, 6, 14);
      ctx.restore();
      ctx.beginPath(); ctx.arc(0, 0, 16, Math.PI * 1.1, Math.PI * 1.9); ctx.strokeStyle = '#7a4aa6'; ctx.lineWidth = 3; ctx.stroke();
      tri(14, -10, 8, -14, 16, -4, '#7a4aa6');
      break;
    }
    case 'frost': {
      for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3 + b; line(-Math.cos(a) * 17, -Math.sin(a) * 17, Math.cos(a) * 17, Math.sin(a) * 17, '#3d8be0', 3.5); }
      circle(0, 0, 5, COL.ice);
      break;
    }
    case 'spiker': {
      ctx.save(); ctx.rotate(b * 2);
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; tri(Math.cos(a) * 19, Math.sin(a) * 19, Math.cos(a - .35) * 9, Math.sin(a - .35) * 9, Math.cos(a + .35) * 9, Math.sin(a + .35) * 9, '#4a4f54'); }
      ctx.restore();
      circle(0, 0, 9, '#a66ad6');
      break;
    }
    case 'inflate': {
      const s = 1 + .25 * b;
      ctx.beginPath(); ctx.ellipse(0, -3, 12 * s, 14 * s, 0, 0, Math.PI * 2); ctx.fillStyle = '#e27ab0'; ctx.fill();
      line(0, 11 * s, 0, 20, dark, 1.5);
      txt('+1', 0, -3, 12, '#fff', 'center', 900);
      break;
    }
    case 'pult': {
      ctx.fillStyle = '#6b5236'; ctx.fillRect(-18, 12, 36, 7);
      ctx.beginPath(); ctx.moveTo(-10, 12); ctx.lineTo(0, -2); ctx.lineTo(10, 12); ctx.strokeStyle = '#6b5236'; ctx.lineWidth = 4; ctx.stroke();
      const a = lerp(-0.3, -2.3, fire > 0 ? easeOut(1 - fire) : 0);
      ctx.save(); ctx.translate(0, -2); ctx.rotate(Math.PI + a);
      line(0, 0, 22, 0, '#8a6a44', 4); rr(18, -6, 10, 10, 3, '#5a4630');
      ctx.restore();
      if (m.load && m.load.length && m.wind > 0) miniDie(-20, -6, m.load[0].v, 12);
      break;
    }
    case 'cannon': case 'blunder': {
      const rc = -7 * fire;
      circle(-4, 8, 12, dark);
      ctx.save(); ctx.rotate(-.35);
      if (m.kind === 'blunder') {
        ctx.beginPath(); ctx.moveTo(-6 + rc, -5); ctx.lineTo(18 + rc, -6); ctx.lineTo(26 + rc, -12); ctx.lineTo(26 + rc, 12); ctx.lineTo(18 + rc, 6); ctx.lineTo(-6 + rc, 5); ctx.closePath();
        ctx.fillStyle = '#8a6a44'; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 2; ctx.stroke();
        for (let i = 0; i < (m.load ? m.load.length : 0); i++) circle(-2 + i * 6, -14, 2.5, COL.gold);
      } else {
        rr(-6 + rc, -6, 30, 12, 4, '#59636a', dark, 2); rr(20 + rc, -7, 6, 14, 2, COL.weapon);
      }
      ctx.restore();
      circle(-4, 8, 5, '#9aa4aa');
      if (fire > .55) { const fa = (fire - .55) / .45; circle(26, -11, 10 * fa, `rgba(255,220,120,${fa})`); circle(26, -11, 5 * fa, '#fff'); }
      break;
    }
    case 'rocket': {
      const gone = (m.launch || 0) <= 0 && m.busy > .2 && m.load.length === 0;
      ctx.fillStyle = '#4a555b'; ctx.fillRect(-18, 16, 36, 6);
      if (!gone) {
        const jig = m.launch > 0 ? Math.sin(t * 80) * 1.5 : 0;
        ctx.save(); ctx.translate(jig, 0);
        ctx.beginPath(); ctx.moveTo(-8, 14); ctx.lineTo(-8, -10); ctx.quadraticCurveTo(0, -26, 8, -10); ctx.lineTo(8, 14); ctx.fillStyle = '#e8e2d4'; ctx.fill(); ctx.strokeStyle = COL.ink; ctx.lineWidth = 1.5; ctx.stroke();
        tri(-8, 6, -14, 16, -8, 14, COL.weapon); tri(8, 6, 14, 16, 8, 14, COL.weapon);
        ctx.restore();
      }
      for (let i = 0; i < 10; i++) circle(16 + (i % 2) * 6, 10 - Math.floor(i / 2) * 6, 2.3, i < (m.load ? m.load.length : 0) ? COL.gold : 'rgba(0,0,0,.25)');
      break;
    }
    case 'gatling': {
      circle(-6, 8, 11, dark);
      ctx.save(); ctx.translate(4, -2);
      rr(-8, -9, 26, 18, 4, '#59636a', dark, 2);
      for (let i = 0; i < 3; i++) { const yy = Math.sin((m.spin || 0) + i * 2.1) * 6; line(16, yy, 26, yy, '#2b373c', 3); }
      ctx.restore();
      const n = m.mag ? m.mag.length : 0;
      for (let i = 0; i < 8; i++) circle(-20 + (i % 4) * 5, -16 - Math.floor(i / 4) * 5, 2, i < n ? COL.gold : 'rgba(0,0,0,.25)');
      if (fire > .6) circle(28, -2, 7 * fire, 'rgba(255,220,120,.9)');
      break;
    }
    case 'combo': case 'slots': {
      rr(-22, -14, 44, 26, 5, m.kind === 'slots' ? '#7a2a4a' : '#59636a', dark, 2);
      const n = m.load ? m.load.length : 0;
      for (let i = 0; i < 3; i++) {
        const reel = m.kind === 'slots' && m.reel > 0;
        const v = reel ? ri(1, 6) : (i < n ? m.load[i].v : 0);
        if (v) miniDie(-13 + i * 13, -1, v, 11); else rr(-18 + i * 13, -6.5, 11, 11, 2, 'rgba(0,0,0,.3)');
      }
      txt(m.kind === 'slots' ? '777' : 'x3', 0, 18, 9, m.kind === 'slots' ? '#ffd25e' : COL.ink, 'center', 900);
      break;
    }
    case 'harpoon': {
      circle(-8, 8, 10, dark);
      ctx.save(); ctx.rotate(-.25 - fire * .2);
      line(-10, 0, 18, 0, '#59636a', 4); tri(26, 0, 16, -7, 16, 7, '#c9d6da');
      ctx.restore();
      ctx.beginPath(); for (let i = 0; i < 4; i++) ctx.arc(-14 + i * 4, 16, 2, 0, Math.PI * 2); ctx.strokeStyle = '#9aa4aa'; ctx.lineWidth = 1.5; ctx.stroke();
      break;
    }
    case 'mines': {
      ctx.beginPath(); ctx.arc(0, 8, 16, Math.PI, 0); ctx.fillStyle = '#4a555b'; ctx.fill();
      rr(-18, 8, 36, 8, 3, dark);
      circle(0, -2, 3.5, Math.sin(t * 8) > 0 ? COL.drop : '#7a1d10');
      line(-8, -4, -4, -12, '#59636a', 3); line(8, -4, 4, -12, '#59636a', 3);
      break;
    }
    case 'lens': {
      const on = (m.fuel || 0) > 0;
      if (on) circle(0, 0, 22, `rgba(255,230,120,${.3 + .1 * Math.sin(t * 20)})`);
      ctx.beginPath(); ctx.ellipse(0, 0, 9, 17, 0, 0, Math.PI * 2); ctx.fillStyle = on ? '#fff6c0' : '#bfe6ff'; ctx.fill(); ctx.strokeStyle = '#59636a'; ctx.lineWidth = 3; ctx.stroke();
      rr(-22, 20, 44, 4, 2, 'rgba(0,0,0,.3)');
      if (on) rr(-22, 20, 44 * Math.min(1, m.fuel / 16), 4, 2, COL.gold);
      break;
    }
    case 'rico': {
      ctx.beginPath(); ctx.arc(0, 2, 13, Math.PI * .9, Math.PI * 2.3); ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 4; ctx.stroke();
      tri(12, -8, 4, -12, 10, 0, '#8a6a44');
      miniDie(0, 2, 3, 10);
      break;
    }
    case 'sticky': {
      circle(-2, 4, 13, '#2b2b2b'); circle(-6, 0, 4, 'rgba(255,255,255,.25)');
      ctx.beginPath(); ctx.moveTo(6, -6); ctx.quadraticCurveTo(14, -14, 10, -20); ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 2.5; ctx.stroke();
      circle(10, -21, 3 + Math.sin(t * 30), COL.gold);
      break;
    }
    case 'bulwark': {
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3 - (r === 2 ? 1 : 0); c++) {
        const x = -15 + c * 11 + (r % 2 ? 5 : 0), y = 8 - r * 11 - (b * 4 * (r === 2 ? 1 : 0));
        rr(x - 1, y - 5, 10, 10, 2, r === 2 && b > 0 ? '#ffffff' : '#cfe3ff', '#163f6e', 1.2);
      }
      break;
    }
    case 'thorns': {
      ctx.fillStyle = '#5a7a4a'; ctx.fillRect(-20, 12, 40, 6);
      for (let i = 0; i < 5; i++) tri(-16 + i * 8, 12, -12 + i * 8, -10 - (i % 2) * 6 - b * 4, -8 + i * 8, 12, '#4a4f54');
      break;
    }
    case 'parry': {
      const raised = S && S.shield > 0;
      ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(16, -13); ctx.lineTo(14, 6); ctx.lineTo(0, 20); ctx.lineTo(-14, 6); ctx.lineTo(-16, -13); ctx.closePath();
      ctx.fillStyle = raised ? '#ffffff' : '#7ab8f0'; ctx.fill(); ctx.strokeStyle = '#163f6e'; ctx.lineWidth = 2; ctx.stroke();
      for (let i = 0; i < 3; i++) circle(-8 + i * 8, 0, 3, i < (m.charges || 0) ? '#163f6e' : 'rgba(22,63,110,.2)');
      break;
    }
    case 'patch': {
      rr(-6, -18, 12, 36, 3, COL.heal); rr(-18, -6, 36, 12, 3, COL.heal);
      ringStroke(0, 0, 20, 'rgba(40,120,60,.5)', 2);
      break;
    }
    case 'ram': {
      const ext = fire * 12;
      rr(-20, -10, 18, 20, 3, '#59636a', dark, 2);
      rr(-4, -4, 10 + ext, 8, 2, '#9aa4aa');
      rr(6 + ext, -12, 8, 24, 2, COL.defense);
      if (m.load && m.load.length) miniDie(-11, -18, m.load[0].v, 10);
      break;
    }
    case 'furnace': {
      rr(-22, -18, 44, 38, 8, '#4a3a30', '#2a1d14', 2);
      rr(-14, -6, 28, 20, 4, '#2a1d14');
      const fl = 1 + .6 * fire;
      for (let i = 0; i < 3; i++) circle(-8 + i * 8, 6 - Math.abs(Math.sin(t * 7 + i)) * 4 * fl, 5 * fl, i % 2 ? '#ffd04a' : COL.ember);
      txt('⚙', 0, -12, 13, COL.gold, 'center', 900);
      break;
    }
    case 'mint': {
      for (let i = 0; i < 3; i++) {
        const hop = fire > 0 ? -Math.sin((1 - fire) * Math.PI) * 4 * (i + 1) : 0;
        rr(-15, 9 - i * 8 + hop, 30, 8, 4, '#f0b429', '#9a6a05', 1.5);
      }
      txt('⚙', 0, -18, 13, '#7a5404', 'center', 900);
      break;
    }
    case 'cryo': {
      rr(-10, -4, 20, 22, 4, '#59636a', dark, 2);
      for (let i = 0; i < 3; i++) circle(-8 + i * 8, -10 - Math.sin(t * 4 + i) * 3, 5, 'rgba(200,236,255,.9)');
      break;
    }
    // ---- pools
    case 'grinder': {
      // two toothed millstones turning against each other
      const a = (m.spin || 0) + t * (1 + m.work * 8);
      for (const [cx, dir] of [[-9, 1], [9, -1]]) {
        circle(cx, 0, 11, '#8a8f98'); ringStroke(cx, 0, 11, dark, 2);
        for (let i = 0; i < 6; i++) { const aa = a * dir + i * Math.PI / 3; line(cx + Math.cos(aa) * 5, Math.sin(aa) * 5, cx + Math.cos(aa) * 11, Math.sin(aa) * 11, dark, 2); }
      }
      for (let i = 0; i < 3; i++) circle(-4 + i * 4, 16 + ((t * 30 + i * 5) % 8), 1.6, COL.pip);
      break;
    }
    case 'pipgat': {
      circle(-6, 8, 11, dark);
      ctx.save(); ctx.translate(4, -2);
      rr(-8, -8, 24, 16, 4, '#8a6a2a', dark, 2);
      for (let i = 0; i < 4; i++) { const yy = Math.sin((m.spin || 0) + i * 1.6) * 5; line(16, yy, 26, yy, '#5a3a00', 2.5); }
      ctx.restore();
      txt('◆', -16, -14, 11, COL.pip, 'center', 900);
      if (fire > .5) circle(28, -2, 5 * fire, 'rgba(242,193,78,.9)');
      break;
    }
    case 'sandblast': {
      rr(-20, -8, 26, 16, 4, '#8a7a58', dark, 2);
      ctx.beginPath(); ctx.moveTo(6, -6); ctx.lineTo(20, -11); ctx.lineTo(20, 11); ctx.lineTo(6, 6); ctx.closePath(); ctx.fillStyle = '#6b5a40'; ctx.fill();
      for (let i = 0; i < 5; i++) circle(22 + ((t * 40 + i * 7) % 12), -6 + i * 3, 1.5, '#d8c79a');
      break;
    }
    case 'pipforge': {
      // an anvil fed from a pip funnel
      ctx.beginPath(); ctx.moveTo(-18, 2); ctx.lineTo(18, 2); ctx.lineTo(12, 10); ctx.lineTo(6, 10); ctx.lineTo(8, 18); ctx.lineTo(-8, 18); ctx.lineTo(-6, 10); ctx.lineTo(-12, 10); ctx.closePath(); ctx.fillStyle = '#3a4046'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(-10, -20); ctx.lineTo(10, -20); ctx.lineTo(3, -6); ctx.lineTo(-3, -6); ctx.closePath(); ctx.fillStyle = COL.pip; ctx.fill();
      txt('◆', 0, -14, 9, '#7a5404', 'center', 900);
      break;
    }
    case 'compressor': {
      const sq = 8 * (m.work > 0 ? Math.sin((1 - m.work) * Math.PI) : 0);
      rr(-22 + sq, -14, 8, 28, 2, '#7b858c'); rr(14 - sq, -14, 8, 28, 2, '#7b858c');
      const n = m.stack ? m.stack.length : 0;
      for (let i = 0; i < 3; i++) miniDie(-8 + i * 8, 0, i < n ? m.stack[i].v : 1, 8, i < n ? '#fff' : 'rgba(255,255,255,.3)');
      break;
    }
    case 'meteor': {
      circle(0, 4, 14, '#5a3a2a'); circle(-4, 0, 5, '#7a5a40'); circle(5, 8, 3, '#7a5a40');
      for (let i = 0; i < 3; i++) circle(10 + i * 5, -8 - i * 5, 4 - i, i % 2 ? '#ffd04a' : COL.ember);
      rr(-18, 16, 36, 5, 2, dark);
      break;
    }
    case 'venomvat': {
      rr(-16, -6, 32, 24, 6, '#3a4a30', dark, 2);
      ctx.beginPath(); ctx.ellipse(0, -6, 16, 5, 0, 0, Math.PI * 2); ctx.fillStyle = COL.venom; ctx.fill();
      for (let i = 0; i < 3; i++) circle(-6 + i * 6, -10 - ((t * 20 + i * 6) % 12), 2.5, 'rgba(160,230,100,.8)');
      txt('☠', 0, 8, 12, '#d7f2b8', 'center', 900);
      break;
    }
    case 'catalyst': {
      circle(-6, 8, 10, dark);
      ctx.save(); ctx.rotate(-.3 - fire * .2);
      rr(-4, -6, 26, 12, 4, '#3a4a30', dark, 2); circle(24, 0, 6, COL.venom);
      ctx.restore();
      txt('×2', -14, -14, 11, COL.venom, 'center', 900);
      break;
    }
    case 'rampart': {
      for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) rr(-20 + c * 11 + (r ? 5 : 0), 4 - r * 10, 10, 9, 2, '#cfe3ff', '#163f6e', 1);
      ctx.save(); ctx.rotate(-.4 - fire * .3);
      rr(0, -18, 22, 9, 3, '#59636a', dark, 2);
      ctx.restore();
      break;
    }
  }
}

// ============================================================ layout
const CW = 96, CH = 100;
const PAL_Y = 470, TAB_X = 12, TAB_W = 96, TAB_H = 34, TILE_X = 116, TILE_W = 100, TILE_H = 150;
const FEED_X = 548, FEED_W = 396, INFO_X = 952, INFO_W = 180, RUN_X = 1140, RUN_W = 128;
const ui = {tab: 'weapon', pal: null, scrap: false, die: -1, hover: null, drag: null, info: null};

// art for cards the ashcan doesn't have
function drawCardIcon(c) {
  const t = S.t, dark = '#2b373c';
  switch (c.kind) {
    case 'trisplit':
      tri(-14, 0, 4, -14, 4, 14, '#bfe8dd'); ringStroke(-4, 0, 5, '#1b6b59', 2);
      for (const [yy, col] of [[-14, COL.weapon], [0, COL.pool], [14, COL.defense]]) { line(4, yy * .5, 20, yy, col, 3); circle(22, yy, 3, col); }
      return;
    case 'lobber': {
      ctx.fillStyle = '#5a4630'; ctx.fillRect(-18, 12, 36, 7);
      const a = -0.5 - 1.6 * (c.fire || 0);
      ctx.save(); ctx.translate(-2, 4); ctx.rotate(Math.PI + a); line(0, 0, 22, 0, '#7a6a54', 4); ctx.restore();
      const bx = -2 + Math.cos(Math.PI + a) * 22, by = 4 + Math.sin(Math.PI + a) * 22;
      rr(bx - 7, by - 6, 14, 10, 3, '#4a4f54');
      circle(bx - 2, by - 6, 3, '#5d6165'); circle(bx + 3, by - 7, 2.5, '#4a5866');
      return;
    }
    case 'magnet':
      ctx.beginPath(); ctx.arc(0, -2, 13, Math.PI, 0); ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 8; ctx.stroke();
      rr(-17, -2, 8, 12, 1, '#c9d6da'); rr(9, -2, 8, 12, 1, '#c9d6da');
      return;
    case 'hammer': {
      const lift = c.wind > 0 ? .9 : (c.fire > 0 ? -.3 * c.fire : 0);
      rr(-18, 12, 36, 7, 2, '#3a2c20');
      ctx.save(); ctx.translate(-12, 10); ctx.rotate(-.2 - lift);
      line(0, 0, 26, -14, '#6b5236', 5); rr(18, -26, 14, 22, 3, '#59636a', dark, 2);
      ctx.restore();
      return;
    }
    case 'stoker': {
      const s = 1 + .12 * Math.sin(t * 5) + .2 * (c.work || 0);
      ctx.save(); ctx.scale(1, s);
      ctx.beginPath(); ctx.moveTo(-16, -8); ctx.lineTo(10, -4); ctx.lineTo(10, 6); ctx.lineTo(-16, 10); ctx.closePath(); ctx.fillStyle = '#8a5a3a'; ctx.fill();
      ctx.restore();
      rr(10, -3, 10, 6, 2, '#59636a');
      for (let i = 0; i < 3; i++) circle(22 + i * 4, -4 + i * 3 + Math.sin(t * 9 + i) * 2, 2.5, i % 2 ? '#ffd04a' : COL.ember);
      return;
    }
    case 'rockchute':
      ctx.beginPath(); ctx.moveTo(-18, -14); ctx.lineTo(4, -14); ctx.lineTo(18, 10); ctx.lineTo(8, 14); ctx.lineTo(-6, -4); ctx.lineTo(-18, -4); ctx.closePath(); ctx.fillStyle = '#6b767d'; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 2; ctx.stroke();
      circle(-10, -20 - 6 * (c.fire || 0), 6, '#8a7a68'); circle(0, -22, 5, '#7a6a58');
      return;
    case 'hatchery': {
      const p = Math.sin(t * 3) * 1.5 + 3 * (c.work || 0);
      ctx.beginPath(); ctx.ellipse(0, 2, 16 + p, 13 + p * .6, 0, 0, Math.PI * 2); ctx.fillStyle = '#b0845c'; ctx.fill(); ctx.strokeStyle = '#5a3d24'; ctx.lineWidth = 2; ctx.stroke();
      for (let i = 0; i < 4; i++) circle(-9 + i * 6, -2 + (i % 2) * 6, 3, 'rgba(255,210,160,.6)');
      miniDie(18, 12, 1, 9, '#8a8f98');
      return;
    }
    case 'plating':
      for (let r = 0; r < 2; r++) for (let q = 0; q < 3; q++) { rr(-18 + q * 12 + (r ? 6 : 0) - (r ? 6 : 0), -10 + r * 11, 11, 10, 2, '#8a939b', '#2b373c', 1.2); circle(-13 + q * 12, -5 + r * 11, 1.2, '#2b373c'); }
      return;
    case 'scrapper': drawIcon({...c, kind: 'grinder'}); return;
  }
  drawIcon(c);
}

// ============================================================ the board
function drawBackdrop() {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2a2119'); g.addColorStop(1, '#1b1611');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  rr(6, 52, 588, 398, 16, '#2c241c');
  rr(686, 52, 588, 398, 16, '#2a1d18');
  ctx.fillStyle = '#1a1410'; ctx.fillRect(594, 52, 92, 398);
  for (let l = 0; l < NLANES; l++) {
    const y = LY[l];
    const assign = ui.die >= 0 && S.pickTurn === 0;
    const hov = assign && ui.hover && ui.hover.lane === l && ui.hover.side === 0;
    rr(150, y - 60, 440, 120, 12, hov ? '#5a4a2a' : ['#3a1f1c', '#3a3014', '#1c2a3a'][l], assign ? (hov ? '#ffd25e' : 'rgba(255,210,94,.35)') : null, hov ? 3 : 2);
    rr(690, y - 60, 330, 120, 12, ['#3a1d16', '#33241a', '#2a2420'][l]);
    ctx.setLineDash([6, 8]); line(600, y, 680, y, 'rgba(255,240,210,.14)', 2); ctx.setLineDash([]);
    txt(`LANE ${l + 1}`, 640, y - 46, 10, 'rgba(255,240,210,.35)', 'center', 900);
    if (assign) txt(`tap to send it here (${l + 1})`, 370, y - 47, 11, hov ? COL.gold : 'rgba(255,210,94,.6)', 'center', 800);
  }
}
function drawBelts() {
  const run = S.phase === 'run';
  for (let l = 0; l < NLANES; l++) {
    const by = LY[l] + BELT_DY;
    for (const [x0, x1, dir] of [[150, 592, 1], [688, 1020, -1]]) {
      rr(x0, by - 11, x1 - x0, 22, 7, '#1c1712');
      ctx.save(); ctx.beginPath(); ctx.roundRect(x0, by - 11, x1 - x0, 22, 7); ctx.clip();
      const off = run ? (S.t * 60 * dir) % 16 : 0;
      ctx.strokeStyle = 'rgba(255,240,210,.08)'; ctx.lineWidth = 2;
      for (let x = x0 - 16 + off; x < x1 + 16; x += 16) { ctx.beginPath(); if (dir > 0) { ctx.moveTo(x, by - 11); ctx.lineTo(x + 7, by); ctx.lineTo(x, by + 11); } else { ctx.moveTo(x + 7, by - 11); ctx.lineTo(x, by); ctx.lineTo(x + 7, by + 11); } ctx.stroke(); }
      ctx.restore();
    }
  }
}
// your core: the Works, feeding dice into each lane
function drawWorks() {
  const x = 12, y = 60, w = 132, h = 382, me = S.sides[0];
  rr(x + 3, y + 5, w, h, 16, 'rgba(0,0,0,.4)');
  rr(x, y, w, h, 16, S.hitFlash[0] > 0 ? mix('#5a4632', '#ff5a4a', S.hitFlash[0] * .6) : '#5a4632', '#2a1d14', 3);
  rr(x + 40, y - 8, 26, 30, 4, '#3a2c20', '#2a1d14', 2);
  for (let i = 0; i < 3; i++) circle(x + 53 + Math.sin(S.t * 1.5 + i) * 4, y - 16 - ((S.t * 18 + i * 14) % 42), 6 + i * 2, `rgba(120,110,100,${.35 - i * .08})`);
  txt('THE WORKS', x + w / 2, y + 22, 13, '#ffe7c4', 'center', 900);
  for (let l = 0; l < NLANES; l++) {
    const cy = LY[l];
    rr(x + 12, cy - 34, w - 24, 66, 10, '#2a1d14');
    const fl = .7 + .3 * Math.sin(S.t * 7 + l);
    for (let i = 0; i < 3; i++) circle(x + 40 + i * 26, cy + 22 - Math.abs(Math.sin(S.t * 6 + i + l)) * 4, 6 * fl, i % 2 ? '#ffd04a' : COL.ember);
    rr(x + w - 6, cy + BELT_DY - 12, 14, 24, 4, '#2a1d14');
    // dice waiting to go into this lane
    me.queue[l].slice(0, 6).forEach((v, i) => drawDie(x + 30 + (i % 4) * 24, cy - 16 + Math.floor(i / 4) * 22, {v}, 0, 1, 18));
    if (laneOpen(0, l)) txt('OPEN', x + w / 2, cy + 44, 10, '#ff8a73', 'center', 900);
  }
}
// their core: the Rust Colossus, built into the back of its machine
function drawColossus() {
  const x = 1150, bob = Math.sin(S.t * 2) * 2, foe = S.sides[1];
  const fl = S.hitFlash[1];
  const body = fl > 0 ? mix('#9a6a48', '#ffffff', fl * .6) : (S.foePhase >= 2 ? '#b0573c' : '#9a6a48'), dark = '#4a3424', shade = '#7a5236';
  ctx.save(); ctx.beginPath(); ctx.roundRect(686, 52, 588, 398, 16); ctx.clip();
  rr(1058, 200 + bob, 196, 250, 30, shade, dark, 5);
  for (const [qx, qy, qw, qh] of [[1074, 214, 78, 52], [1162, 214, 78, 52], [1074, 278, 78, 52], [1162, 278, 78, 52]]) {
    rr(qx, qy + bob, qw, qh, 8, S.foePhase >= 1 ? '#6b767d' : body, dark, 3);
    circle(qx + 8, qy + 8 + bob, 2.5, dark); circle(qx + qw - 8, qy + 8 + bob, 2.5, dark);
  }
  rr(1102, 346 + bob, 110, 64, 14, '#2a1d14', dark, 3);
  for (let i = 0; i < 4; i++) line(1116 + i * 26, 352 + bob, 1116 + i * 26, 404 + bob, '#4a3424', 4);
  const f2 = .6 + .4 * Math.sin(S.t * 5);
  circle(1157, 392 + bob, 26 * f2, 'rgba(255,122,47,.55)'); circle(1157, 396 + bob, 14 * f2, 'rgba(255,208,74,.8)');
  const sw = Math.sin(S.t * 1.4) * .04;
  for (const [ax, dir] of [[1046, 1], [1262, -1]]) {
    ctx.save(); ctx.translate(ax, 120 + bob); ctx.rotate(sw * dir);
    rr(-18, 0, 36, 190, 16, body, dark, 4); circle(0, 204, 28, dark);
    ctx.restore();
  }
  rr(1040, 92 + bob, 232, 120, 36, body, dark, 5);
  rr(x - 56, 58 + bob, 112, 62, 20, body, dark, 5);
  circle(x - 18, 88 + bob, 17, '#2a1d14'); circle(x - 20, 88 + bob, 11 + Math.sin(S.t * 4), S.foePhase >= 2 ? '#ff4a3a' : COL.gold); circle(x - 25, 84 + bob, 3.5, '#fff7d0');
  rr(x + 8, 82 + bob, 34, 12, 4, '#2a1d14');
  const dmg = 1 - foe.core / foe.max;
  ctx.strokeStyle = 'rgba(30,10,0,.7)'; ctx.lineWidth = 3;
  if (dmg > .2) { ctx.beginPath(); ctx.moveTo(1190, 104); ctx.lineTo(1204, 130); ctx.lineTo(1190, 160); ctx.lineTo(1208, 186); ctx.stroke(); }
  if (dmg > .5) { ctx.beginPath(); ctx.moveTo(1170, 220); ctx.lineTo(1160, 246); ctx.lineTo(1176, 262); ctx.stroke(); }
  if (dmg > .75) { ctx.beginPath(); ctx.moveTo(1100, 120); ctx.lineTo(1086, 150); ctx.lineTo(1100, 176); ctx.stroke(); }
  ctx.restore();
  // its intake ports, with the dice it drafted
  for (let l = 0; l < NLANES; l++) {
    const cy = LY[l];
    rr(1018, cy + BELT_DY - 14, 22, 28, 5, '#2a1d14');
    foe.queue[l].slice(0, 4).forEach((v, i) => drawDie(1034 + i * 2, cy - 22 - i * 20, {v, theirs: true}, 0, 1, 16));
    // an open lane exposes a weak spot
    if (laneOpen(1, l)) {
      const p = .5 + .5 * Math.sin(S.t * 6);
      circle(1066, cy, 30 + p * 4, `rgba(255,80,60,${.18 + .12 * p})`);
      circle(1066, cy, 16, '#2a1d14'); circle(1066, cy, 10, `rgba(255,${90 + 80 * p},60,1)`);
      ringStroke(1066, cy, 24 + p * 3, 'rgba(255,200,160,.8)', 2);
      txt(`OPEN ×${OPEN_MULT}`, 1066, cy + 42, 10, '#ffb0a0', 'center', 900, 3);
    }
  }
}
// walls across a lane, at the edge of no-man's-land
function drawWalls() {
  for (let s = 0; s < 2; s++) for (let l = 0; l < NLANES; l++) {
    const v = S.sides[s].shield[l];
    if (v <= 0) continue;
    const x = s === 0 ? 598 : 670, y = LY[l], hgt = Math.min(100, 30 + v * 5);
    for (let k = 0; k < Math.ceil(hgt / 12); k++) rr(x, y + 40 - k * 12 - 10, 14, 10, 2, '#cfe3ff', '#163f6e', 1.2);
    txt(String(Math.round(v)), x + 7, y + 52, 11, COL.blk, 'center', 900, 3);
  }
}

function slotRect(side, l, i) { const x = slotX(side, i); return {x: x - CW / 2, y: LY[l] - CH / 2, w: CW, h: CH}; }
function drawSlot(side, l, i) {
  const c = cardAt(side, l, i), q = slotRect(side, l, i);
  const hov = ui.hover && ui.hover.side === side && ui.hover.lane === l && ui.hover.i === i;
  if (!c) {
    ctx.setLineDash([6, 5]); rr(q.x, q.y, q.w, q.h, 10, 'rgba(0,0,0,.18)', side === 0 && hov && ui.pal ? '#ffffff' : 'rgba(255,240,210,.16)', 2); ctx.setLineDash([]);
    if (side === 0 && ui.pal && hov && canBuild()) {
      ctx.globalAlpha = .55; drawCard(side, l, i, {kind: ui.pal, cracks: 0, max: KINDS[ui.pal].max, wreck: 0, work: 0, fire: 0, load: [], mag: [], stack: [], lever: 0, charges: 0, dir: 'D', pop: 1}); ctx.globalAlpha = 1;
      txt(`${KINDS[ui.pal].cost}⚙`, q.x + q.w / 2, q.y - 10, 13, S.sides[0].gears >= KINDS[ui.pal].cost ? COL.gold : COL.drop, 'center', 900, 3);
    }
    return;
  }
  drawCard(side, l, i, c);
  if (side === 0 && hov && (ui.scrap)) { rr(q.x, q.y, q.w, q.h, 10, 'rgba(255,60,40,.25)', '#ff5a4a', 3); txt('SCRAP', q.x + q.w / 2, q.y + q.h / 2, 14, '#fff', 'center', 900, 3); }
}
function drawCard(side, l, i, c) {
  const theirs = side === 1, cx = slotX(side, i), ly = LY[l], x = cx - CW / 2, y = ly - CH / 2, k = KINDS[c.kind];
  if (c.wreck) { drawWreck(cx, ly, c); return; }
  const pop = easeOut(clamp(c.pop ?? 1, 0, 1));
  ctx.save(); ctx.translate(cx, ly); ctx.scale(pop, pop); ctx.translate(-cx, -ly);
  if (c.hitT > 0) ctx.translate((Math.random() - .5) * 6, 0);
  const frame = theirs ? '#7a2e1e' : mix(COL[k.cat] || '#888888', '#2b2620', .35);
  const lift = c.work > 0 ? -2 : 0;
  rr(x + 2, y + 4, CW, CH, 10, 'rgba(0,0,0,.45)');
  rr(x, y + lift, CW, CH, 10, c.hitT > 0 ? '#ffffff' : (theirs ? '#efe0cf' : COL.card), frame, theirs ? 3 : 2.5);
  if (theirs) for (const [bx, by] of [[x + 6, y + 6], [x + CW - 6, y + 6], [x + 6, y + CH - 6], [x + CW - 6, y + CH - 6]]) circle(bx, by + lift, 2.2, '#7a2e1e');
  rr(x + 4, y + 4 + lift, CW - 8, 18, 6, theirs ? '#8a3a28' : COL[k.cat]);
  fitTxt(k.short || k.name, cx, y + 13 + lift, 11, CW - 18, '#fff', 'center', 900);
  rr(x + 6, y + 26 + lift, CW - 12, 42, 6, theirs ? TINT.foe : TINT[k.cat]);
  ctx.save(); ctx.translate(cx, y + 47 + lift); ctx.scale(theirs ? -.82 : .82, .82); drawCardIcon(c); ctx.restore();
  // integrity: bolts; cracked ones go dark
  for (let b = 0; b < c.max; b++) {
    const bx = theirs ? x + 12 + b * 11 : x + CW - 12 - (c.max - 1 - b) * 11, ok = b < c.max - c.cracks;
    rr(bx - 4, y + 71 + lift, 8, 6, 2, ok ? (theirs ? '#c25a3a' : '#5fae6a') : 'rgba(43,38,32,.25)');
  }
  // routers: where a changed-lane die goes
  if (c.kind === 'sorter' && !theirs) {
    const up = routeLane(c, l) < l, ax = x + 14, ay = up ? y + 4 : y + CH - 4;
    rr(ax - 11, ay - 9, 22, 18, 6, '#1b6b59');
    if (up) tri(ax, ay - 6, ax - 7, ay + 5, ax + 7, ay + 5, '#fff'); else tri(ax, ay + 6, ax - 7, ay - 5, ax + 7, ay - 5, '#fff');
  }
  if (c.kind === 'lobber') txt('1-3', x + 12, y + 74 + lift, 9, '#5a4f42', 'center', 900);
  rr(x + 2, ly + BELT_DY - 12 + lift, CW - 4, 24, 6, 'rgba(43,38,32,.85)');
  if (c.busy > 0 && k.role === 'term') rr(x + 6, y + CH - 5, (CW - 12) * clamp(c.busy / 1.8, 0, 1), 3, 1.5, theirs ? 'rgba(255,138,115,.8)' : 'rgba(127,224,198,.8)');
  if (c.cracks) {
    ctx.strokeStyle = 'rgba(40,20,10,.75)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x + 20, y + 22); ctx.lineTo(x + 34, y + 40); ctx.lineTo(x + 26, y + 54); ctx.lineTo(x + 40, y + 68); ctx.stroke();
    if (c.cracks > 1) { ctx.beginPath(); ctx.moveTo(x + CW - 14, y + 26); ctx.lineTo(x + CW - 30, y + 44); ctx.lineTo(x + CW - 20, y + 60); ctx.stroke(); }
  }
  ctx.restore();
  if (c.cracks >= c.max - 1 && c.cracks > 0) for (let n = 0; n < 4; n++) {
    const kk = (S.t * .6 + n / 4) % 1;
    circle(cx + 20 + Math.sin(S.t * 2 + n) * 6, y - 4 - kk * 34, 6 + kk * 8, `rgba(90,85,80,${.45 * (1 - kk)})`);
  }
  if (c.load && c.load.length && c.wind > 0) drawDie(cx, y - 8, {...c.load[0], theirs}, Math.sin(S.t * 30) * .2, 1, 18);
}
function drawWreck(cx, ly, c) {
  const x = cx - CW / 2, y = ly - CH / 2;
  ctx.setLineDash([5, 5]); rr(x, y, CW, CH, 10, 'rgba(0,0,0,.25)', 'rgba(255,200,170,.25)', 2); ctx.setLineDash([]);
  for (const [ox, oy, w, h, a] of [[-26, 14, 30, 10, .3], [4, 20, 26, 12, -.4], [-10, 2, 22, 18, .1], [18, -2, 14, 14, .6], [-30, -10, 16, 10, -.5]]) {
    ctx.save(); ctx.translate(cx + ox, ly + oy); ctx.rotate(a); rr(-w / 2, -h / 2, w, h, 3, '#6b5a4a', '#3a2c20', 1.5); ctx.restore();
  }
  for (let n = 0; n < 3; n++) { const k = (S.t * .5 + n / 3) % 1; circle(cx - 6 + n * 6, ly - 30 - k * 26, 5 + k * 6, `rgba(90,85,80,${.4 * (1 - k)})`); }
  txt('WRECK', cx, y + 12, 12, '#ffd9b0', 'center', 900, 3);
  txt(`${KINDS[c.kind].short || KINDS[c.kind].name} · ${c.wreck} turn${c.wreck === 1 ? '' : 's'}`, cx, y + CH - 10, 10, '#ffd9b0', 'center', 800, 3);
}

function drawDice() {
  for (const d of S.dice) {
    let x = px(d.side, d.p), y = LY[d.lane] + BELT_DY;
    if (d.state === 'move') { const k = easeOut(d.t); y = lerp(LY[d.fromLane], LY[d.toLane], k) + BELT_DY - 26 * Math.sin(k * Math.PI); }
    drawDie(x, y, {...d, theirs: d.side === 1}, d.rot, 1 + .3 * d.pop, 20);
  }
}
function drawProj() {
  for (const p of S.proj) {
    if (p.t < 0) continue;
    const q = projPos(p);
    if (p.kind === 'rock') { circle(q.x, q.y, 10, '#8a7a68'); circle(q.x - 3, q.y - 3, 3.5, '#a89a88'); continue; }
    if (p.kind === 'junk') { drawDie(q.x, q.y, {v: p.junk === 'slag' ? 1 : 4, junk: p.junk}, p.rot, 1, 18); continue; }
    if (p.kind === 'slam') { circle(q.x, q.y, 16, 'rgba(255,138,115,.35)'); }
    drawDie(q.x, q.y, {...p.spec, theirs: p.side === 1}, p.rot, 1, p.kind === 'spill' ? 14 : 18);
  }
}
function drawParticles() {
  for (const p of S.parts) {
    const k = 1 - p.t / p.life;
    ctx.globalAlpha = clamp(k, 0, 1);
    if (p.shape === 3) ringStroke(p.x, p.y, lerp(p.size, p.end, 1 - k), p.col, 3);
    else if (p.shape === 1) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.col; ctx.fillRect(-p.size, -p.size, p.size * 2, p.size * 2); ctx.restore(); }
    else if (p.shape === 2) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); tri(0, -p.size * 1.6, -p.size, p.size, p.size, p.size, p.col); ctx.restore(); }
    else circle(p.x, p.y, p.size * k, p.col);
  }
  ctx.globalAlpha = 1;
}
function drawTexts() {
  for (const t of S.texts) {
    const k = t.t / t.life;
    ctx.globalAlpha = clamp(1.4 - k * 1.4, 0, 1);
    txt(t.txt, t.x, t.y - 30 * easeOut(k), t.size, t.col, 'center', 900, 4);
  }
  ctx.globalAlpha = 1;
}

// ============================================================ HUD, palette, feeder, buttons
const buttons = [];
function button(x, y, w, h, label, on, fn, col = '#4a3a2c', size = 12) {
  buttons.push({x, y, w, h, fn});
  rr(x, y, w, h, 9, on ? '#e0a214' : col, on ? '#ffe7a0' : 'rgba(255,240,210,.25)', 1.5);
  fitTxt(label, x + w / 2, y + h / 2 + 1, size, w - 10, on ? '#2b2010' : '#fff6e6', 'center', 900);
}
function bar(x, y, w, h, frac, col, label) {
  rr(x, y, w, h, h / 2, 'rgba(0,0,0,.5)'); rr(x, y, w * clamp(frac, 0, 1), h, h / 2, col);
  txt(label, x + w / 2, y + h / 2 + .5, 11, '#fff', 'center', 900, 3);
}
function drawHud() {
  rr(0, 0, W, 46, 0, '#15110d'); line(0, 46, W, 46, 'rgba(255,240,210,.1)', 2);
  const me = S.sides[0], foe = S.sides[1];
  txt('THE WORKS', 16, 14, 11, '#cbb9a0', 'left', 800);
  bar(16, 22, 200, 16, me.core / me.max, S.hitFlash[0] > 0 ? '#ffffff' : '#7fe08a', `${Math.ceil(me.core)} / ${me.max}${opts.god ? ' · god' : ''}`);
  txt(`⚙ ${me.gears}`, 234, 30, 16, COL.gold, 'left', 900);
  const ph = S.phase === 'run' ? 'RUNNING' : (draftDone() ? 'READY: RUN' : (S.pickTurn === 0 ? 'DRAFT: your pick' : 'DRAFT: the Colossus picks'));
  txt(`TURN ${S.turn} · ${ph}`, W / 2, 16, 15, '#fff6e6', 'center', 900);
  txt(S.phase === 'run' ? 'both machines are running' : 'pick dice into lanes · build cards · then RUN', W / 2, 34, 11, '#cbb9a0', 'center', 600);
  txt(`THE RUST COLOSSUS · ${COLOSSUS[S.foePhase].name}`, W - 16, 14, 11, '#d9b892', 'right', 800);
  bar(W - 216, 22, 200, 16, foe.core / foe.max, S.hitFlash[1] > 0 ? '#ffffff' : '#d94c35', `${Math.ceil(foe.core)} / ${foe.max}`);
  // where its next phase starts
  for (const p of COLOSSUS.slice(1)) line(W - 216 + 200 * p.at, 20, W - 216 + 200 * p.at, 40, COL.gold, 2);
  button(W - 330, 12, 52, 24, `×${opts.speed}`, opts.speed !== 1, () => { opts.speed = opts.speed === 1 ? 2 : (opts.speed === 2 ? .5 : 1); });
  button(W - 270, 12, 46, 24, 'New', false, () => { newGame(); ui.die = -1; ui.pal = null; });
}
function drawPalette() {
  rr(0, PAL_Y - 12, W, H - PAL_Y + 12, 0, '#16120e');
  TABS.forEach(([id, label], i) => {
    const y = PAL_Y + i * (TAB_H + 4), on = ui.tab === id;
    buttons.push({x: TAB_X, y, w: TAB_W, h: TAB_H, fn: () => { ui.tab = id; }});
    const col = COL[id === 'defense' ? 'defense' : id];
    rr(TAB_X, y, TAB_W, TAB_H, 8, on ? col : '#2a221a', on ? '#fff' : 'rgba(255,240,210,.15)', on ? 2 : 1);
    fitTxt(label, TAB_X + TAB_W / 2, y + TAB_H / 2 + 1, 12, TAB_W - 10, on ? '#fff' : '#d9c8b0', 'center', 900);
  });
  paletteTiles().forEach(drawTile);
}
const paletteTiles = () => PALETTE[ui.tab].map((k, i) => ({k, x: TILE_X + i * (TILE_W + 6), y: PAL_Y, w: TILE_W, h: TILE_H}));
function drawTile(t) {
  const k = KINDS[t.k], on = ui.pal === t.k, afford = S.sides[0].gears >= k.cost, lift = on ? -6 : 0;
  rr(t.x + 2, t.y + 4, t.w, t.h, 10, 'rgba(0,0,0,.45)');
  rr(t.x, t.y + lift, t.w, t.h, 10, COL.card, on ? COL.gold : mix(COL[k.cat], '#2b2620', .35), on ? 4 : 2);
  rr(t.x + 4, t.y + 4 + lift, t.w - 8, 18, 6, COL[k.cat]);
  fitTxt(k.short || k.name, t.x + t.w / 2, t.y + 13 + lift, 11, t.w - 14, '#fff', 'center', 900);
  rr(t.x + 6, t.y + 26 + lift, t.w - 12, 44, 6, TINT[k.cat]);
  ctx.save(); ctx.translate(t.x + t.w / 2, t.y + 48 + lift); ctx.scale(.85, .85);
  drawCardIcon({kind: t.k, dir: 'D', mode: 0, work: 0, fire: 0, load: [], mag: [], stack: [], lever: 0, charges: 0, alt: 0, spin: S.t});
  ctx.restore();
  wrapText(k.text, t.x + 7, t.y + 80 + lift, t.w - 14, 8.5, '#4a3f33', 1.2, 600, 5);
  circle(t.x + t.w - 13, t.y + t.h - 13 + lift, 11, afford ? '#e0a214' : '#7a5a40');
  txt(String(k.cost), t.x + t.w - 13, t.y + t.h - 12 + lift, 11, '#2b2010', 'center', 900);
}
function feederSpots() {
  const n = S.feeder.length, perRow = n > 8 ? Math.ceil(n / 2) : n, size = 30, gap = n > 8 ? 52 : 44;
  return S.feeder.map((f, i) => {
    const row = Math.floor(i / perRow), col = i % perRow, rowN = Math.min(perRow, n - row * perRow);
    const x0 = FEED_X + FEED_W / 2 - (rowN - 1) * gap / 2;
    return {i, x: x0 + col * gap, y: PAL_Y + (n > 8 ? 52 + row * 46 : 72), r: size / 2 + 6};
  });
}
function drawFeeder() {
  const x = FEED_X, y = PAL_Y - 4, w = FEED_W, h = 156;
  rr(x, y, w, h, 16, '#3a2c22', '#a07c5a', 2);
  txt('THE FEEDER', x + 14, y + 16, 13, '#ffe7c4', 'left', 900);
  const st = S.phase === 'run' ? 'running…' : draftDone() ? 'all picked: RUN' : S.pickTurn === 0 ? (ui.die >= 0 ? 'now tap a lane (or 1 2 3)' : 'your pick: tap a die') : 'the Colossus picks…';
  txt(st, x + w - 14, y + 16, 11, S.pickTurn === 0 && !draftDone() ? '#7fe08a' : '#d9b892', 'right', 800);
  rr(x + 12, y + 28, w - 24, 100, 12, '#1f1812');
  const want = foeWants();
  for (const sp of feederSpots()) {
    const f = S.feeder[sp.i], sel = ui.die === sp.i;
    if (f.taken !== null) {
      ctx.globalAlpha = .35; drawDie(sp.x, sp.y, {v: f.v, theirs: f.taken === 1}, 0, 1, 28); ctx.globalAlpha = 1;
      txt(f.taken === 0 ? `→${f.lane + 1}` : 'them', sp.x, sp.y + 24, 10, f.taken === 0 ? '#7fe08a' : '#ff8a73', 'center', 900);
      continue;
    }
    const lift = sel ? -8 - Math.abs(Math.sin(S.t * 4)) * 3 : 0;
    drawDie(sp.x, sp.y + lift, {v: f.v}, 0, 1, 28, sel ? 'rgba(127,224,138,.5)' : null);
    if (sp.i === want && S.phase === 'draft') { circle(sp.x + 14, sp.y - 16, 7, '#8a3a28'); circle(sp.x + 14, sp.y - 16, 3, COL.gold); }
  }
  txt('●', x + 16, y + 140, 10, '#8a3a28', 'left', 900); circle(x + 19, y + 140, 2.5, COL.gold);
  txt('the Colossus wants it next', x + 28, y + 140, 10, '#d9b892', 'left', 700);
  const auto = S.pickTurn === 0 && !draftDone();
  button(x + w - 92, y + 130, 80, 20, 'Auto-pick', false, () => { if (S.pickTurn === 0) autoPick(); ui.die = -1; }, auto ? '#4a3a2c' : '#2a221a', 10);
}
function drawInfo() {
  const x = INFO_X, y = PAL_Y - 4, w = INFO_W, h = 156;
  rr(x, y, w, h, 14, '#2a221a', 'rgba(255,240,210,.15)', 1.5);
  let title = '', body = '';
  const hc = ui.hover && ui.hover.i !== undefined ? cardAt(ui.hover.side, ui.hover.lane, ui.hover.i) : null;
  const tk = ui.hoverTile || ui.pal;
  if (tk) { title = `${KINDS[tk].name} · ${KINDS[tk].cost}⚙`; body = KINDS[tk].text; }
  else if (hc) { title = `${KINDS[hc.kind].name}${hc.wreck ? ' (wrecked)' : ` · ${hc.max - hc.cracks}/${hc.max} bolts`}`; body = KINDS[hc.kind].text; }
  else if (S.phase === 'draft') { title = 'Your turn to plan'; body = 'Draft dice into lanes. Front cards fire across: straight shots crack the first enemy card, an open lane exposes the core. Build cards in empty slots (drag to move, right-click or Scrap to remove).'; }
  else { title = 'Running'; body = 'Watch both machines work. Press FAST to speed up.'; }
  fitTxt(title, x + 10, y + 16, 12, w - 20, '#ffe7c4', 'left', 900);
  wrapText(body, x + 10, y + 34, w - 20, 10, '#d9c8b0', 1.3, 600, 7);
  button(x + 10, y + h - 30, (w - 26) / 2, 22, ui.scrap ? '✕ Scrapping' : '✕ Scrap', ui.scrap, () => { ui.scrap = !ui.scrap; ui.pal = null; }, '#4a3a2c', 10);
  button(x + 16 + (w - 26) / 2, y + h - 30, (w - 26) / 2, 22, 'Drop', false, () => { ui.pal = null; ui.scrap = false; ui.die = -1; }, '#4a3a2c', 10);
}
function drawRun() {
  const x = RUN_X, y = PAL_Y - 4, w = RUN_W, h = 156;
  let label = 'RUN ▶', sub = 'both machines run', col = '#2fae92', fn = () => startRun(), live = true;
  if (S.over) { label = 'AGAIN'; sub = 'new fight'; col = '#e0a214'; fn = () => { newGame(); ui.die = -1; }; }
  else if (S.phase === 'run') { label = opts.speed > 1 ? 'FAST ⏩' : 'FAST'; sub = 'speed up'; col = '#4a6a7a'; fn = () => { opts.speed = opts.speed > 1 ? 1 : 3; }; }
  else if (!draftDone()) { label = 'RUN'; sub = 'finish the draft'; col = '#3a4a44'; live = false; fn = () => {}; }
  buttons.push({x, y, w, h, fn});
  rr(x + 2, y + 5, w, h, 16, 'rgba(0,0,0,.45)');
  rr(x, y, w, h, 16, col, live ? '#fff' : 'rgba(255,255,255,.3)', 2);
  txt(label, x + w / 2, y + h / 2 - 10, 24, live ? '#fff' : 'rgba(255,255,255,.5)', 'center', 900, 3);
  txt(sub, x + w / 2, y + h / 2 + 20, 11, 'rgba(255,255,255,.85)', 'center', 800);
}
function drawBanner() {
  const b = S.banner;
  if (!b) return;
  const a = clamp(Math.min(b.t / .25, (b.life - b.t) / .4), 0, 1);
  ctx.globalAlpha = a;
  const w = b.small ? 520 : 640, h = b.small ? 56 : 80, x = W / 2 - w / 2, y = b.small ? 392 : 150;
  rr(x, y, w, h, 14, 'rgba(20,14,8,.92)', b.small ? 'rgba(255,240,210,.3)' : COL.gold, 2);
  fitTxt(b.title, x + w / 2, y + (b.small ? 20 : 28), b.small ? 16 : 24, w - 30, b.small ? '#fff6e6' : COL.gold, 'center', 900);
  fitTxt(b.desc, x + w / 2, y + (b.small ? 40 : 56), 12, w - 30, '#d9c8b0', 'center', 600);
  ctx.globalAlpha = 1;
}
function drawGameOver() {
  if (!S.over) return;
  ctx.fillStyle = 'rgba(12,9,6,.6)'; ctx.fillRect(0, 52, W, 398);
  const won = S.over === 'won', st = S.stats;
  txt(won ? 'THE COLOSSUS FALLS!' : 'THE WORKS ARE WRECKED', W / 2, 200, 40, won ? COL.gold : COL.drop, 'center', 900, 5);
  txt(`${S.turn} turns · ${st.cracksDealt} cracks dealt · ${st.wrecks} wrecks · ${Math.round(st.coreDmg)} to its core · ${st.junkThrown} junk thrown`, W / 2, 246, 15, '#fff6e6', 'center', 700, 3);
  txt('Press AGAIN for a new fight', W / 2, 280, 13, '#d9c8b0', 'center', 700, 3);
}

// ============================================================ input
function toLocal(e) {
  const r = cv.getBoundingClientRect();
  if (stageRotated) return {x: (e.clientY - r.top) * W / r.height, y: (r.right - e.clientX) * H / r.width};
  return {x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height};
}
const inBox = (p, b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
// what's under the pointer on the board: a slot, or just a lane
function boardAt(p) {
  for (let s = 0; s < 2; s++) for (let l = 0; l < NLANES; l++) for (let i = 0; i < SIDE[s].slotP.length; i++) {
    const q = slotRect(s, l, i);
    if (p.x >= q.x - 5 && p.x <= q.x + q.w + 5 && p.y >= q.y && p.y <= q.y + q.h) return {side: s, lane: l, i};
  }
  for (let l = 0; l < NLANES; l++) if (Math.abs(p.y - LY[l]) <= 62) {
    if (p.x >= 10 && p.x <= 594) return {side: 0, lane: l};
    if (p.x >= 686 && p.x <= 1270) return {side: 1, lane: l};
  }
  return null;
}
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('pointermove', e => {
  const p = toLocal(e);
  ui.hover = boardAt(p);
  const t = paletteTiles().find(tt => inBox(p, tt));
  ui.hoverTile = t && e.pointerType !== 'touch' ? t.k : null;
});
cv.addEventListener('pointerdown', e => {
  const p = toLocal(e);
  const b = buttons.find(bb => inBox(p, bb));
  if (b && e.button === 0) { b.fn(); return; }
  const t = paletteTiles().find(tt => inBox(p, tt));
  if (t) { ui.pal = ui.pal === t.k ? null : t.k; ui.scrap = false; ui.die = -1; return; }
  // feeder dice
  if (S.phase === 'draft' && S.pickTurn === 0) for (const sp of feederSpots()) if (Math.hypot(p.x - sp.x, p.y - sp.y) <= sp.r && S.feeder[sp.i].taken === null) { ui.die = ui.die === sp.i ? -1 : sp.i; ui.pal = null; ui.scrap = false; return; }
  if (S.over) return;
  const at = boardAt(p);
  ui.hover = at;
  if (!at) { if (e.button === 2) { ui.pal = null; ui.die = -1; ui.scrap = false; } return; }
  // a die is picked: tapping your half of a lane sends it there
  if (ui.die >= 0 && at.side === 0) { if (pickDie(ui.die, at.lane)) ui.die = -1; return; }
  if (at.side !== 0 || at.i === undefined) return;
  const c = cardAt(0, at.lane, at.i);
  if (e.button === 2 || ui.scrap) { if (c) scrapCard(at.lane, at.i); else ui.pal = null; return; }
  if (ui.pal) { placeCard(at.lane, at.i, ui.pal); return; }
  if (c && canBuild()) { ui.drag = {...at, x: p.x, y: p.y}; try { cv.setPointerCapture(e.pointerId); } catch (_) { /* gone */ } }
});
cv.addEventListener('pointerup', e => {
  const p = toLocal(e), d = ui.drag;
  ui.drag = null;
  if (e.pointerType === 'touch') ui.hoverTile = null;
  if (!d) return;
  const at = boardAt(p);
  if (at && at.side === 0 && at.i !== undefined && (at.lane !== d.lane || at.i !== d.i)) { moveCard(d.lane, d.i, at.lane, at.i); return; }
  // tapped: the sorter's arrow corner flips where it sends dice
  const c = cardAt(0, d.lane, d.i);
  if (c && c.kind === 'sorter') {
    const q = slotRect(0, d.lane, d.i), up = routeLane(c, d.lane) < d.lane, ay = up ? q.y + 4 : q.y + q.h - 4;
    if (Math.abs(p.x - (q.x + 14)) < 18 && Math.abs(p.y - ay) < 18) flipDir(d.lane, d.i);
  }
});
window.addEventListener('keydown', e => {
  if (e.key === ' ') { e.preventDefault(); if (S.over) newGame(); else if (S.phase === 'draft') startRun(); else opts.speed = opts.speed > 1 ? 1 : 3; }
  else if (/^[1-3]$/.test(e.key) && ui.die >= 0) { if (pickDie(ui.die, +e.key - 1)) ui.die = -1; }
  else if (e.key === 'a') { autoPick(); ui.die = -1; }
  else if (e.key === 'Escape') { ui.pal = null; ui.scrap = false; ui.die = -1; }
  else if (e.key === 'p') S.paused = !S.paused;
  else if (e.key === 'g') opts.god = !opts.god;
});

// ============================================================ frame
function draw() {
  buttons.length = 0;
  ctx.save();
  if (S.shake > 0) ctx.translate((Math.random() - .5) * S.shake * 10, (Math.random() - .5) * S.shake * 10);
  drawBackdrop();
  drawBelts();
  drawWorks();
  drawColossus();
  for (let s = 0; s < 2; s++) for (let l = 0; l < NLANES; l++) for (let i = 0; i < SIDE[s].slotP.length; i++) drawSlot(s, l, i);
  drawWalls();
  drawDice();
  drawProj();
  drawParticles();
  drawTexts();
  ctx.restore();
  drawHud();
  drawPalette();
  drawFeeder();
  drawInfo();
  drawRun();
  drawBanner();
  drawGameOver();
  if (S.paused) { ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(0, 0, W, H); txt('PAUSED · P', W / 2, H / 2, 30, '#fff', 'center', 900); }
}
let last = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// test hook
window.__duel = {S: () => S, opts, startRun, autoPick, pickDie, draftDone, placeCard, step: (n = 1, dt = 1 / 30) => { for (let i = 0; i < n; i++) update(dt); draw(); }, playFight};
