// The Diceon Sphere · Frontier: a mockup (helpers shared with the duel mockup).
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

// ============================================================ The Diceon Sphere · Frontier: a mockup (no rules)
// Your factory grows across a map held by enemy machines; clear them to claim room (Factorio).
// Machines are chassis with sockets; each socket holds a component (permanent, leaves your deck)
// or a worker (temporary, cycles back through your deck) — Monster Train-style deckbuilding.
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
function tag(x, y, s, col = '#fff6e6', bg = 'rgba(20,14,8,.9)') {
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
let view = +(new URLSearchParams(location.search).get('view') || 1) - 1;
const bg = () => { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2a2119'); g.addColorStop(1, '#1b1611'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); };

// ============================================================ art: components, workers, machines
const COMP = {
  heat:  {name: 'Heat Core', col: '#ff7a2f', text: '+2 pips to every die'},
  press: {name: 'Press Core', col: '#b07a44', text: 'packs 10 dice into a crate'},
  launch:{name: 'Launch Core', col: '#e2533d', text: 'fires dice at the enemy'},
  drill: {name: 'Drill Core', col: '#8a6a44', text: 'pulls dice from a well'},
  twin:  {name: 'Twin Gears', col: '#e0a214', text: 'throughput ×2'},
  keen:  {name: 'Keen Edge', col: '#c9d6da', text: 'ignores 4 armor'},
};
function compGem(x, y, k, r = 15) {
  const c = COMP[k];
  circle(x, y + 2, r, 'rgba(0,0,0,.3)');
  ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6; ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } ctx.closePath();
  ctx.fillStyle = c.col; ctx.fill(); ctx.strokeStyle = '#2b2620'; ctx.lineWidth = 2; ctx.stroke();
  ctx.save(); ctx.translate(x, y); ctx.scale(r / 26, r / 26);
  if (k === 'heat') stillIcon({kind: 'forge'});
  else if (k === 'press') { rr(-8, -8, 16, 16, 3, '#8a5a2a', '#2b2620', 2); txt('10', 0, 1, 10, '#fff', 'center', 900); }
  else if (k === 'launch') stillIcon({kind: 'cannon'});
  else if (k === 'drill') { ctx.rotate(.4); for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); tri(0, -14, -5, -3, 5, -3, '#2b2620'); } }
  else if (k === 'twin') txt('×2', 0, 1, 22, '#2b2010', 'center', 900);
  else if (k === 'keen') { line(-10, 10, 10, -10, '#2b2620', 4); tri(10, -10, 2, -8, 8, -2, '#2b2620'); }
  ctx.restore();
}
const WORK = {
  stoker:   {name: 'Stoker', hat: '#c0392b', text: 'this machine ×2 this shift', stam: 2},
  gunner:   {name: 'Gunner', hat: '#4a5a3a', text: 'aim: pick the enemy card it hits', stam: 3},
  mechanic: {name: 'Mechanic', hat: '#e0a214', text: 'fixes a crack each turn', stam: 2},
  apprentice: {name: 'Apprentice', hat: '#3d8be0', text: 'after 3 shifts: becomes a component', stam: 3},
};
function workerFace(x, y, k, r = 15, tired = 0) {
  const w = WORK[k];
  circle(x, y + 2, r, 'rgba(0,0,0,.3)');
  circle(x, y, r, '#f0c9a0'); ringStroke(x, y, r, '#2b2620', 2);
  // hat
  ctx.beginPath(); ctx.arc(x, y - r * .15, r * .95, Math.PI * 1.05, Math.PI * 1.95); ctx.closePath(); ctx.fillStyle = w.hat; ctx.fill();
  rr(x - r, y - r * .25, r * 2, r * .22, 2, w.hat);
  circle(x - r * .35, y + r * .2, r * .1, '#2b2620'); circle(x + r * .35, y + r * .2, r * .1, '#2b2620');
  ctx.beginPath(); ctx.arc(x, y + r * .4, r * .3, .2, Math.PI - .2); ctx.strokeStyle = '#2b2620'; ctx.lineWidth = 1.5; ctx.stroke();
  if (k === 'mechanic') { line(x + r * .6, y + r * .9, x + r * 1.2, y + r * .3, '#8a939b', 3); }
  // stamina pips
  for (let i = 0; i < w.stam; i++) rr(x - w.stam * 4 + i * 8 + 1, y + r + 4, 6, 4, 2, i < w.stam - tired ? '#7fe08a' : 'rgba(255,255,255,.2)');
}
// machine art holds still (only dice on the belts move)
function stillIcon(m) { const keep = S.t; S.t = 0; drawIcon({work: 0, fire: 0, load: [], mag: [], stack: [{v: 3}], lever: .5, spin: 0, charges: 0, alt: 0, mode: 0, dir: 'D', ...m, work: 0, fire: 0}); S.t = keep; }
// a worker card tucked under the machine it's stationed at: only its lower edge shows
function tuckedCard(x, y, s, o = {}) {
  const w = 132, h = 78, k = WORK[s.w];
  rr(x + 2, y + 4, w, h, 10, 'rgba(0,0,0,.4)');
  rr(x, y, w, h, 10, '#24303c', o.incoming ? COL.gold : '#3d8be0', o.incoming ? 3 : 2);
  workerFace(x + 20, y + h - 22, s.w, 12, s.tired || 0);
  txt(k.name, x + 38, y + h - 30, 12, '#fff6e6', 'left', 900);
  fitTxt(k.text, x + 38, y + h - 14, 9, w - 44, '#c9d6e0', 'left', 600);
}
// a machine: a chassis with sockets; what's socketed decides what it does
function chassis(x, y, m, o = {}) {
  const w = m.size === 'L' ? 196 : 150, h = 176, X = x - w / 2, Y = y - h / 2;
  const col = m.col || '#8a6a44';
  // crew cards slide under the machine and stay there
  m.sockets.filter(s => s && s.w).forEach((s, j) => tuckedCard(X + 8 + j * 26, Y + h - 30, s));
  if (m.incoming) tuckedCard(X + w - 120, Y + h - 22, {w: m.incoming}, {incoming: true});
  rr(X + 3, Y + 5, w, h, 12, 'rgba(0,0,0,.45)');
  rr(X, Y, w, h, 12, '#efe4d2', o.glow ? COL.gold : '#5a4632', o.glow ? 4 : 3);
  // riveted chassis plate
  for (const [bx, by] of [[X + 8, Y + 8], [X + w - 8, Y + 8], [X + 8, Y + h - 8], [X + w - 8, Y + h - 8]]) circle(bx, by, 2.5, '#8a7a62');
  rr(X + 6, Y + 6, w - 12, 22, 7, col);
  fitTxt(m.name, x, Y + 17, 13, w - 20, '#fff', 'center', 900);
  // the job, shown by its main art
  rr(X + 10, Y + 34, w - 20, 54, 8, '#e2d6c0');
  ctx.save(); ctx.translate(x, Y + 61); stillIcon({kind: m.art}); ctx.restore();
  txt(m.rate, X + 12, Y + 102, 15, '#2b2620', 'left', 900);
  if (m.fx) txt(m.fx, X + w - 12, Y + 102, 12, '#7d47b0', 'right', 900);
  // sockets
  const n = m.sockets.length, sp = (w - 24) / n;
  m.sockets.forEach((s, i) => {
    const sx = X + 12 + sp * (i + .5), sy = Y + 140;
    circle(sx, sy, 19, '#2b2620');
    if (!s) {
      const p = .5 + .5 * Math.sin(S.t * 4 + i);
      ctx.setLineDash([4, 4]); ringStroke(sx, sy, 16, o.openGlow ? `rgba(255,210,94,${.5 + .5 * p})` : 'rgba(255,240,210,.35)', 2.5); ctx.setLineDash([]);
      txt('open', sx, sy, 9, o.openGlow ? COL.gold : 'rgba(255,240,210,.5)', 'center', 900);
    } else if (s.c) compGem(sx, sy, s.c, 15);
    else { circle(sx, sy, 15, '#24303c'); txt('crew', sx, sy - 3, 9, '#8cc2ff', 'center', 900); tri(sx - 5, sy + 4, sx + 5, sy + 4, sx, sy + 10, '#8cc2ff'); }
  });
  // outlets on the edges
  if (m.in !== false) { rr(X - 7, y - 12, 10, 24, 3, '#2b2620'); circle(X - 2, y, 3, '#fff6e6'); }
  if (m.out !== false) { rr(X + w - 3, y - 12, 10, 24, 3, '#2b2620'); circle(X + w + 2, y, 3, '#fff6e6'); }
  if (m.hp !== undefined) {
    rr(X + 10, Y + h - 12, w - 20, 6, 3, 'rgba(0,0,0,.25)'); rr(X + 10, Y + h - 12, (w - 20) * m.hp, 6, 3, '#5fae6a');
  }
}
// an enemy machine
function enemy(x, y, e) {
  const w = 132, h = 150, X = x - w / 2, Y = y - h / 2;
  if (e.wreck) {
    ctx.setLineDash([5, 5]); rr(X, Y, w, h, 10, 'rgba(0,0,0,.25)', 'rgba(255,200,170,.3)', 2); ctx.setLineDash([]);
    for (const [ox, oy, ww, hh, a] of [[-26, 24, 34, 12, .3], [8, 30, 30, 14, -.4], [-8, 6, 26, 20, .1], [22, 0, 18, 16, .6]]) { ctx.save(); ctx.translate(x + ox, y + oy); ctx.rotate(a); rr(-ww / 2, -hh / 2, ww, hh, 3, '#6b5a4a', '#3a2c20', 1.5); ctx.restore(); }
    txt('WRECKED', x, Y + 18, 13, '#ffd9b0', 'center', 900, 3); return;
  }
  rr(X + 3, Y + 5, w, h, 10, 'rgba(0,0,0,.45)');
  rr(X, Y, w, h, 10, '#efe0cf', '#7a2e1e', 3);
  for (const [bx, by] of [[X + 7, Y + 7], [X + w - 7, Y + 7], [X + 7, Y + h - 7], [X + w - 7, Y + h - 7]]) circle(bx, by, 2.4, '#7a2e1e');
  rr(X + 5, Y + 5, w - 10, 20, 6, '#8a3a28');
  fitTxt(e.name, x, Y + 15, 12, w - 20, '#fff', 'center', 900);
  rr(X + 8, Y + 30, w - 16, 54, 6, '#f1dccd');
  ctx.save(); ctx.translate(x, Y + 57); ctx.scale(-1, 1); stillIcon({kind: e.art}); ctx.restore();
  rr(X + 8, Y + 92, w - 16, 12, 6, 'rgba(0,0,0,.2)'); rr(X + 8, Y + 92, (w - 16) * e.hp, 12, 6, '#d94c35');
  txt(e.hpTxt, x, Y + 98, 9, '#fff', 'center', 900, 2);
  if (e.intent) { rr(X + 8, Y + 112, w - 16, 28, 7, '#5a1d14', '#ff8a73', 1.5); fitTxt(e.intent, x, Y + 126, 11, w - 26, '#ffe0d8', 'center', 900); }
  if (e.cracks) { ctx.strokeStyle = 'rgba(40,20,10,.75)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X + 20, Y + 30); ctx.lineTo(X + 36, Y + 52); ctx.lineTo(X + 28, Y + 70); ctx.lineTo(X + 44, Y + 86); ctx.stroke(); }
}
function beltLink(x0, y0, x1, y1, item = 'die', n = 3) {
  ctx.save(); ctx.lineCap = 'round';
  const mx = (x0 + x1) / 2;
  const path = () => { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.bezierCurveTo(mx, y0, mx, y1, x1, y1); };
  path(); ctx.strokeStyle = '#17120e'; ctx.lineWidth = 15; ctx.stroke();
  path(); ctx.strokeStyle = 'rgba(255,240,210,.14)'; ctx.lineWidth = 2; ctx.setLineDash([5, 8]); ctx.lineDashOffset = -S.t * 40; ctx.stroke();
  ctx.restore();
  for (let k = 0; k < n; k++) {
    const u = (k / n + S.t * .3) % 1, a = 1 - u;
    const bx = a * a * a * x0 + 3 * a * a * u * mx + 3 * a * u * u * mx + u * u * u * x1, by = a * a * a * y0 + 3 * a * a * u * y0 + 3 * a * u * u * y1 + u * u * u * y1;
    if (item === 'crate') { rr(bx - 8, by - 7, 16, 14, 2, '#b07a44', '#5a3a1a', 1.3); rr(bx - 8, by - 7, 3, 14, 1, '#ff7a2f'); }
    else drawDie(bx, by, {v: [5, 6, 3][k % 3], hot: item === 'hot'}, 0, 1, 13);
  }
}

// ============================================================ view 1: the territory
const ZW = 146, ZH = 134, ZX = 16, ZY = 58;
const ZONES = [
  ['home', 'mine', 'nest:Smelter Nest', 'enemy', 'fog', 'fog'],
  ['mine', 'mine', 'mine', 'target:Hammer Works', 'enemy', 'boss'],
  ['mine', 'nest:Rock Hive', 'enemy', 'fog', 'fog', 'fog'],
];
function zoneRect(c, r) { return {x: ZX + c * (ZW + 2), y: ZY + r * (ZH + 2), w: ZW, h: ZH}; }
function miniChassis(x, y, art, col) {
  rr(x - 22, y - 20, 44, 40, 6, '#efe4d2', '#5a4632', 2);
  rr(x - 18, y - 16, 36, 8, 3, col);
  ctx.save(); ctx.translate(x, y + 5); ctx.scale(.5, .5); stillIcon({kind: art}); ctx.restore();
}
function viewTerritory() {
  bg();
  rr(8, 50, 900, 424, 16, '#211b15');
  ZONES.forEach((row, r) => row.forEach((z, c) => {
    const q = zoneRect(c, r), [type, name] = z.split(':');
    if (type === 'home' || type === 'mine') {
      rr(q.x, q.y, q.w, q.h, 10, type === 'home' ? '#3a2e22' : '#30281f', type === 'home' ? '#a07c5a' : 'rgba(255,240,210,.12)', 2);
      for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) circle(q.x + 14 + i * 24, q.y + 14 + j * 26, 1.2, 'rgba(255,240,210,.08)');
    } else if (type === 'fog') {
      rr(q.x, q.y, q.w, q.h, 10, '#141110');
      txt('?', q.x + q.w / 2, q.y + q.h / 2, 28, 'rgba(255,240,210,.12)', 'center', 900);
    } else {
      const glow = type === 'target' ? .5 + .5 * Math.sin(S.t * 4) : 0;
      rr(q.x, q.y, q.w, q.h, 10, type === 'boss' ? '#3a1410' : '#2e1a14', type === 'target' ? `rgba(255,${120 + 80 * glow},90,1)` : type === 'boss' ? '#e2533d' : 'rgba(255,120,90,.3)', type === 'target' ? 3 : 2);
      // enemy machines sitting in the zone
      const n = type === 'boss' ? 1 : type === 'enemy' ? 2 : 3;
      for (let i = 0; i < n; i++) {
        const ex = q.x + 30 + i * 44 - (n === 1 ? -44 : n === 2 ? -22 : 0), ey = q.y + 66 + (i % 2) * 14;
        rr(ex - 18, ey - 18, 36, 36, 6, '#efe0cf', '#7a2e1e', 2);
        ctx.save(); ctx.translate(ex, ey + 2); ctx.scale(type === 'boss' ? -.9 : -.48, type === 'boss' ? .9 : .48); drawIcon({kind: ['gatling', 'forge', 'compressor'][i % 3], work: Math.max(0, Math.sin(S.t * 2 + i)), fire: 0, stack: [], lever: .5, spin: S.t}); ctx.restore();
      }
      if (type === 'boss') { txt('THE COLOSSUS', q.x + q.w / 2, q.y + 20, 11, '#ff8a73', 'center', 900); txt('FOUNDRY', q.x + q.w / 2, q.y + 34, 11, '#ff8a73', 'center', 900); }
      else if (name) fitTxt(name, q.x + q.w / 2, q.y + 18, 12, q.w - 14, '#ffd9b0', 'center', 900);
      if (type === 'nest' || type === 'target') tag(q.x + q.w / 2, q.y + q.h - 16, type === 'target' ? 'ATTACK ▶' : 'frontier', type === 'target' ? COL.gold : '#ffb0a0');
    }
  }));
  // your factory, spread over the claimed zones, wired with automatic belts
  const M = [[0, 0, 'forge', COL.mod], [0, 1, 'mint', COL.pool], [1, 0, 'sorter', COL.route], [1, 1, 'cannon', COL.weapon], [1, 2, 'gatling', COL.weapon], [2, 0, 'rocket', COL.weapon]];
  const pos = ([c, r]) => { const q = zoneRect(c, r); return [q.x + q.w / 2, q.y + q.h / 2 + 8]; };
  [[[0, 0], [1, 0]], [[0, 1], [1, 1]], [[1, 1], [2, 1]], [[0, 1], [0, 2]], [[1, 0], [1, 1]]].forEach(([a, b]) => { const [x0, y0] = pos(a), [x1, y1] = pos(b); beltLink(x0 + 22, y0, x1 - 22, y1, 'die', 2); });
  M.forEach(([r, c, art, col]) => { const [x, y] = pos([c, r]); miniChassis(x, y, art, col); });
  // wells
  const well = (x, y, col, label) => { circle(x, y, 13, '#1a1410'); ringStroke(x, y, 13, col, 3); circle(x, y, 6 + 2 * Math.sin(S.t * 3), 'rgba(255,200,120,.4)'); if (label) txt(label, x, y + 22, 9, col, 'center', 900, 3); };
  { const q = zoneRect(0, 0); well(q.x + 22, q.y + 22, '#e8c98a'); txt('HOME', q.x + q.w - 10, q.y + 16, 10, '#ffe7c4', 'right', 900); }
  { const q = zoneRect(2, 0); well(q.x + q.w - 22, q.y + q.h - 40, '#e2603d', 'loaded well'); }
  { const q = zoneRect(3, 1); well(q.x + 22, q.y + q.h - 42, '#7fe0c6', 'crate well'); }
  // side panel: the chosen target
  const x = 916, y = 50, w = 352, h = 424;
  rr(x, y, w, h, 16, '#3a2c22', COL.gold, 2);
  txt('NEXT FIGHT', x + 18, y + 24, 11, COL.gold, 'left', 900);
  txt('Hammer Works', x + 18, y + 48, 22, '#ffe7c4', 'left', 900);
  txt('3 enemy machines on the frontier', x + 18, y + 72, 12, '#d9b892', 'left', 700);
  [['Clear it to claim', '+1 zone: room for 2 machines'], ['Under it', 'a crate well (dice come pre-packed)'], ['Loot', 'a part: Twin Gears, Keen Edge or an Apprentice'], ['It fights with', 'Hammers that crack your front machine']].forEach(([a, b], i) => {
    txt(a.toUpperCase(), x + 18, y + 108 + i * 52, 10, '#cbb9a0', 'left', 900);
    wrapText(b, x + 18, y + 126 + i * 52, w - 36, 13, '#fff6e6', 1.3, 700, 2);
  });
  txt('Other frontiers: Smelter Nest (guards the loaded well), Rock Hive.', x + 18, y + 330, 11, '#cbb9a0', 'left', 700);
  txt('The Colossus Foundry waits at the far edge.', x + 18, y + 348, 11, '#ff8a73', 'left', 700);
  button(x + 18, y + 372, w - 36, 36, 'ATTACK THE HAMMER WORKS ▶', true, () => { view = 1; }, 13);
  // bottom: the run
  rr(0, 482, W, H - 482, 0, '#16120e');
  txt('YOUR RUN · zone 7 of 18 claimed', 18, 504, 13, '#ffe7c4', 'left', 900);
  wrapText('Like Factorio, your factory needs room to grow, and enemy machines hold the room. Each fight is at a frontier: clear the machines there and the zone (and whatever well is under it) is yours. Your factory carries over from fight to fight.', 18, 528, 560, 12, '#e6d6bf', 1.35, 600, 4);
  deckStrip(620, 496);
}
// the deck: components leave it, workers stay in it
function deckStrip(x, y) {
  rr(x, y, 648, 132, 14, '#2a221a', 'rgba(255,240,210,.15)', 1.5);
  txt('YOUR DECK · 16 cards', x + 16, y + 20, 13, '#ffe7c4', 'left', 900);
  const deck = ['w:stoker', 'w:stoker', 'w:gunner', 'w:mechanic', 'w:apprentice', 'c:twin', 'c:keen', 'c:heat', 'm', 'm', 'm', 'a', 'a', 'a', 'a', 'a'];
  deck.forEach((d, i) => {
    const cx = x + 30 + i * 37, cy = y + 66;
    rr(cx - 15, cy - 22, 30, 44, 5, d[0] === 'w' ? '#3a4a5a' : d[0] === 'c' ? '#5a4632' : d === 'm' ? '#f7f0e1' : '#4a3a2c', '#1b1611', 1.5);
    if (d[0] === 'w') workerFace(cx, cy - 2, d.slice(2), 10);
    else if (d[0] === 'c') compGem(cx, cy, d.slice(2), 10);
    else if (d === 'm') { rr(cx - 10, cy - 16, 20, 6, 2, COL.weapon); txt('M', cx, cy + 4, 12, '#2b2620', 'center', 900); }
    else txt('⚡', cx, cy, 13, '#ffd25e', 'center', 900);
  });
  txt('5 workers stay in the deck and cycle', x + 16, y + 108, 11, '#8cc2ff', 'left', 800);
  txt('· 3 components to install (they leave it)', x + 226, y + 108, 11, COL.gold, 'left', 800);
  txt('· 3 machines · 5 actions', x + 470, y + 108, 11, '#cbb9a0', 'left', 800);
}

