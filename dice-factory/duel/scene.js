// The Diceon Sphere · Duel: a still (lightly animated) mockup of two factories
// facing off across three lanes. No game rules: positions are hand-placed.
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

// ============================================================ machine art (from the game)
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

// ============================================================ the duel scene
const LY = [122, 254, 386];                  // lane centres
const MY_X = [214, 324, 434, 544];           // your slots, back to front
const THEIR_X = [736, 846, 956];             // their slots, front to back
const CW = 96, CH = 100, BELT = 28;
const card = (kind, name, cat, o = {}) => ({kind, name, cat, stars: 1, cracks: 0, work: 0, fire: 0, load: [], mag: [], stack: [], lever: 0, charges: 0, spin: 0, alt: 0, mode: 0, busy: 0, ...o});

const MINE = [
  [card('forge', 'Forge', 'mod', {stars: 2}), card('sorter', 'Hi / Lo', 'route', {lever: 0}), card('pult', 'Pult', 'weapon', {stars: 3}), card('cannon', 'Cannon', 'weapon', {stars: 2, cracks: 1})],
  [card('doubler', 'Doubler', 'mod'), card('trisplit', 'Tri-Split', 'route'), card('lobber', 'Junk Lobber', 'junk', {stars: 2}), card('cannon', 'Cannon', 'weapon')],
  [card('grinder', 'Grinder', 'mod', {gum: true}), null, card('patch', 'Patch Bay', 'defense'), card('bulwark', 'Bulwark', 'defense', {stars: 2, cracks: 2})],
];
const THEIRS = [
  [card('hammer', 'Hammer', 'foe', {cracks: 2, held: 6, tag: 'SLAM 14'}), card('stoker', 'Stoker', 'foe'), null],
  [card('wreck', 'Hatchery', 'foe', {wreck: 1}), null, null],
  [card('rockchute', 'Rock Chute', 'foe', {cracks: 1}), card('lobber', 'Junk Lobber', 'foe', {held: 'lead'}), null],
];

function drawBackdrop() {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2a2119'); g.addColorStop(1, '#1b1611');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // the two halves of the table
  rr(6, 52, 588, 398, 16, '#2c241c');
  rr(686, 52, 588, 398, 16, '#2a1d18');
  // no-man's-land
  ctx.save(); ctx.beginPath(); ctx.rect(594, 52, 92, 398); ctx.clip();
  ctx.fillStyle = '#1a1410'; ctx.fillRect(594, 52, 92, 398);
  for (let i = 0; i < 14; i++) line(594 + (i * 37) % 92, 60 + i * 29, 600 + (i * 53) % 86, 70 + i * 29, 'rgba(255,240,210,.05)', 2);
  ctx.restore();
  for (let l = 0; l < 3; l++) {
    const y = LY[l];
    rr(150, y - 60, 440, 120, 12, ['#3a1f1c', '#3a3014', '#1c2a3a'][l]);
    rr(690, y - 60, 330, 120, 12, ['#3a1d16', '#33241a', '#2a2420'][l]);
    // lane marker in no-man's-land
    ctx.setLineDash([6, 8]); line(600, y, 680, y, 'rgba(255,240,210,.18)', 2); ctx.setLineDash([]);
    txt(String(l + 1), 640, y - 44, 11, 'rgba(255,240,210,.35)', 'center', 900);
  }
}

function drawBelts() {
  for (let l = 0; l < 3; l++) {
    const by = LY[l] + BELT;
    for (const [x0, x1, dir] of [[150, 592, 1], [688, 1020, -1]]) {
      rr(x0, by - 11, x1 - x0, 22, 7, '#1c1712');
      ctx.save(); ctx.beginPath(); ctx.roundRect(x0, by - 11, x1 - x0, 22, 7); ctx.clip();
      const off = (S.t * 30 * dir) % 16;
      ctx.strokeStyle = 'rgba(255,240,210,.08)'; ctx.lineWidth = 2;
      for (let x = x0 - 16 + off; x < x1 + 16; x += 16) { ctx.beginPath(); if (dir > 0) { ctx.moveTo(x, by - 11); ctx.lineTo(x + 7, by); ctx.lineTo(x, by + 11); } else { ctx.moveTo(x + 7, by - 11); ctx.lineTo(x, by); ctx.lineTo(x + 7, by + 11); } ctx.stroke(); }
      ctx.restore();
    }
  }
}

