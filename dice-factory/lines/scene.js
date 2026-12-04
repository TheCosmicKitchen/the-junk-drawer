// The Diceon Sphere · Lines: a mockup (helpers shared with the duel mockup).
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

// ============================================================ The Diceon Sphere · Lines: machines are cards played onto cards
// A mockup (no rules). Belts are drawn automatically between connected cards; space is the limit
// (slots per line). Upgrades socket into machines (Monster Train-style) and two machines merge into one.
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
function tag(x, y, s, col = '#fff6e6', bg = 'rgba(20,14,8,.88)') {
  ctx.font = '900 10px system-ui,sans-serif';
  const w = ctx.measureText(s).width + 12;
  rr(x - w / 2, y - 9, w, 18, 9, bg, col, 1.2);
  txt(s, x, y + .5, 10, col, 'center', 900);
}
const buttons = [];
function button(x, y, w, h, label, on, fn, size = 12, col = '#4a3a2c') {
  buttons.push({x, y, w, h, fn});
  rr(x, y, w, h, 9, on ? '#e0a214' : col, on ? '#ffe7a0' : 'rgba(255,240,210,.25)', 1.5);
  fitTxt(label, x + w / 2, y + h / 2 + 1, size, w - 10, on ? '#2b2010' : '#fff6e6', 'center', 900);
}
let view = +(new URLSearchParams(location.search).get('view') || 1) - 1;   // 0 board · 1 upgrade · 2 merge · 3 curve
COL.drill = '#8a6a44';
TINT.drill = '#eadcc6';