// ============================================================ view 2: a fight at the frontier
const MINE = [
  {name: 'Crate Drill', art: 'grinder', col: '#8a6a44', rate: '24/s', fx: '', sockets: [{c: 'drill'}, {c: 'twin'}], out: true, in: false, hp: 1},
  {name: 'Forge', art: 'forge', col: COL.mod, rate: '24/s', fx: '+2', sockets: [{c: 'heat'}, {w: 'stoker', tired: 1}], hp: .8},
  {name: 'Cannon', art: 'cannon', col: COL.weapon, rate: '20/s', fx: '×1 dmg', sockets: [{c: 'launch'}, null], out: false, hp: .55, incoming: 'gunner'},
];
function viewFight() {
  bg();
  rr(8, 50, 612, 424, 16, '#2c241c');
  rr(660, 50, 612, 424, 16, '#2e1a14');
  txt('YOUR FACTORY · the zone next to the frontier', 24, 70, 11, '#cbb9a0', 'left', 900);
  txt('HAMMER WORKS', 1256, 70, 11, '#ff8a73', 'right', 900);
  const X = [104, 300, 506], Y = 250;
  beltLink(X[0] + 75 + 7, Y, X[1] - 75 - 7, Y, 'die', 3);
  beltLink(X[1] + 75 + 7, Y, X[2] - 75 - 7, Y, 'hot', 3);
  MINE.forEach((m, i) => chassis(X[i], Y, m, {glow: i === 2, openGlow: i === 2}));
  tag(X[1], Y - 104, 'Stoker stationed: ×2 · 1 shift left', '#7fe08a');
  // enemy machines
  const EX = [760, 920, 1080], E = [
    {name: 'Hammer', art: 'compressor', hp: .45, hpTxt: '18 / 40', intent: 'SLAM your Cannon', cracks: 2},
    {name: 'Stoker', art: 'forge', hp: .8, hpTxt: '24 / 30', intent: '+2 to the Hammer'},
    {name: 'Hatchery', art: 'grinder', hp: 1, hpTxt: '30 / 30', intent: 'junk into your belt'},
  ];
  E.forEach((e, i) => enemy(EX[i], 240 + (i === 1 ? -30 : i === 2 ? 30 : 0), e));
  // shots
  for (let k = 0; k < 3; k++) { const u = (S.t * .9 + k / 3) % 1; drawDie(lerp(590, 700, u), 250 - 40 * Math.sin(u * Math.PI), {v: 6}, u * 6, 1, 14); }
  { const u = (S.t * .7) % 1; circle(lerp(700, 600, u), 236 - 50 * Math.sin(u * Math.PI), 10, '#8a7a68'); }
  // the hand
  rr(0, 482, W, H - 482, 0, '#16120e');
  for (let k = 0; k < 3; k++) rr(18 + k * 2, 502 - k * 2, 64, 92, 8, '#5a4632', '#2a1d14', 2);
  txt('DECK', 52, 536, 11, '#ffe7c4', 'center', 900); txt('9', 52, 556, 18, '#ffe7c4', 'center', 900);
  txt('discard 4', 52, 612, 10, '#cbb9a0', 'center', 700);
  const hand = [
    {t: 'gap'},
    {t: 'w', k: 'mechanic', cost: 1},
    {t: 'w', k: 'stoker', cost: 1, dead: true},
    {t: 'c', k: 'keen', cost: 2},
    {t: 'a', name: 'Shift Change', text: 'discard your workers, draw that many', cost: 0},
  ];
  hand.forEach((c, i) => handCard(110 + i * 132, 494, c));
  tag(X[2] + 30, Y + 162, 'Gunner slides under the Cannon', COL.gold);
  rr(784, 494, 484, 134, 14, '#2a221a', 'rgba(255,240,210,.15)', 1.5);
  txt('MID-FIGHT: STAFF YOUR MACHINES', 800, 514, 13, '#ffe7c4', 'left', 900);
  wrapText('A worker card slides under the machine it works at and stays stationed there, taking an open socket, until its stamina runs out; then it goes to your discard. The Gunner makes the Cannon hit the Hammer before it slams. The second Stoker is a dead draw: no open socket left for it. Energy ⚡ 3 per turn pays for cards.', 800, 536, 452, 12, '#e6d6bf', 1.35, 600, 6);
  rr(472, 56, 140, 28, 8, '#1f1812'); txt('⚡ 3 energy · turn 2', 542, 70, 11, '#ffd25e', 'center', 900);
}
function handCard(x, y, c) {
  const w = 120, h = 136;
  if (c.t === 'gap') { ctx.setLineDash([6, 5]); rr(x, y, w, h, 12, null, 'rgba(255,210,94,.5)', 2); ctx.setLineDash([]); txt('played', x + w / 2, y + h / 2, 12, 'rgba(255,210,94,.7)', 'center', 900); return; }
  y -= c.lift || 0;
  ctx.globalAlpha = c.dead ? .45 : 1;
  const frame = c.t === 'w' ? '#3d8be0' : c.t === 'c' ? COL.gold : '#8a7a62';
  rr(x + 2, y + 4, w, h, 12, 'rgba(0,0,0,.45)');
  rr(x, y, w, h, 12, c.t === 'w' ? '#24303c' : c.t === 'c' ? '#2a221a' : '#3a2e24', frame, 2.5);
  txt(c.t === 'w' ? 'WORKER · temporary' : c.t === 'c' ? 'COMPONENT · permanent' : 'ACTION', x + w / 2, y + 14, 8.5, frame, 'center', 900);
  if (c.t === 'w') { workerFace(x + w / 2, y + 50, c.k, 22); fitTxt(WORK[c.k].name, x + w / 2, y + 88, 14, w - 14, '#fff6e6', 'center', 900); wrapText(WORK[c.k].text, x + 10, y + 106, w - 20, 9.5, '#c9d6e0', 1.25, 600, 2); }
  else if (c.t === 'c') { compGem(x + w / 2, y + 50, c.k, 22); fitTxt(COMP[c.k].name, x + w / 2, y + 88, 14, w - 14, '#ffe7c4', 'center', 900); wrapText(COMP[c.k].text + ' · leaves your deck', x + 10, y + 106, w - 20, 9.5, '#d9c8b0', 1.25, 600, 2); }
  else { txt('⚡', x + w / 2, y + 50, 30, '#ffd25e', 'center', 900); fitTxt(c.name, x + w / 2, y + 88, 14, w - 14, '#fff6e6', 'center', 900); wrapText(c.text, x + 10, y + 106, w - 20, 9.5, '#d9c8b0', 1.25, 600, 2); }
  circle(x + w - 14, y + 14, 10, '#ffd25e'); txt(String(c.cost), x + w - 14, y + 15, 11, '#2b2010', 'center', 900);
  ctx.globalAlpha = 1;
  if (c.dead) tag(x + w / 2, y + h / 2, 'no open socket', '#ff8a73');
}