// your core: the Works, a furnace that feeds a die into each lane
function drawWorks() {
  const x = 12, y = 60, w = 132, h = 382;
  rr(x + 3, y + 5, w, h, 16, 'rgba(0,0,0,.4)');
  rr(x, y, w, h, 16, '#5a4632', '#2a1d14', 3);
  rr(x + 40, y - 8, 26, 30, 4, '#3a2c20', '#2a1d14', 2);
  for (let i = 0; i < 3; i++) circle(x + 53 + Math.sin(S.t * 1.5 + i) * 4, y - 16 - ((S.t * 18 + i * 14) % 42), 6 + i * 2, `rgba(120,110,100,${.35 - i * .08})`);
  txt('THE WORKS', x + w / 2, y + 26, 13, '#ffe7c4', 'center', 900);
  for (let l = 0; l < 3; l++) {
    const cy = LY[l];
    rr(x + 18, cy - 24, w - 36, 48, 10, '#2a1d14');
    const fl = .7 + .3 * Math.sin(S.t * 7 + l);
    for (let i = 0; i < 3; i++) circle(x + 42 + i * 24, cy + 6 - Math.abs(Math.sin(S.t * 6 + i + l)) * 6, 8 * fl, i % 2 ? '#ffd04a' : COL.ember);
    // the mouth into the lane
    rr(x + w - 6, cy + BELT - 12, 14, 24, 4, '#2a1d14');
  }
}

// their core: the Rust Colossus, built into the back of its machine
function drawColossus() {
  const x = 1150, bob = Math.sin(S.t * 2) * 2;
  const body = '#9a6a48', dark = '#4a3424', shade = '#7a5236';
  ctx.save(); ctx.beginPath(); ctx.roundRect(686, 52, 588, 398, 16); ctx.clip();
  // the lower body, plated and riveted
  rr(1058, 200 + bob, 196, 250, 30, shade, dark, 5);
  for (const [px, py, pw, ph] of [[1074, 214, 78, 52], [1162, 214, 78, 52], [1074, 278, 78, 52], [1162, 278, 78, 52]]) {
    rr(px, py + bob, pw, ph, 8, body, dark, 3);
    circle(px + 8, py + 8 + bob, 2.5, dark); circle(px + pw - 8, py + 8 + bob, 2.5, dark);
  }
  // the furnace in its belly
  rr(1102, 346 + bob, 110, 64, 14, '#2a1d14', dark, 3);
  for (let i = 0; i < 4; i++) line(1116 + i * 26, 352 + bob, 1116 + i * 26, 404 + bob, '#4a3424', 4);
  const fl = .6 + .4 * Math.sin(S.t * 5);
  circle(1157, 392 + bob, 26 * fl, 'rgba(255,122,47,.55)'); circle(1157, 396 + bob, 14 * fl, 'rgba(255,208,74,.8)');
  // arms hanging over the lanes
  const sw = Math.sin(S.t * 1.4) * .04;
  for (const [ax, dir] of [[1046, 1], [1262, -1]]) {
    ctx.save(); ctx.translate(ax, 120 + bob); ctx.rotate(sw * dir);
    rr(-18, 0, 36, 190, 16, body, dark, 4);
    circle(0, 204, 28, dark); circle(-8 * dir, 196, 7, 'rgba(255,255,255,.12)');
    ctx.restore();
  }
  // shoulders and head
  rr(1040, 92 + bob, 232, 120, 36, body, dark, 5);
  for (let i = 0; i < 5; i++) circle(1074 + i * 42, 196 + bob, 3, 'rgba(0,0,0,.3)');
  rr(x - 56, 58 + bob, 112, 62, 20, body, dark, 5);
  circle(x - 18, 88 + bob, 17, '#2a1d14'); circle(x - 20, 88 + bob, 11 + Math.sin(S.t * 4), COL.gold); circle(x - 25, 84 + bob, 3.5, '#fff7d0');
  rr(x + 8, 82 + bob, 34, 12, 4, '#2a1d14');
  for (let i = 0; i < 4; i++) line(x - 34 + i * 12, 128 + bob, x - 34 + i * 12, 144 + bob, '#5a4030', 3);
  // cracks from damage taken
  ctx.strokeStyle = 'rgba(30,10,0,.7)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(1190, 104); ctx.lineTo(1204, 130); ctx.lineTo(1190, 160); ctx.lineTo(1208, 186); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(1170, 220); ctx.lineTo(1160, 246); ctx.lineTo(1176, 262); ctx.stroke();
  ctx.restore();
  // ports: each lane plugs into the core
  for (let l = 0; l < 3; l++) {
    const cy = LY[l];
    rr(1018, cy + BELT - 14, 22, 28, 5, '#2a1d14');
  }
  // lane 2 is open: its weak spot glows
  const p = .5 + .5 * Math.sin(S.t * 6);
  circle(1066, LY[1], 30 + p * 4, `rgba(255,80,60,${.18 + .12 * p})`);
  circle(1066, LY[1], 16, '#2a1d14'); circle(1066, LY[1], 10, `rgba(255,${90 + 80 * p},60,1)`);
  ringStroke(1066, LY[1], 24 + p * 3, 'rgba(255,200,160,.8)', 2);
}