// ============================================================ machine art
function drawMachineArt(kind) {
  const t = S.t;
  switch (kind) {
    case 'drill': {
      rr(-14, -14, 28, 28, 5, '#6b5236');
      ctx.save(); ctx.rotate(t * 6);
      for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); tri(0, -12, -4, -3, 4, -3, '#c9d6da'); }
      ctx.restore(); circle(0, 0, 4, '#2b373c');
      return;
    }
    case 'packer': case 'pallet': {
      const sq = 3 * Math.max(0, Math.sin(t * 4));
      rr(-15 + sq, -12, 6, 24, 2, '#59636a'); rr(9 - sq, -12, 6, 24, 2, '#59636a');
      rr(-8, -8, 16, 16, 3, kind === 'packer' ? '#b07a44' : '#8a5a2a', '#2b2620', 1.5);
      txt(kind === 'packer' ? '10' : '100', 0, 1, kind === 'packer' ? 8 : 7, '#fff6e6', 'center', 900);
      return;
    }
    case 'forgebank':
      for (let i = -1; i <= 1; i++) { ctx.save(); ctx.translate(i * 11, 0); ctx.scale(.55, .55); drawIcon({kind: 'forge', work: Math.max(0, Math.sin(t * 3 + i)), fire: 0}); ctx.restore(); }
      return;
    case 'artillery': {
      for (let i = 0; i < 2; i++) { ctx.save(); ctx.translate(-5 + i * 10, -6 + i * 12); ctx.scale(.6, .6); drawIcon({kind: 'cannon', work: 0, fire: Math.max(0, Math.sin(t * 4 + i) - .5) * 2}); ctx.restore(); }
      return;
    }
    case 'packdrill': {
      ctx.save(); ctx.translate(-7, 0); ctx.scale(.7, .7); drawMachineArt('drill'); ctx.restore();
      ctx.save(); ctx.translate(9, 0); ctx.scale(.6, .6); drawMachineArt('packer'); ctx.restore();
      return;
    }
  }
  drawIcon({kind, work: Math.max(0, Math.sin(t * 3)), fire: Math.max(0, Math.sin(t * 4) - .5) * 2, load: [], mag: [], stack: [{v: 3}, {v: 5}], lever: .5 + .5 * Math.sin(t * 2), charges: 2, spin: t * 2, mode: 0, alt: 0, dir: 'D'});
}
// upgrades (Monster Train's stones): socketed into a machine, each multiplies it
const STONES = {
  twin:  {name: 'Twin Gears', col: '#e0a214', mark: '×2', text: 'Throughput ×2.'},
  hot:   {name: 'Hot Core', col: '#ff7a2f', mark: '+3', text: '+3 pips to every die it handles.'},
  pack:  {name: 'Packing Rig', col: '#b07a44', mark: '▦', text: 'Outputs crates: 10 dice as one.'},
  echo:  {name: 'Echo Coil', col: '#2fae92', mark: '↺', text: 'Every 6 it handles is copied.'},
  keen:  {name: 'Keen Edge', col: '#c9d6da', mark: '⟂', text: 'Ignores 4 armor.'},
};
function stone(x, y, k, r = 9) {
  const s = STONES[k];
  if (!s) { circle(x, y, r, 'rgba(43,38,32,.18)'); ringStroke(x, y, r, 'rgba(43,38,32,.35)', 1.5); return; }
  circle(x, y + 1.5, r, 'rgba(0,0,0,.3)');
  ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6; ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } ctx.closePath();
  ctx.fillStyle = s.col; ctx.fill(); ctx.strokeStyle = '#2b2620'; ctx.lineWidth = 1.5; ctx.stroke();
  txt(s.mark, x, y + .5, r * 1.05, '#1b1611', 'center', 900);
}
const DEF = {
  drill:     {name: 'Drill', cat: 'drill'},
  packdrill: {name: 'Packing Drill', cat: 'drill'},
  forge:     {name: 'Forge', cat: 'mod'},
  forgebank: {name: 'Forge Bank', cat: 'mod'},
  sorter:    {name: 'Sorter', cat: 'route'},
  packer:    {name: 'Packer', cat: 'pool'},
  mint:      {name: 'Mint', cat: 'pool'},
  cannon:    {name: 'Cannon', cat: 'weapon'},
  artillery: {name: 'Artillery', cat: 'weapon'},
  grinder:   {name: 'Scrapper', cat: 'junk'},
};
// a machine card on the board
const CW = 104, CH = 128;
function machineCard(x, y, m, o = {}) {
  const d = DEF[m.kind], col = COL[d.cat] || '#888888', sc = o.scale || 1;
  ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc); ctx.translate(-x, -y);
  const X = x - CW / 2, Y = y - CH / 2;
  rr(X + 2, Y + 4, CW, CH, 10, 'rgba(0,0,0,.45)');
  rr(X, Y, CW, CH, 10, COL.card, o.glow ? COL.gold : mix(col, '#2b2620', .35), o.glow ? 4 : 2.5);
  rr(X + 4, Y + 4, CW - 8, 18, 6, col);
  fitTxt(d.name, x, Y + 13, 11, CW - 30, '#fff', 'center', 900);
  if (m.tier) { rr(X + CW - 22, Y + 6, 16, 14, 4, '#2b2620'); txt(['', 'I', 'II', 'III'][m.tier], X + CW - 14, Y + 13, 9, COL.gold, 'center', 900); }
  rr(X + 6, Y + 26, CW - 12, 44, 6, TINT[d.cat] || '#eee');
  ctx.save(); ctx.translate(x, Y + 48); ctx.scale(.95, .95); drawMachineArt(m.kind); ctx.restore();
  // stats: throughput and effect, the numbers that scale
  txt(m.rate, X + 8, Y + 83, 15, '#2b2620', 'left', 900);
  txt('/s', X + 8 + ctx.measureText(m.rate).width + 2, Y + 85, 9, '#6b5a48', 'left', 800);
  if (m.fx) txt(m.fx, X + CW - 8, Y + 83, 12, col === '#e2533d' ? '#b8361f' : '#5a3a7a', 'right', 900);
  // upgrade sockets
  const n = m.sockets || 2;
  for (let i = 0; i < n; i++) stone(X + 14 + i * 22, Y + CH - 18, (m.stones || [])[i]);
  txt('★'.repeat(m.lvl || 1), X + CW - 8, Y + CH - 17, 9, '#c58c00', 'right', 900);
  ctx.restore();
}
// a belt drawn between two cards: purely visual
function autoBelt(x0, y0, x1, y1, item, n = 3, o = {}) {
  ctx.save(); ctx.lineCap = 'round';
  const mx = (x0 + x1) / 2;
  const path = () => { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.bezierCurveTo(mx, y0, mx, y1, x1, y1); };
  path(); ctx.strokeStyle = '#17120e'; ctx.lineWidth = o.wide ? 20 : 15; ctx.stroke();
  path(); ctx.strokeStyle = o.wide ? 'rgba(242,183,5,.35)' : 'rgba(255,240,210,.14)'; ctx.lineWidth = 2; ctx.setLineDash([5, 8]); ctx.lineDashOffset = -S.t * 40; ctx.stroke();
  ctx.restore();
  for (let k = 0; k < n; k++) {
    const u = (k / n + S.t * .3) % 1, a = 1 - u;
    const bx = a * a * a * x0 + 3 * a * a * u * mx + 3 * a * u * u * mx + u * u * u * x1;
    const by = a * a * a * y0 + 3 * a * a * u * y0 + 3 * a * u * u * y1 + u * u * u * y1;
    drawItem(bx, by, item);
  }
}
function drawItem(x, y, kind) {
  if (kind === 'die') { drawDie(x, y, {v: 5}, 0, 1, 13); return; }
  if (kind === 'hot') { drawDie(x, y, {v: 6, hot: true}, 0, 1, 13); return; }
  if (kind === 'lo') { drawDie(x, y, {v: 2}, 0, 1, 13); return; }
  rr(x - 8, y - 7, 16, 14, 2, '#b07a44', '#5a3a1a', 1.3);
  line(x - 8, y - 1, x + 8, y - 1, '#8a5a2a', 1);
  rr(x - 8, y - 7, 3, 14, 1, kind === 'crate6' ? '#e2603d' : '#ff7a2f');
}