// ============================================================ view 3: claiming the zone
function viewClaim() {
  bg();
  rr(8, 50, 612, 424, 16, '#2c241c');
  txt('HAMMER WORKS CLEARED · the zone is yours', 24, 74, 14, COL.gold, 'left', 900);
  // the old zone and the new one, with build pads
  rr(330, 96, 280, 360, 14, '#30281f', 'rgba(255,210,94,.6)', 2);
  txt('NEW ZONE', 470, 116, 11, COL.gold, 'center', 900);
  for (let i = 0; i < 2; i++) { ctx.setLineDash([6, 5]); rr(380 + i * 120, 150, 92, 110, 10, 'rgba(255,210,94,.06)', 'rgba(255,210,94,.5)', 2); ctx.setLineDash([]); txt('pad', 426 + i * 120, 205, 11, 'rgba(255,210,94,.7)', 'center', 900); }
  circle(470, 330, 24, '#1a1410'); ringStroke(470, 330, 24, '#7fe0c6', 3); circle(470, 330, 11 + 3 * Math.sin(S.t * 3), 'rgba(127,224,198,.35)');
  txt('crate well: dice come out packed ×10', 470, 372, 11, '#7fe0c6', 'center', 800);
  for (const [ox, oy, w, h, a] of [[400, 420, 34, 12, .3], [520, 410, 30, 14, -.4], [560, 430, 22, 16, .5]]) { ctx.save(); ctx.translate(ox, oy); ctx.rotate(a); rr(-w / 2, -h / 2, w, h, 3, '#6b5a4a', '#3a2c20', 1.5); ctx.restore(); }
  chassis(170, 270, MINE[2], {glow: true, openGlow: true});
  // the install-or-keep-open decision on the Cannon
  rr(36, 384, 280, 74, 12, '#1f1812', COL.gold, 1.5);
  txt('Install Keen Edge here?', 50, 402, 12, '#ffe7c4', 'left', 900);
  txt('permanent: ignores 4 armor · deck 16 → 15', 50, 422, 11, COL.gold, 'left', 700);
  txt('or keep the socket open for a Gunner', 50, 440, 11, '#8cc2ff', 'left', 700);
  // loot
  const x = 640, y = 50;
  rr(x, y, 628, 424, 16, '#3a2c22', '#a07c5a', 2);
  txt('LOOT FROM THE HAMMER WORKS · pick one', x + 18, y + 26, 13, '#ffe7c4', 'left', 900);
  const picks = [
    {t: 'c', k: 'twin', title: 'Twin Gears', text: 'Component. Install into any machine: throughput ×2. Leaves your deck.'},
    {t: 'w', k: 'apprentice', title: 'Apprentice', text: 'Worker. After 3 shifts on the same machine she graduates into a permanent component.'},
    {t: 'x', title: 'Large Chassis', text: 'A bigger machine: 4 sockets. Move your parts into it to merge two machines into one.'},
  ];
  picks.forEach((p, i) => {
    const px = x + 22 + i * 202, py = y + 52, w = 186, h = 250;
    rr(px + 2, py + 4, w, h, 14, 'rgba(0,0,0,.45)');
    rr(px, py, w, h, 14, p.t === 'w' ? '#24303c' : '#2a221a', i === 1 ? COL.gold : p.t === 'w' ? '#3d8be0' : '#a07c5a', i === 1 ? 4 : 2.5);
    if (p.t === 'c') compGem(px + w / 2, py + 76, p.k, 40);
    else if (p.t === 'w') workerFace(px + w / 2, py + 72, p.k, 38);
    else { rr(px + w / 2 - 50, py + 34, 100, 84, 10, '#efe4d2', '#5a4632', 3); for (let s = 0; s < 4; s++) { circle(px + w / 2 - 33 + s * 22, py + 98, 9, '#2b2620'); ctx.setLineDash([3, 3]); ringStroke(px + w / 2 - 33 + s * 22, py + 98, 7, 'rgba(255,240,210,.4)', 2); ctx.setLineDash([]); } }
    fitTxt(p.title, px + w / 2, py + 146, 18, w - 20, '#ffe7c4', 'center', 900);
    wrapText(p.text, px + 14, py + 172, w - 28, 12, '#d9c8b0', 1.35, 600, 5);
  });
  wrapText('Components make your deck smaller and your factory stronger for good. Workers keep sockets flexible but take up draws. The Apprentice does both, slowly.', x + 22, y + 330, 584, 13, '#e6d6bf', 1.4, 600, 3);
  button(x + 22, y + 378, 280, 32, 'Skip · +40 ⚙', false, () => {}, 12);
  button(x + 324, y + 378, 282, 32, 'Back to the territory ▶', true, () => { view = 0; }, 12);
  rr(0, 482, W, H - 482, 0, '#16120e');
  deckStrip(620, 496);
  txt('BETWEEN FIGHTS', 18, 504, 13, '#ffe7c4', 'left', 900);
  wrapText('Your factory stays as it is. Build on the new pads, install components into sockets, or move parts between machines to merge them into a bigger chassis.', 18, 528, 560, 12, '#e6d6bf', 1.35, 600, 4);
}