// a card in a slot; theirs have a rust frame and face their own way
function drawCard(cx, ly, c, theirs) {
  const x = cx - CW / 2, y = ly - CH / 2;
  if (c.wreck) { drawWreck(cx, ly, c); return; }
  const frame = theirs ? '#7a2e1e' : mix(COL[c.cat] || '#888888', '#2b2620', .35);
  const lift = c.work > 0 ? -2 : 0;
  rr(x + 2, y + 4, CW, CH, 10, 'rgba(0,0,0,.45)');
  rr(x, y + lift, CW, CH, 10, theirs ? '#efe0cf' : COL.card, frame, theirs ? 3 : 2.5);
  if (theirs) for (const [bx, by] of [[x + 6, y + 6], [x + CW - 6, y + 6], [x + 6, y + CH - 6], [x + CW - 6, y + CH - 6]]) circle(bx, by + lift, 2.2, '#7a2e1e');
  rr(x + 4, y + 4 + lift, CW - 8, 18, 6, theirs ? '#8a3a28' : COL[c.cat]);
  fitTxt(c.name, cx, y + 13 + lift, 11, CW - 18, '#fff', 'center', 900);
  rr(x + 6, y + 26 + lift, CW - 12, 42, 6, theirs ? TINT.foe : TINT[c.cat]);
  ctx.save(); ctx.translate(cx, y + 47 + lift); ctx.scale(theirs ? -.82 : .82, .82); drawCardIcon(c); ctx.restore();
  // integrity: three bolts; cracked ones go dark
  for (let i = 0; i < 3; i++) {
    const bx = theirs ? x + 12 + i * 11 : x + CW - 34 + i * 11, ok = i < 3 - c.cracks;
    rr(bx - 4, y + 70 + lift, 8, 6, 2, ok ? (theirs ? '#c25a3a' : '#5fae6a') : 'rgba(43,38,32,.25)');
  }
  if (!theirs) txt('★'.repeat(c.stars), x + 8, y + 73 + lift, 9, '#c58c00', 'left', 900);
  // the belt crossing the card's foot
  rr(x + 2, ly + BELT - 12 + lift, CW - 4, 24, 6, 'rgba(43,38,32,.85)');
  // damage: cracks across the face, smoke when badly hurt
  if (c.cracks) {
    ctx.strokeStyle = 'rgba(40,20,10,.75)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x + 20, y + 22); ctx.lineTo(x + 34, y + 40); ctx.lineTo(x + 26, y + 54); ctx.lineTo(x + 40, y + 68); ctx.stroke();
    if (c.cracks > 1) { ctx.beginPath(); ctx.moveTo(x + CW - 14, y + 26); ctx.lineTo(x + CW - 30, y + 44); ctx.lineTo(x + CW - 20, y + 60); ctx.stroke(); }
  }
  if (c.cracks > 1) for (let i = 0; i < 4; i++) {
    const k = (S.t * .6 + i / 4) % 1;
    circle(cx + 20 + Math.sin(S.t * 2 + i) * 6, y - 4 - k * 34, 6 + k * 8, `rgba(90,85,80,${.45 * (1 - k)})`);
  }
  if (c.gum) { ctx.beginPath(); ctx.ellipse(x + 22, y + 60, 16, 10, -.3, 0, Math.PI * 2); ctx.fillStyle = 'rgba(243,154,192,.95)'; ctx.fill(); circle(x + 16, y + 56, 3, 'rgba(255,255,255,.6)'); }
  // a die it holds
  if (c.held) drawDie(cx, ly + BELT, c.held === 'lead' ? {v: 6, junk: 'lead'} : {v: c.held, hot: true, theirs: true}, 0, 1, 20);
}