// ============================================================ the board (shift 6)
const LINES = [
  {y: 118, well: 'd6 well', wellCol: '#e8c98a', cap: 6, cards: [
    {kind: 'packdrill', rate: '60', fx: '▦ crates', tier: 2, stones: ['twin'], sockets: 2, lvl: 2},
    {kind: 'forge', rate: '30', fx: '+2', stones: ['hot'], sockets: 2, lvl: 3},
    {kind: 'forge', rate: '30', fx: '+2', stones: [], sockets: 2, lvl: 1},
    {kind: 'artillery', rate: '600', fx: '×1 dmg', tier: 2, stones: ['keen', 'twin'], sockets: 3, lvl: 2}], item: 'crate'},
  {y: 268, well: 'loaded well', wellCol: '#e2603d', cap: 5, cards: [
    {kind: 'drill', rate: '24', fx: '', stones: ['twin'], sockets: 2, lvl: 2},
    {kind: 'sorter', rate: '40', fx: '4–6', stones: [], sockets: 1, lvl: 1},
    {kind: 'packer', rate: '30', fx: '×10', stones: ['echo'], sockets: 2, lvl: 2},
    {kind: 'cannon', rate: '300', fx: '×1 dmg', stones: ['hot', 'twin'], sockets: 2, lvl: 3}], item: 'crate6'},
];
const BRANCH = {y: 404, from: [1, 1], cap: 3, cards: [{kind: 'mint', rate: '14', fx: '+⚙', stones: [], sockets: 2, lvl: 1}, {kind: 'grinder', rate: '20', fx: '+⚙', stones: [], sockets: 1, lvl: 1}]};
const cardX = i => 156 + i * 140;
function drawBoard(o = {}) {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2a2119'); g.addColorStop(1, '#1b1611');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  rr(10, 50, 940, 422, 16, '#2c241c');
  LINES.forEach((L, li) => {
    rr(18, L.y - 72, 924, 144, 14, ['#3a2e22', '#3a2420'][li]);
    // the well that starts the line
    circle(56, L.y, 22, '#1a1410'); ringStroke(56, L.y, 22, L.wellCol, 3);
    circle(56, L.y, 10 + 3 * Math.sin(S.t * 3 + li), 'rgba(255,200,120,.35)');
    txt(L.well, 56, L.y + 36, 10, L.wellCol, 'center', 900, 3);
    // slots: used / capacity
    txt(`LINE ${li + 1}`, 56, L.y - 38, 11, '#ffe7c4', 'center', 900);
    txt(`${L.cards.length}/${L.cap} slots`, 56, L.y + 52, 10, '#cbb9a0', 'center', 900);
    autoBelt(78, L.y, cardX(0) - CW / 2, L.y, li ? 'die' : 'die', 2);
    L.cards.forEach((m, i) => {
      if (i < L.cards.length - 1) autoBelt(cardX(i) + CW / 2, L.y, cardX(i + 1) - CW / 2, L.y, i === 0 && li === 0 ? 'crate' : i === 0 ? 'die' : i < 2 && li === 1 ? 'hot' : L.item, 2, {wide: true});
    });
    for (let i = L.cards.length; i < L.cap; i++) { ctx.setLineDash([6, 5]); rr(cardX(i) - CW / 2, L.y - CH / 2, CW, CH, 10, 'rgba(0,0,0,.15)', 'rgba(255,240,210,.18)', 2); ctx.setLineDash([]); if (i === L.cards.length) txt('play a card here', cardX(i), L.y, 10, 'rgba(255,240,210,.4)', 'center', 800); }
    L.cards.forEach((m, i) => machineCard(cardX(i), L.y, m, {glow: o.glow && o.glow(li, i), scale: o.dim && !(o.glow && o.glow(li, i)) ? 1 : 1}));
    // the line's output to the front
    const last = cardX(L.cards.length - 1) + CW / 2;
    for (let k = 0; k < 2; k++) { const u = (S.t * .8 + k / 2 + li * .3) % 1; drawItem(lerp(last, 960, u), L.y - 40 * Math.sin(u * Math.PI), L.item); }
  });
  // a branch: the sorter's 1–3s
  rr(18, BRANCH.y - 46, 924, 70, 12, '#262a2c');
  txt('BRANCH · 1–3s from the Sorter · 2/3 slots', 30, BRANCH.y - 36, 10, '#cbb9a0', 'left', 900);
  autoBelt(cardX(1), 268 + CH / 2, cardX(2) - CW / 2 * .7, BRANCH.y, 'lo', 2);
  BRANCH.cards.forEach((m, i) => machineCard(cardX(2 + i * 1.3), BRANCH.y - 2, m, {scale: .62}));
  if (o.dim) { ctx.fillStyle = 'rgba(12,9,6,.6)'; ctx.fillRect(10, 50, 940, 422); }
}