// ============================================================ hud and frame
function drawHud() {
  rr(0, 0, W, 44, 0, '#15110d'); line(0, 44, W, 44, 'rgba(255,240,210,.1)', 2);
  txt(['RUN 7 · THE TERRITORY', 'RUN 7 · FIGHT: THE HAMMER WORKS', 'RUN 7 · ZONE CLAIMED'][view], 16, 22, 15, '#ffd25e', 'left', 900);
  ['Territory', 'Frontier fight', 'Claim & loot'].forEach((l, k) => button(560 + k * 136, 8, 128, 28, l, k === view, () => { view = k; }, 11));
  txt('⚙ 214', 1260, 22, 15, COL.gold, 'right', 900);
}
function draw() { buttons.length = 0; [viewTerritory, viewFight, viewClaim][view](); drawHud(); }
cv.addEventListener('pointerdown', e => {
  const r = cv.getBoundingClientRect();
  const p = stageRotated ? {x: (e.clientY - r.top) * W / r.height, y: (r.right - e.clientX) * H / r.width} : {x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height};
  const b = buttons.find(bb => p.x >= bb.x && p.x <= bb.x + bb.w && p.y >= bb.y && p.y <= bb.y + bb.h);
  if (b) b.fn();
});
window.addEventListener('keydown', e => { if (/^[1-3]$/.test(e.key)) view = +e.key - 1; });
let last = performance.now();
function frame(now) { S.t += Math.min(.05, (now - last) / 1000); last = now; draw(); requestAnimationFrame(frame); }
requestAnimationFrame(frame);
window.__front = {S, setView: v => { view = v; }, draw};