function drawWreck(cx, ly, c) {
  const x = cx - CW / 2, y = ly - CH / 2;
  ctx.setLineDash([5, 5]); rr(x, y, CW, CH, 10, 'rgba(0,0,0,.25)', 'rgba(255,200,170,.25)', 2); ctx.setLineDash([]);
  const bits = [[-26, 14, 30, 10, .3], [4, 20, 26, 12, -.4], [-10, 2, 22, 18, .1], [18, -2, 14, 14, .6], [-30, -10, 16, 10, -.5]];
  for (const [ox, oy, w, h, a] of bits) { ctx.save(); ctx.translate(cx + ox, ly + oy); ctx.rotate(a); rr(-w / 2, -h / 2, w, h, 3, '#6b5a4a', '#3a2c20', 1.5); ctx.restore(); }
  circle(cx + 6, ly - 12, 7, '#4a3a2c'); ringStroke(cx + 6, ly - 12, 7, '#2a1d14', 2);
  for (let i = 0; i < 3; i++) { const k = (S.t * .5 + i / 3) % 1; circle(cx - 6 + i * 6, ly - 30 - k * 26, 5 + k * 6, `rgba(90,85,80,${.4 * (1 - k)})`); }
  txt('WRECK', cx, y + 12, 12, '#ffd9b0', 'center', 900, 3);
  txt(`${c.name} · ${c.wreck} turn`, cx, y + CH - 10, 10, '#ffd9b0', 'center', 800, 3);
}

// art for cards the game doesn't have yet
function drawCardIcon(c) {
  const t = S.t, dark = '#2b373c';
  switch (c.kind) {
    case 'trisplit':
      tri(-14, 0, 4, -14, 4, 14, '#bfe8dd'); ringStroke(-4, 0, 5, '#1b6b59', 2);
      for (const [yy, col] of [[-14, COL.weapon], [0, COL.pool], [14, COL.defense]]) { line(4, yy * .5, 20, yy, col, 3); circle(22, yy, 3, col); }
      return;
    case 'lobber': {
      // a catapult with a bucket of junk
      ctx.fillStyle = '#5a4630'; ctx.fillRect(-18, 12, 36, 7);
      const a = -0.5 - .9 * Math.max(0, Math.sin(t * 2.2));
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
    case 'spiker':
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; tri(Math.cos(a) * 19, Math.sin(a) * 19, Math.cos(a - .35) * 9, Math.sin(a - .35) * 9, Math.cos(a + .35) * 9, Math.sin(a + .35) * 9, '#4a4f54'); }
      circle(0, 0, 9, '#a66ad6');
      return;
    case 'hammer': {
      const lift = Math.max(0, Math.sin(t * 1.6)) * .9;
      rr(-18, 12, 36, 7, 2, '#3a2c20');
      ctx.save(); ctx.translate(-12, 10); ctx.rotate(-.2 - lift);
      line(0, 0, 26, -14, '#6b5236', 5); rr(18, -26, 14, 22, 3, '#59636a', dark, 2);
      ctx.restore();
      return;
    }
    case 'stoker': {
      const s = 1 + .12 * Math.sin(t * 5);
      ctx.save(); ctx.scale(1, s);
      ctx.beginPath(); ctx.moveTo(-16, -8); ctx.lineTo(10, -4); ctx.lineTo(10, 6); ctx.lineTo(-16, 10); ctx.closePath(); ctx.fillStyle = '#8a5a3a'; ctx.fill();
      ctx.restore();
      rr(10, -3, 10, 6, 2, '#59636a');
      for (let i = 0; i < 3; i++) circle(22 + i * 4, -4 + i * 3 + Math.sin(t * 9 + i) * 2, 2.5, i % 2 ? '#ffd04a' : COL.ember);
      return;
    }
    case 'rockchute':
      ctx.beginPath(); ctx.moveTo(-18, -14); ctx.lineTo(4, -14); ctx.lineTo(18, 10); ctx.lineTo(8, 14); ctx.lineTo(-6, -4); ctx.lineTo(-18, -4); ctx.closePath(); ctx.fillStyle = '#6b767d'; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 2; ctx.stroke();
      circle(-10, -20, 6, '#8a7a68'); circle(0, -22, 5, '#7a6a58');
      return;
  }
  drawIcon(c);
}