// ============================================================ the foe and the scale curve
function drawFoe(o = {}) {
  const x = 962, y = 50, w = 306, h = 422;
  rr(x, y, w, h, 16, '#3a2c22', '#a07c5a', 2);
  txt('SHIFT 6 · THE FOUNDRY', x + w / 2, y + 22, 13, '#ffe7c4', 'center', 900);
  rr(x + 14, y + 38, w - 28, 120, 12, '#1f1812');
  ctx.save(); ctx.beginPath(); ctx.roundRect(x + 14, y + 38, w - 28, 120, 12); ctx.clip();
  ctx.translate(x + w / 2, y + 120); ctx.scale(.55, .55);
  rr(-80, -60, 160, 130, 30, '#7b858c', '#2b373c', 5); rr(-46, -110, 92, 54, 16, '#7b858c', '#2b373c', 5);
  circle(-16, -84, 13, '#2a1d14'); circle(-18, -84, 9 + Math.sin(S.t * 4), COL.gold);
  for (const [px2, py] of [[-64, -40], [4, -40], [-64, 10], [4, 10]]) rr(px2, py, 60, 40, 6, '#6b767d', '#2b373c', 3);
  ctx.restore();
  txt('NEEDS THIS SHIFT', x + 18, y + 180, 11, '#d9b892', 'left', 900);
  txt('48k damage', x + 18, y + 206, 26, '#fff6e6', 'left', 900);
  rr(x + 18, y + 226, w - 36, 18, 9, 'rgba(0,0,0,.45)'); rr(x + 18, y + 226, (w - 36) * .78, 18, 9, '#d94c35');
  txt('your factory: ~37k', x + w / 2, y + 235, 11, '#fff', 'center', 900, 3);
  txt('Short by 11k: upgrade or merge before you run.', x + 18, y + 262, 12, '#ffb0a0', 'left', 700);
  // your output by line
  txt('YOUR OUTPUT', x + 18, y + 294, 11, '#d9b892', 'left', 900);
  [['Line 1 · Artillery', '22k', .6], ['Line 2 · Cannon', '15k', .4]].forEach(([n, v, f], i) => {
    txt(n, x + 18, y + 316 + i * 30, 12, '#e6d6bf', 'left', 700);
    rr(x + 150, y + 308 + i * 30, 100, 14, 7, 'rgba(0,0,0,.4)'); rr(x + 150, y + 308 + i * 30, 100 * f, 14, 7, COL.weapon);
    txt(v, x + w - 18, y + 316 + i * 30, 13, '#fff6e6', 'right', 900);
  });
  txt('⚙ 214 · 5 cards in hand', x + w / 2, y + 396, 13, COL.gold, 'center', 900);
}