// dice on the belts (yours flow right, theirs flow left)
function drawBeltDice() {
  const wob = i => Math.sin(S.t * 3 + i) * .6;
  const mine = [
    [0, 172, {v: 4}], [0, 270, {v: 7, hot: true}], [0, 380, {v: 5}],
    [1, 270, {v: 2}], [1, 380, {v: 1}],
    [2, 252, {v: 3}], [2, 276, {v: 5}], [2, 300 + Math.sin(S.t) * 2, {v: 6, junk: 'lead'}],
  ];
  mine.forEach(([l, x, d], i) => drawDie(x + wob(i), LY[l] + BELT, d, 0, 1, 20));
  const theirs = [[0, 930, {v: 3, theirs: true}], [1, 980, {v: 5, theirs: true}], [2, 960, {v: 2, theirs: true}]];
  theirs.forEach(([l, x, d], i) => drawDie(x - wob(i), LY[l] + BELT, d, 0, 1, 20));
  // the pile-up behind the lead die
  ctx.setLineDash([3, 4]); rr(232, LY[2] + BELT - 16, 84, 32, 8, null, 'rgba(255,150,120,.8)', 2); ctx.setLineDash([]);
}

// shots crossing the middle, looping
function arcPos(x0, y0, x1, y1, h, k) { return {x: lerp(x0, x1, k), y: lerp(y0, y1, k) - h * 4 * k * (1 - k)}; }
function drawShots() {
  const loop = (period, off = 0) => ((S.t + off) % period) / period;
  // lane 1: cannon straight into their Hammer
  { const k = loop(1.1); const p = arcPos(568, LY[0] + 4, 700, LY[0] + 4, 6, k); drawDie(p.x, p.y, {v: 6}, k * 8, 1, 16);
    if (k > .85) for (let i = 0; i < 6; i++) { const a = i * 1.1 + S.t * 9; circle(712 + Math.cos(a) * 10 * (k - .8) * 6, LY[0] + Math.sin(a) * 10 * (k - .8) * 6, 2.5, COL.gold); } }
  // lane 1: pult lobs over their cards at the core
  { const k = loop(2.2, .4); const p = arcPos(452, LY[0] - 20, 1150, 60, 150, k); drawDie(p.x, p.y, {v: 5}, k * 10, 1.1, 18); }
  // lane 2: the cannon's shot goes straight through the open lane
  { const k = loop(1.4, .7); const p = arcPos(568, LY[1] + 4, 1050, LY[1], 8, k); drawDie(p.x, p.y, {v: 4}, k * 10, 1, 16); }
  // lane 2: your lobber throws a slag die onto their belt
  { const k = loop(1.8, .2); const p = arcPos(434, LY[1] - 30, 900, LY[1] + BELT, 130, k); drawDie(p.x, p.y, {v: 1, junk: 'slag'}, k * 6, 1, 18); }
  // lane 3: their rock chute hits your bulwark; their lobber throws a lead die at your belt
  { const k = loop(1.3, .5); const p = arcPos(708, LY[2] - 10, 580, LY[2] - 6, 30, k); circle(p.x, p.y, 9, '#8a7a68'); circle(p.x - 3, p.y - 3, 3, '#a89a88'); }
  { const k = loop(2.4, 1.1); const p = arcPos(846, LY[2] - 30, 360, LY[2] + BELT, 170, k); drawDie(p.x, p.y, {v: 6, junk: 'lead'}, -k * 6, 1, 18); }
}

// little in-world tags that say what's going on
function tag(x, y, s, col = '#fff6e6', bg = 'rgba(20,14,8,.85)') {
  ctx.font = '900 11px system-ui,sans-serif';
  const w = ctx.measureText(s).width + 14;
  rr(x - w / 2, y - 10, w, 20, 10, bg, col, 1.5);
  txt(s, x, y + .5, 11, col, 'center', 900);
}
function drawTags() {
  tag(736, LY[0] - 66, 'SLAM 14 · next slot', '#ffb0a0');
  tag(640, LY[1] - 22, 'LANE OPEN', '#ff8a73');
  tag(274, LY[2] - 62 + 4, 'BACKED UP behind lead', '#ffb0a0');
  tag(214, LY[2] + 62 - 6, 'gummed: skips a die', '#f39ac0');
  tag(544, LY[2] - 66, 'cracked 2/3', '#ffd9b0');
  tag(900, LY[1] + BELT + 26, 'your slag', '#c9cdd1');
}

// ============================================================ HUD and the bottom strip
function bar(x, y, w, h, frac, col, label, ink = '#fff') {
  rr(x, y, w, h, h / 2, 'rgba(0,0,0,.5)'); rr(x, y, w * frac, h, h / 2, col);
  txt(label, x + w / 2, y + h / 2 + .5, 11, ink, 'center', 900, 3);
}
function drawHud() {
  rr(0, 0, W, 46, 0, '#15110d'); line(0, 46, W, 46, 'rgba(255,240,210,.1)', 2);
  txt('THE WORKS', 16, 16, 11, '#cbb9a0', 'left', 800);
  bar(16, 24, 200, 14, 34 / 40, '#7fe08a', '34 / 40');
  txt('▦ 6 block', 236, 31, 13, COL.blk, 'left', 900);
  txt('⚙ 18', 330, 31, 13, COL.gold, 'left', 900);
  txt('TURN 4 · DRAFT', W / 2, 16, 15, '#fff6e6', 'center', 900);
  txt('pick 4 dice from the feeder, then run', W / 2, 34, 11, '#cbb9a0', 'center', 600);
  txt('THE RUST COLOSSUS', W - 16, 16, 11, '#d9b892', 'right', 800);
  bar(W - 216, 24, 200, 14, 380 / 600, '#d94c35', '380 / 600');
  txt('cards: 4 working · 1 wreck', W - 232, 31, 11, '#d9b892', 'right', 700);
}

function drawHand() {
  txt('YOUR HAND', 18, 466, 11, '#cbb9a0', 'left', 900);
  const hand = [card('lobber', 'Junk Lobber', 'junk'), card('magnet', 'Magnet', 'route'), card('patch', 'Patch Bay', 'defense'), card('spiker', 'Spikes', 'mod')];
  const cost = [6, 7, 6, 5];
  hand.forEach((c, i) => {
    const x = 18 + i * 102, y = 478;
    rr(x + 2, y + 4, 94, 132, 10, 'rgba(0,0,0,.45)');
    rr(x, y, 94, 132, 10, COL.card, mix(COL[c.cat], '#2b2620', .35), 2);
    rr(x + 4, y + 4, 86, 18, 6, COL[c.cat]); fitTxt(c.name, x + 47, y + 13, 11, 80, '#fff', 'center', 900);
    rr(x + 6, y + 26, 82, 44, 6, TINT[c.cat]);
    ctx.save(); ctx.translate(x + 47, y + 48); ctx.scale(.8, .8); drawCardIcon(c); ctx.restore();
    const text = ['Throws a die into their lane. 1s and 2s land as slag.', 'Pulls a die off their belt onto yours.', 'Fixes a crack, or rebuilds a wreck.', 'Spiky dice crack cards twice.'][i];
    ctx.font = '600 9px system-ui,sans-serif';
    let yy = y + 82, ln = '';
    for (const w of text.split(' ')) { const t2 = ln ? ln + ' ' + w : w; if (ctx.measureText(t2).width > 80 && ln) { txt(ln, x + 7, yy, 9, '#4a3f33', 'left', 600); yy += 11; ln = w; } else ln = t2; }
    txt(ln, x + 7, yy, 9, '#4a3f33', 'left', 600);
    circle(x + 82, y + 120, 10, '#e0a214'); txt(String(cost[i]), x + 82, y + 121, 11, '#2b2010', 'center', 900);
  });
}