// ============================================================ the hand
const HAND = [
  {type: 'machine', kind: 'forge', name: 'Forge', cost: 20, text: '+2 pips'},
  {type: 'machine', kind: 'cannon', name: 'Cannon', cost: 30, text: 'pips dmg'},
  {type: 'stone', k: 'twin', cost: 60},
  {type: 'stone', k: 'pack', cost: 45},
  {type: 'machine', kind: 'mint', name: 'Mint', cost: 15, text: 'dice → ⚙'},
];
function handCard(x, y, c, lift = 0, big = false) {
  const w = big ? 220 : 116, h = big ? 290 : 140;
  y -= lift;
  if (c.type === 'stone') {
    const s = STONES[c.k];
    rr(x + 2, y + 4, w, h, 12, 'rgba(0,0,0,.45)');
    rr(x, y, w, h, 12, '#2a221a', s.col, big ? 4 : 2.5);
    txt('UPGRADE', x + w / 2, y + (big ? 22 : 14), big ? 12 : 9, s.col, 'center', 900);
    stone(x + w / 2, y + (big ? 96 : 50), c.k, big ? 44 : 22);
    fitTxt(s.name, x + w / 2, y + (big ? 164 : 88), big ? 20 : 12, w - 16, '#ffe7c4', 'center', 900);
    wrapText(s.text, x + 12, y + (big ? 196 : 106), w - 24, big ? 14 : 9.5, '#d9c8b0', 1.3, 600, 4);
  } else {
    const d = DEF[c.kind], col = COL[d.cat];
    rr(x + 2, y + 4, w, h, 12, 'rgba(0,0,0,.45)');
    rr(x, y, w, h, 12, COL.card, mix(col, '#2b2620', .35), 2.5);
    rr(x + 4, y + 4, w - 8, 18, 6, col);
    fitTxt(c.name, x + w / 2, y + 13, 11, w - 14, '#fff', 'center', 900);
    rr(x + 6, y + 26, w - 12, 50, 6, TINT[d.cat]);
    ctx.save(); ctx.translate(x + w / 2, y + 51); ctx.scale(.95, .95); drawMachineArt(c.kind); ctx.restore();
    fitTxt(c.text, x + w / 2, y + 94, 11, w - 14, '#4a3f33', 'center', 800);
    txt('MACHINE', x + w / 2, y + 112, 8, '#8a7a62', 'center', 900);
  }
  circle(x + w - 15, y + h - 15, big ? 16 : 12, '#e0a214');
  txt(String(c.cost), x + w - 15, y + h - 14, big ? 13 : 10, '#2b2010', 'center', 900);
}
function drawHand(active = -1) {
  rr(0, 480, W, H - 480, 0, '#16120e');
  for (let k = 0; k < 3; k++) rr(18 + k * 2, 500 - k * 2, 72, 100, 8, '#5a4632', '#2a1d14', 2);
  txt('DECK', 56, 540, 12, '#ffe7c4', 'center', 900); txt('17', 56, 562, 18, '#ffe7c4', 'center', 900);
  HAND.forEach((c, i) => handCard(110 + i * 128, 494, c, i === active ? 26 : 0));
  rr(760, 494, 508, 134, 14, '#2a221a', 'rgba(255,240,210,.15)', 1.5);
}

// ============================================================ the four views
function viewBoard() {
  drawBoard(); drawFoe(); drawHand();
  txt('MACHINES ARE CARDS PLAYED ONTO CARDS', 776, 514, 13, '#ffe7c4', 'left', 900);
  wrapText('Play a machine onto a well to start a line, onto the end of a line to extend it, or onto a Sorter to branch. Belts draw themselves: there is no pathing. The limit is space: each line has a few slots.', 776, 536, 476, 12, '#e6d6bf', 1.35, 600, 5);
}
function viewUpgrade() {
  drawBoard({dim: true, glow: (l, i) => l === 0 && i === 3});
  machineCard(cardX(3), 118, LINES[0].cards[3], {glow: true});
  drawFoe(); drawHand(2);
  // the stone being dragged onto the Artillery
  const u = .5 + .5 * Math.sin(S.t * 2);
  const sx = lerp(110 + 2 * 128 + 58, cardX(3) + 30, .85 + .1 * u), sy = lerp(520, 118 + 46, .85 + .1 * u);
  ctx.setLineDash([6, 6]); line(110 + 2 * 128 + 58, 500, sx, sy, 'rgba(255,210,94,.7)', 2.5); ctx.setLineDash([]);
  stone(sx, sy, 'twin', 16);
  // before → after
  const px2 = 540, py = 290;
  rr(px2, py, 380, 170, 14, 'rgba(20,14,8,.95)', COL.gold, 2);
  txt('UPGRADE PREVIEW · Twin Gears on Artillery', px2 + 16, py + 20, 12, COL.gold, 'left', 900);
  const rows = [['throughput', '600/s', '1.2k/s'], ['damage / shift', '22k', '44k'], ['sockets', '2 of 3', '3 of 3']];
  rows.forEach(([k, a, b], i) => {
    txt(k, px2 + 16, py + 52 + i * 30, 13, '#cbb9a0', 'left', 700);
    txt(a, px2 + 196, py + 52 + i * 30, 15, '#e6d6bf', 'right', 900);
    txt('→', px2 + 230, py + 52 + i * 30, 15, COL.gold, 'center', 900);
    txt(b, px2 + 350, py + 52 + i * 30, 17, '#7fe08a', 'right', 900);
  });
  txt('Now the factory makes ~59k: enough for the Foundry.', px2 + 16, py + 150, 12, '#7fe08a', 'left', 800);
  txt('UPGRADES KEEP YOU ON THE CURVE', 776, 514, 13, '#ffe7c4', 'left', 900);
  wrapText('Like Monster Train’s upgrade stones: socket a buff into one machine and it multiplies. Sockets are limited (1–3 per card), so you pick which machines carry the run.', 776, 536, 476, 12, '#e6d6bf', 1.35, 600, 5);
}
function viewMerge() {
  drawBoard({dim: true, glow: (l, i) => l === 0 && (i === 1 || i === 2)});
  machineCard(cardX(1), 118, LINES[0].cards[1], {glow: true}); machineCard(cardX(2), 118, LINES[0].cards[2], {glow: true});
  drawFoe(); drawHand();
  // the merge
  const p = .5 + .5 * Math.sin(S.t * 3);
  rr(220, 190, 520, 270, 16, 'rgba(20,14,8,.96)', COL.gold, 2);
  txt('MERGE · Forge + Forge', 480, 212, 15, COL.gold, 'center', 900);
  machineCard(300, 318, LINES[0].cards[1], {scale: .8});
  txt('+', 370, 318, 30, COL.gold, 'center', 900);
  machineCard(440, 318, LINES[0].cards[2], {scale: .8});
  txt('→', 515, 318, 30, COL.gold, 'center', 900);
  ringStroke(640, 318, 76 + p * 4, `rgba(255,210,94,${.25 + .2 * p})`, 6);
  machineCard(640, 318, {kind: 'forgebank', rate: '90', fx: '+2 ×2', tier: 2, stones: ['hot'], sockets: 3, lvl: 3}, {glow: true, scale: .95});
  txt('Both forges in one slot: 60/s becomes 90/s · keeps the Hot Core and the best level · 3 sockets', 480, 440, 11, '#e6d6bf', 'center', 700);
  txt('MERGING COMPACTS VALUE', 776, 514, 13, '#ffe7c4', 'left', 900);
  wrapText('Drop a machine onto a matching one to fuse them into the next tier. It frees a slot and keeps the upgrades. Recipes: Forge + Forge = Forge Bank · Cannon + Cannon = Artillery · Drill + Packer = Packing Drill · Artillery + Artillery = Mass Driver.', 776, 536, 476, 12, '#e6d6bf', 1.35, 600, 6);
}
function viewCurve() {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2a2119'); g.addColorStop(1, '#1b1611');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const x = 90, y = 80, w = 1100, h = 430;
  rr(x - 70, y - 30, w + 110, h + 90, 16, '#2c241c');
  txt('THE SCALE CURVE · damage per shift, log scale', x, y - 8, 15, '#ffe7c4', 'left', 900);
  const lg = v => y + h - (Math.log10(v) / 7) * h;
  for (let e = 0; e <= 7; e++) {
    line(x, lg(10 ** e), x + w, lg(10 ** e), 'rgba(255,240,210,.07)', 1);
    txt(['1', '10', '100', '1k', '10k', '100k', '1M', '10M'][e], x - 12, lg(10 ** e), 11, '#cbb9a0', 'right', 800);
  }
  const N = 12, sx = i => x + 30 + i * (w - 60) / (N - 1);
  const demand = [20, 80, 300, 1200, 5000, 48000, 90000, 300000, 900000, 2e6, 5e6, 1.2e7];
  const mine = [26, 70, 420, 1100, 7000, 59000, 80000, 420000, 1.1e6, 2.4e6, 4.6e6, 1.5e7];
  // demand
  ctx.beginPath(); demand.forEach((v, i) => i ? ctx.lineTo(sx(i), lg(v)) : ctx.moveTo(sx(i), lg(v)));
  ctx.strokeStyle = '#e2533d'; ctx.lineWidth = 3; ctx.setLineDash([8, 6]); ctx.stroke(); ctx.setLineDash([]);
  // your output, stepping up with each upgrade and merge
  ctx.beginPath(); mine.forEach((v, i) => { if (i) { ctx.lineTo(sx(i), lg(mine[i - 1])); ctx.lineTo(sx(i), lg(v)); } else ctx.moveTo(sx(i), lg(v)); });
  ctx.strokeStyle = '#7fe08a'; ctx.lineWidth = 4; ctx.stroke();
  const notes = [[2, 'Packer: crates'], [4, 'stone: Twin Gears'], [5, 'merge: Forge Bank'], [7, 'merge: Mass Driver'], [9, 'stone: Echo on 6s'], [11, 'Container Press']];
  notes.forEach(([i, s]) => { circle(sx(i), lg(mine[i]), 6, '#7fe08a'); tag(sx(i), lg(mine[i]) - 20, s, '#7fe08a'); });
  [[1, 'short: you take damage'], [6, 'short: upgrade or lose']].forEach(([i, s]) => { circle(sx(i), lg(mine[i]), 6, '#ff5a4a'); tag(sx(i), lg(mine[i]) + 22, s, '#ff8a73'); });
  for (let i = 0; i < N; i++) txt(i === 9 || i === 11 ? `${i + 1} ☠` : i === 4 || i === 7 ? `${i + 1} !` : String(i + 1), sx(i), y + h + 18, 12, i === 9 || i === 11 ? '#ff8a73' : '#cbb9a0', 'center', 900);
  txt('shift', x + w / 2, y + h + 38, 11, '#cbb9a0', 'center', 800);
  line(x + w - 250, y + 14, x + w - 220, y + 14, '#e2533d', 3); txt('what the shift demands', x + w - 212, y + 14, 12, '#e6d6bf', 'left', 700);
  line(x + w - 250, y + 34, x + w - 220, y + 34, '#7fe08a', 4); txt('what your factory makes', x + w - 212, y + 34, 12, '#e6d6bf', 'left', 700);
}