function drawFeeder() {
  const x = 440, y = 466, w = 400, h = 150;
  rr(x, y, w, h, 16, '#3a2c22', '#a07c5a', 2);
  txt('THE FEEDER', x + 16, y + 18, 13, '#ffe7c4', 'left', 900);
  txt('you · them · you · them …', x + w - 16, y + 18, 11, '#d9b892', 'right', 700);
  rr(x + 14, y + 34, w - 28, 74, 12, '#1f1812');
  const dice = [6, 6, 5, 4, 3, 2, 1, 1];
  dice.forEach((v, i) => {
    const dx = x + 42 + i * 46, dy = y + 72;
    const mine = i === 0, wanted = i === 1 || i === 2;
    const lift = mine ? -8 - Math.abs(Math.sin(S.t * 3)) * 4 : 0;
    drawDie(dx, dy + lift, {v}, 0, 1, 28, mine ? 'rgba(127,224,138,.45)' : null);
    if (wanted) { circle(dx + 14, dy - 16, 8, '#8a3a28'); circle(dx + 14, dy - 16, 3.5, COL.gold); }
  });
  txt('taking a 6 away from the Hammer', x + 42, y + 124, 11, '#7fe08a', 'left', 800);
  circle(x + 268, y + 124, 7, '#8a3a28'); circle(x + 268, y + 124, 3, COL.gold);
  txt('= what the Colossus wants', x + 280, y + 124, 11, '#d9b892', 'left', 700);
}

function drawJunkKey() {
  const x = 856, y = 466;
  rr(x, y, 270, 150, 14, '#2a221a', 'rgba(255,240,210,.15)', 1.5);
  txt('JUNK', x + 14, y + 18, 12, '#cbb9a0', 'left', 900);
  const rows = [['slag', 'Slag: can’t be pumped up'], ['lead', 'Lead: half speed, the belt backs up'], ['fuse', 'Fuse: blows a crack in a card'], ['gum', 'Gum: sticks, the card skips a die']];
  rows.forEach(([j, s], i) => { drawDie(x + 28, y + 44 + i * 28, {v: j === 'gum' ? 2 : 3, junk: j}, 0, 1, 18); txt(s, x + 48, y + 44 + i * 28, 12, '#e6d6bf', 'left', 700); });
}

function drawRun() {
  const x = 1140, y = 466, w = 128, h = 150;
  rr(x + 2, y + 5, w, h, 16, 'rgba(0,0,0,.45)');
  rr(x, y, w, h, 16, '#2fae92', '#fff', 2);
  txt('RUN ▶', x + w / 2, y + 62, 24, '#fff', 'center', 900, 3);
  txt('both machines', x + w / 2, y + 96, 11, 'rgba(255,255,255,.9)', 'center', 800);
  txt('run at once', x + w / 2, y + 110, 11, 'rgba(255,255,255,.9)', 'center', 800);
}

// ============================================================ frame
function draw() {
  drawBackdrop();
  drawBelts();
  drawWorks();
  drawColossus();
  for (let l = 0; l < 3; l++) {
    MINE[l].forEach((c, i) => { if (c) drawCard(MY_X[i], LY[l], c, false); else { ctx.setLineDash([6, 5]); rr(MY_X[i] - CW / 2, LY[l] - CH / 2, CW, CH, 10, 'rgba(0,0,0,.18)', 'rgba(255,240,210,.18)', 2); ctx.setLineDash([]); } });
    THEIRS[l].forEach((c, i) => { if (c) drawCard(THEIR_X[i], LY[l], c, true); else { ctx.setLineDash([6, 5]); rr(THEIR_X[i] - CW / 2, LY[l] - CH / 2, CW, CH, 10, 'rgba(0,0,0,.15)', 'rgba(255,200,170,.14)', 2); ctx.setLineDash([]); } });
  }
  drawBeltDice();
  drawShots();
  drawTags();
  drawHud();
  drawHand();
  drawFeeder();
  drawJunkKey();
  drawRun();
}
let last = performance.now();
function frame(now) {
  S.t += Math.min(.05, (now - last) / 1000); last = now;
  for (const row of MINE) for (const c of row) if (c) { c.spin += .02; c.work = Math.max(0, Math.sin(S.t * 2 + c.name.length)); c.fire = Math.max(0, Math.sin(S.t * 3 + c.name.length) - .6) * 2.5; }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__duel = {S, draw};