// ============================================================ hud and frame
function drawHud() {
  rr(0, 0, W, 44, 0, '#15110d'); line(0, 44, W, 44, 'rgba(255,240,210,.1)', 2);
  txt('RUN 7 · SHIFT 6 of 12 · PLAN', 16, 22, 15, '#ffd25e', 'left', 900);
  ['Board', 'Upgrade', 'Merge', 'Scale curve'].forEach((l, k) => button(560 + k * 116, 8, 108, 28, l, k === view, () => { view = k; }, 11));
  button(1158, 8, 110, 28, 'RUN SHIFT ▶', false, () => {}, 12, '#2fae92');
}
function draw() {
  buttons.length = 0;
  [viewBoard, viewUpgrade, viewMerge, viewCurve][view]();
  drawHud();
}
cv.addEventListener('pointerdown', e => {
  const r = cv.getBoundingClientRect();
  const p = stageRotated ? {x: (e.clientY - r.top) * W / r.height, y: (r.right - e.clientX) * H / r.width} : {x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height};
  const b = buttons.find(bb => p.x >= bb.x && p.x <= bb.x + bb.w && p.y >= bb.y && p.y <= bb.y + bb.h);
  if (b) b.fn();
});
window.addEventListener('keydown', e => { if (/^[1-4]$/.test(e.key)) view = +e.key - 1; });
let last = performance.now();
function frame(now) { S.t += Math.min(.05, (now - last) / 1000); last = now; draw(); requestAnimationFrame(frame); }
requestAnimationFrame(frame);
window.__lines = {S, setView: v => { view = v; }, draw};
