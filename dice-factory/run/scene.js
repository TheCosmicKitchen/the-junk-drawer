// The Diceon Sphere · Run: a mockup of one roguelike run (helpers shared with the duel mockup).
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

// ============================================================ The Diceon Sphere · Run: one map, one run, from a trickle to millions
// A mockup (no rules): the same random map at shift 1, shift 5 and shift 10, plus the payday draft between shifts.
// Machines are cards: you draw a hand each shift and spend gears to play them onto the map.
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
const GX = 16, GY = 56, T = 36, COLS = 26, ROWS = 11;
const tx = c => GX + c * T + T / 2, ty = r => GY + r * T + T / 2;
let view = +(new URLSearchParams(location.search).get('view') || 1) - 1;   // 0 shift 1 · 1 shift 5 · 2 shift 10 · 3 payday
const buttons = [];
function button(x, y, w, h, label, on, fn, size = 12, col = '#4a3a2c') {
  buttons.push({x, y, w, h, fn});
  rr(x, y, w, h, 9, on ? '#e0a214' : col, on ? '#ffe7a0' : 'rgba(255,240,210,.25)', 1.5);
  fitTxt(label, x + w / 2, y + h / 2 + 1, size, w - 10, on ? '#2b2010' : '#fff6e6', 'center', 900);
}
COL.drill = '#8a6a44';

// ============================================================ the map (the same in every shift)
const WELLS = [{c: 2, r: 2, name: 'd6 well', col: '#e8c98a'}, {c: 2, r: 7, name: 'loaded well', col: '#e2603d', note: 'more 6s'}, {c: 13, r: 9, name: 'junk well', col: '#8a8f98', note: 'spits slag'}];
const ROCKS = [[8, 5], [9, 5], [9, 4], [15, 4], [16, 4], [16, 5], [19, 7], [20, 7], [20, 8], [5, 10], [22, 9], [23, 9]];
function drawMap(shift) {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2a2119'); g.addColorStop(1, '#1b1611');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  rr(GX - 6, GY - 6, COLS * T + 12, ROWS * T + 12, 14, '#2c241c');
  for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
    rr(GX + c * T + 1, GY + r * T + 1, T - 2, T - 2, 4, (c + r) % 2 ? '#30281f' : '#2e261e');
  }
  // the front: weapons on the last column fire across it
  ctx.save(); ctx.beginPath(); ctx.rect(GX + 25 * T, GY, T, ROWS * T); ctx.clip();
  for (let i = -20; i < 40; i++) line(GX + 25 * T + i * 14, GY, GX + 25 * T + i * 14 + 60, GY + ROWS * T, 'rgba(242,183,5,.18)', 6);
  ctx.restore();
  txt('THE FRONT', GX + 25.5 * T, GY - 12 + 0, 9, '#f2b705', 'center', 900);
  for (const [c, r] of ROCKS) {
    const x = tx(c), y = ty(r);
    ctx.beginPath(); ctx.moveTo(x - 15, y + 12); ctx.lineTo(x - 12, y - 6); ctx.lineTo(x - 2, y - 14); ctx.lineTo(x + 10, y - 9); ctx.lineTo(x + 15, y + 4); ctx.lineTo(x + 8, y + 14); ctx.closePath();
    ctx.fillStyle = '#5a5048'; ctx.fill(); ctx.strokeStyle = '#3a322c'; ctx.lineWidth = 2; ctx.stroke();
  }
  for (const w of WELLS) {
    const x = tx(w.c), y = ty(w.r);
    circle(x, y, 17, '#1a1410'); ringStroke(x, y, 17, w.col, 3);
    const p = .5 + .5 * Math.sin(S.t * 3 + w.c);
    circle(x, y, 9 + p * 3, w.col === '#8a8f98' ? 'rgba(138,143,152,.5)' : `rgba(255,200,120,${.25 + .2 * p})`);
    const used = shift === 2 || (shift === 1 && w.c === 2) || (shift === 0 && w.r === 2);
    if (!used) { txt(w.name, x + 22, y - 10, 10, w.col, 'left', 900, 3); if (w.note) txt(w.note, x + 22, y + 4, 9, '#cbb9a0', 'left', 700, 3); }
  }
}

// ============================================================ machines and belts
// art for machines the ashcan doesn't have
function drawMachineArt(kind, s) {
  const t = S.t;
  switch (kind) {
    case 'drill': {
      rr(-14, -14, 28, 28, 5, '#6b5236');
      ctx.save(); ctx.rotate(t * 6);
      for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); tri(0, -12, -4, -3, 4, -3, '#c9d6da'); }
      ctx.restore(); circle(0, 0, 4, '#2b373c');
      return;
    }
    case 'packer': case 'pallet': case 'container': {
      const sq = 3 * Math.max(0, Math.sin(t * 4));
      rr(-15 + sq, -12, 6, 24, 2, '#59636a'); rr(9 - sq, -12, 6, 24, 2, '#59636a');
      const col = kind === 'packer' ? '#b07a44' : kind === 'pallet' ? '#8a5a2a' : '#6b767d';
      rr(-8, -8, 16, 16, 3, col, '#2b2620', 1.5);
      txt(kind === 'packer' ? '10' : kind === 'pallet' ? '100' : '1k', 0, 1, kind === 'packer' ? 8 : 7, '#fff6e6', 'center', 900);
      return;
    }
    case 'massdriver': case 'railgun': {
      ctx.save(); ctx.rotate(-.15);
      rr(-18, -6, 40, 12, 4, '#59636a', '#2b373c', 2);
      for (let i = 0; i < 4; i++) rr(-12 + i * 9, -9, 4, 18, 1, kind === 'railgun' ? '#3d8be0' : COL.gold);
      ctx.restore();
      circle(-12, 8, 8, '#2b373c');
      return;
    }
    case 'balancer':
      for (let i = 0; i < 3; i++) { line(-14, -10 + i * 10, 14, -10 + i * 10, '#1b6b59', 3); }
      line(-6, -10, 6, 10, '#2fae92', 3); line(-6, 10, 6, -10, '#2fae92', 3);
      return;
  }
  drawIcon({kind, work: Math.max(0, Math.sin(t * 3)), fire: Math.max(0, Math.sin(t * 4) - .5) * 2, load: [], mag: [], stack: [{v: 3}, {v: 5}], lever: .5 + .5 * Math.sin(t * 2), charges: 2, spin: t * 2, mode: 0, alt: 0, dir: 'D'});
}
const KIND = {
  drill: ['Drill', 'drill'], forge: ['Forge', 'mod'], cannon: ['Cannon', 'weapon'], packer: ['Packer', 'pool'], pallet: ['Pallet Press', 'pool'],
  container: ['Container Press', 'pool'], sorter: ['Sorter', 'route'], mint: ['Mint', 'pool'], grinder: ['Scrapper', 'junk'], compressor: ['Forge Bank', 'mod'],
  gatling: ['Artillery', 'weapon'], massdriver: ['Mass Driver', 'weapon'], railgun: ['Railgun', 'weapon'], balancer: ['Balancer', 'route'],
};
function machine(c, r, kind, o = {}) {
  const w = (o.w || 1) * T, h = (o.h || 1) * T, x = GX + c * T, y = GY + r * T, cat = KIND[kind][1];
  const col = COL[cat] || '#888888';
  rr(x + 2, y + 3, w - 2, h - 2, 6, 'rgba(0,0,0,.45)');
  rr(x + 1, y + 1, w - 2, h - 2, 6, TINT[cat] || '#e8dcc6', o.alert ? `rgba(255,90,74,${.7 + .3 * Math.sin(S.t * 8)})` : col, o.alert ? 3 : 2.5);
  ctx.save(); ctx.translate(x + w / 2, y + h / 2); const s = Math.min(w, h) / 46; ctx.scale(s, s); drawMachineArt(kind); ctx.restore();
  if (o.tier) { rr(x + w - 15, y + 2, 13, 11, 3, '#2b2620'); txt(['', 'I', 'II', 'III'][o.tier], x + w - 8.5, y + 8, 8, COL.gold, 'center', 900); }
  if (o.label) txt(o.label, x + w / 2, y + h + 8, 9, '#e6d6bf', 'center', 800, 3);
}
// a belt along a path of tiles; items ride it
function beltPath(path, items, o = {}) {
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = '#17120e'; ctx.lineWidth = o.wide ? 24 : 18;
  ctx.beginPath(); path.forEach(([c, r], i) => i ? ctx.lineTo(tx(c), ty(r)) : ctx.moveTo(tx(c), ty(r))); ctx.stroke();
  ctx.strokeStyle = o.wide ? 'rgba(242,183,5,.35)' : 'rgba(255,240,210,.12)'; ctx.lineWidth = 2; ctx.setLineDash([5, 9]); ctx.lineDashOffset = -S.t * (o.speed || 40);
  ctx.beginPath(); path.forEach(([c, r], i) => i ? ctx.lineTo(tx(c), ty(r)) : ctx.moveTo(tx(c), ty(r))); ctx.stroke();
  ctx.restore();
  if (!items) return;
  // positions along the path
  const segs = []; let len = 0;
  for (let i = 1; i < path.length; i++) { const a = path[i - 1], b = path[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); segs.push([a, b, l]); len += l; }
  for (let k = 0; k < items.n; k++) {
    let d = ((k / items.n + S.t * (items.speed || .05)) % 1) * len;
    if (items.stall) d = Math.min(d, len * .999);
    for (const [a, b, l] of segs) { if (d <= l) { const u = d / l; drawItem(tx(lerp(a[0], b[0], u)), ty(lerp(a[1], b[1], u)), items.kind, items.v ? items.v[k % items.v.length] : 6, items.face); break; } d -= l; }
  }
  if (o.rate) { const m = path[Math.floor(path.length / 2)]; tag(tx(m[0]), ty(m[1]) - 22, o.rate, o.rateCol); }
}
function drawItem(x, y, kind, v, face) {
  if (kind === 'die') { drawDie(x, y, {v, hot: face === 'hot'}, 0, 1, 15); return; }
  if (kind === 'slag') { drawDie(x, y, {v: 1, junk: 'slag'}, 0, 1, 14); return; }
  const band = face === 6 ? '#e2603d' : face === 'hot' ? '#ff7a2f' : face === 'lo' ? '#8cc2ff' : '#e8c98a';
  if (kind === 'crate') {
    rr(x - 9, y - 8, 18, 16, 2, '#b07a44', '#5a3a1a', 1.5);
    line(x - 9, y - 2, x + 9, y - 2, '#8a5a2a', 1); line(x - 9, y + 3, x + 9, y + 3, '#8a5a2a', 1);
    rr(x - 9, y - 8, 4, 16, 1, band);
  } else if (kind === 'pallet') {
    rr(x - 11, y + 4, 22, 4, 1, '#6b4a22');
    rr(x - 10, y - 8, 9, 11, 1, '#b07a44', '#5a3a1a', 1); rr(x + 1, y - 8, 9, 11, 1, '#b07a44', '#5a3a1a', 1);
    rr(x - 10, y - 10, 20, 3, 1, band);
  } else {
    rr(x - 13, y - 8, 26, 16, 2, '#6b767d', '#2b373c', 1.5);
    for (let i = 0; i < 5; i++) line(x - 9 + i * 5, y - 6, x - 9 + i * 5, y + 6, '#59636a', 1.5);
    rr(x - 13, y - 8, 26, 4, 1, band);
  }
}
function tag(x, y, s, col = '#fff6e6', bg = 'rgba(20,14,8,.88)') {
  ctx.font = '900 10px system-ui,sans-serif';
  const w = ctx.measureText(s).width + 12;
  rr(x - w / 2, y - 9, w, 18, 9, bg, col, 1.2);
  txt(s, x, y + .5, 10, col, 'center', 900);
}
// shots leaving the front for the foe panel
function shots(rows, kind, n = 2) {
  rows.forEach((r, ri) => {
    for (let k = 0; k < n; k++) {
      const u = (S.t * .9 + k / n + ri * .37) % 1, x0 = GX + 25 * T, y0 = ty(r), x1 = 1000, y1 = 230;
      const x = lerp(x0, x1, u), y = lerp(y0, y1, u) - 60 * 4 * u * (1 - u);
      drawItem(x, y, kind, 6, 6);
    }
  });
}

// ============================================================ shift 1: a trickle
function shift1() {
  drawMap(0);
  machine(2, 2, 'drill', {tier: 1, label: 'Drill'});
  beltPath([[3, 2], [9, 2]], {kind: 'die', n: 3, speed: .07, v: [4, 2, 5]}, {rate: '1 die / s'});
  machine(10, 2, 'forge', {label: 'Forge'});
  beltPath([[11, 2], [24, 2]], {kind: 'die', n: 4, speed: .05, v: [6, 4, 7], face: 'hot'});
  machine(24, 2, 'cannon', {label: 'Cannon'});
  shots([2], 'die', 1);
}
// ============================================================ shift 5: crates, a bottleneck, the factory refactored
function shift5() {
  drawMap(1);
  machine(2, 2, 'drill', {tier: 2}); machine(2, 7, 'drill', {tier: 2});
  // line A: packed into crates, then a forge bank that can't keep up
  beltPath([[3, 2], [6, 2]], {kind: 'die', n: 5, speed: .12}, {});
  machine(7, 2, 'packer', {label: 'Packer ×10'});
  beltPath([[8, 2], [11, 2]], {kind: 'crate', n: 4, speed: .0, stall: true, face: 'hot'}, {});
  for (let i = 0; i < 3; i++) drawItem(tx(10.6) - i * 3, ty(2) - 10 - i * 9, 'crate', 6, 'hot');
  machine(12, 2, 'compressor', {alert: true, tier: 1});
  tag(tx(12), ty(2) - 30, 'BOTTLENECK 6 in · 4 out', '#ff8a73');
  beltPath([[13, 2], [23, 2]], {kind: 'crate', n: 5, speed: .06, face: 'hot'}, {rate: '4 crates/s = 40 dice/s'});
  machine(24, 2, 'gatling', {label: 'Artillery'});
  // line B: the loaded well, sorted: 4–6 packed for the cannon, 1–3 minted into gears
  beltPath([[3, 7], [6, 7]], {kind: 'die', n: 5, speed: .12, v: [6, 2, 6, 5, 1]}, {});
  machine(7, 7, 'sorter', {label: 'Sorter'});
  beltPath([[8, 7], [11, 7]], {kind: 'die', n: 4, speed: .1, v: [6, 5, 6, 4]}, {});
  machine(12, 7, 'packer', {});
  beltPath([[13, 7], [18, 7], [18, 6], [23, 6]], {kind: 'crate', n: 6, speed: .05, face: 6}, {rate: '3 crates/s of 4–6'});
  machine(24, 6, 'cannon', {label: 'Cannon'});
  beltPath([[7, 8], [7, 9], [10, 9]], {kind: 'die', n: 3, speed: .1, v: [1, 2, 3]}, {});
  machine(11, 9, 'mint', {label: 'Mint +⚙'});
  // the junk well, unused, piling slag
  for (let i = 0; i < 4; i++) drawItem(tx(14) + (i % 2) * 10 - 4, ty(9) + Math.floor(i / 2) * 10 - 6, 'slag');
  tag(tx(14.5), ty(9) - 26, 'slag piling up', '#c9cdd1');
  shots([2, 6], 'crate', 2);
}
// ============================================================ shift 10: containers, everything rebuilt
function shift10() {
  drawMap(2);
  machine(2, 2, 'drill', {tier: 3}); machine(2, 7, 'drill', {tier: 3}); machine(13, 9, 'drill', {tier: 3});
  // line A: dice → crates → pallets → containers → mass driver
  beltPath([[3, 2], [3, 2.01]], null);
  machine(3, 2, 'packer', {});
  beltPath([[4, 2], [7, 2]], {kind: 'crate', n: 5, speed: .14, face: 'hot'}, {wide: true});
  machine(8, 1, 'forge', {}); machine(8, 2, 'forge', {}); machine(8, 3, 'forge', {});
  beltPath([[9, 2], [11, 2]], {kind: 'crate', n: 4, speed: .14, face: 'hot'}, {wide: true});
  machine(12, 2, 'pallet', {});
  beltPath([[13, 2], [14, 2]], {kind: 'pallet', n: 2, speed: .12, face: 'hot'}, {wide: true});
  machine(15, 1, 'container', {w: 2, h: 2, label: 'Container Press ×1k'});
  beltPath([[17, 2], [22, 2]], {kind: 'container', n: 5, speed: .1, face: 'hot'}, {wide: true, rate: '9 containers/s = 9k dice/s', rateCol: COL.gold});
  machine(23, 1, 'massdriver', {w: 2, h: 3, label: 'Mass Driver'});
  // line B: sort the loaded well, keep only 6s, balance across two presses
  machine(3, 7, 'sorter', {});
  beltPath([[4, 7], [5, 7]], {kind: 'die', n: 3, speed: .2, v: [6]}, {wide: true});
  machine(6, 6, 'balancer', {h: 3});
  beltPath([[7, 6], [10, 6]], {kind: 'crate', n: 4, speed: .14, face: 6}, {wide: true});
  beltPath([[7, 8], [10, 8]], {kind: 'crate', n: 4, speed: .14, face: 6}, {wide: true});
  machine(11, 6, 'pallet', {}); machine(11, 8, 'pallet', {});
  beltPath([[12, 6], [17, 6], [18, 5], [22, 5]], {kind: 'pallet', n: 6, speed: .1, face: 6}, {wide: true, rate: 'pure 6s · 2.4k/s', rateCol: '#ff8a73'});
  beltPath([[12, 8], [17, 8], [18, 6], [18, 6.01]], {kind: 'pallet', n: 4, speed: .1, face: 6}, {wide: true});
  machine(23, 5, 'railgun', {w: 2, h: 2, label: 'Railgun (6s only)'});
  // line C: the junk well now feeds the economy
  machine(14, 9, 'grinder', {});
  beltPath([[15, 9], [18, 9]], {kind: 'crate', n: 3, speed: .1, face: 'lo'}, {});
  machine(19, 9, 'mint', {label: 'Mint Bank +⚙'});
  shots([2, 3, 5, 6], 'container', 2);
}

// ============================================================ the side panel: this shift's threat
const THREAT = [
  {foe: 'Scrap Golem', kind: 'shift 1', need: 20, done: 14, unit: 'damage', note: 'Anything that hits works.'},
  {foe: 'The Foundry', kind: 'elite · shift 5', need: 20000, done: 12600, unit: 'damage', note: 'Armor 6: only 6s and up get through. It bombs one machine a shift.'},
  {foe: 'The Rust Colossus', kind: 'BOSS · shift 10', need: 2000000, done: 1360000, unit: 'damage', note: 'Armor 12 and three phases. Only forged containers and pure 6s matter.'},
];
const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(n >= 1e4 ? 1 : 2) + 'k' : String(n);
function drawThreat(i) {
  const th = THREAT[i], x = 962, y = 50, w = 306, h = 420;
  rr(x, y, w, h, 16, '#3a2c22', i === 2 ? '#e2533d' : '#a07c5a', i === 2 ? 3 : 2);
  txt(th.kind.toUpperCase(), x + w / 2, y + 20, 11, i === 2 ? '#ff8a73' : '#d9b892', 'center', 900);
  txt(th.foe, x + w / 2, y + 42, 18, '#ffe7c4', 'center', 900);
  // the foe
  rr(x + 14, y + 58, w - 28, 140, 12, '#1f1812');
  ctx.save(); ctx.beginPath(); ctx.roundRect(x + 14, y + 58, w - 28, 140, 12); ctx.clip();
  const s = [.45, .62, .8][i];
  ctx.translate(x + w / 2, y + 150); ctx.scale(s, s);
  const body = ['#8a7a68', '#7b858c', '#9a6a48'][i], dark = ['#4a3a2c', '#2b373c', '#4a3424'][i];
  rr(-80, -60, 160, 130, 30, body, dark, 5); rr(-46, -110, 92, 54, 16, body, dark, 5);
  circle(-16, -84, 13, '#2a1d14'); circle(-18, -84, 9 + Math.sin(S.t * 4), i === 2 ? '#ff4a3a' : COL.gold);
  rr(-120, -50, 36, 110, 14, body, dark, 4); rr(84, -50, 36, 110, 14, body, dark, 4);
  if (i >= 1) for (const [px2, py] of [[-64, -40], [4, -40], [-64, 10], [4, 10]]) rr(px2, py, 60, 40, 6, '#6b767d', '#2b373c', 3);
  ctx.restore();
  // the demand this shift
  txt('THIS SHIFT NEEDS', x + 18, y + 220, 11, '#d9b892', 'left', 900);
  txt(`${fmt(th.need)} ${th.unit}`, x + 18, y + 246, 26, '#fff6e6', 'left', 900);
  rr(x + 18, y + 266, w - 36, 18, 9, 'rgba(0,0,0,.45)');
  rr(x + 18, y + 266, (w - 36) * (th.done / th.need), 18, 9, '#d94c35');
  txt(`${fmt(th.done)} so far`, x + w / 2, y + 275, 11, '#fff', 'center', 900, 3);
  wrapText(th.note, x + 18, y + 306, w - 36, 12, '#e6d6bf', 1.35, 600, 4);
  // the curve: demand grows ×10 every few shifts
  const cx = x + 18, cy = y + 404, cw = w - 36;
  txt('DEMAND BY SHIFT', cx, cy - 34, 9, '#cbb9a0', 'left', 900);
  for (let k = 0; k < 12; k++) {
    const hh = 4 + k * 2.4, cur = [0, 4, 9][i] === k;
    rr(cx + k * (cw / 12) + 2, cy - hh, cw / 12 - 4, hh, 2, cur ? COL.gold : k === 11 || k === 9 ? '#e2533d' : k === 4 ? '#a07c5a' : '#5a4a3a');
  }
}

// ============================================================ hud, hand, deck
const HANDS = [
  [['Drill', 'drill', 3, '1×1 · 1 die/s'], ['Forge', 'forge', 5, '+2 pips'], ['Cannon', 'cannon', 6, 'pips dmg'], ['Mint', 'mint', 4, 'dice → ⚙'], ['Sorter', 'sorter', 3, 'hi / lo']],
  [['Packer', 'packer', 12, '10 dice → crate'], ['Forge Bank', 'compressor', 20, 'forges crates'], ['Artillery', 'gatling', 24, 'fires crates'], ['Balancer', 'balancer', 8, 'evens 3 belts'], ['Drill II', 'drill', 18, '4 dice/s'], ['Scrapper', 'grinder', 10, 'slag → ⚙']],
  [['Container Press', 'container', 400, '2×2 · ×1000'], ['Railgun', 'railgun', 650, '2×2 · 6s only ×3'], ['Drill III', 'drill', 240, '20 dice/s'], ['Overclock', 'forge', 120, 'one machine ×2'], ['Pallet Press', 'pallet', 90, '10 crates → pallet']],
];
const GEARS = [9, 146, 3840], SHIFT = [1, 5, 10];
function drawHud(i) {
  rr(0, 0, W, 44, 0, '#15110d'); line(0, 44, W, 44, 'rgba(255,240,210,.1)', 2);
  txt('RUN 7 · seed 4417', 16, 14, 11, '#cbb9a0', 'left', 800);
  txt(i === 3 ? 'PAYDAY · after shift 5' : `SHIFT ${SHIFT[i]} of 12`, 16, 32, 16, '#ffd25e', 'left', 900);
  // the shift track
  for (let k = 0; k < 12; k++) {
    const x = 220 + k * 30, cur = SHIFT[Math.min(i, 2)] === k + 1, done = k + 1 < (i === 3 ? 6 : SHIFT[i]);
    const boss = k === 11 || k === 9, elite = k === 4 || k === 7;
    circle(x, 22, cur ? 11 : 9, done ? '#5fae6a' : cur ? COL.gold : boss ? '#7a2e1e' : elite ? '#5a4632' : '#3a3028');
    txt(boss ? '☠' : elite ? '!' : String(k + 1), x, 23, boss ? 11 : 9, done || cur ? '#1b1611' : '#cbb9a0', 'center', 900);
  }
  txt(`⚙ ${(i === 3 ? GEARS[1] + 180 : GEARS[i]).toLocaleString()}`, 606, 22, 18, COL.gold, 'left', 900);
  txt('gears to play cards', 606, 38, 9, '#cbb9a0', 'left', 700);
  ['Shift 1', 'Shift 5', 'Shift 10', 'Payday'].forEach((l, k) => button(780 + k * 92, 8, 86, 28, l, k === view, () => { view = k; }, 11));
  button(1158, 8, 110, 28, 'RUN SHIFT ▶', false, () => {}, 12, '#2fae92');
}
function handCard(x, y, w, h, name, kind, cost, sub, afford = true, big = false) {
  const cat = KIND[kind] ? KIND[kind][1] : 'pool', col = COL[cat] || '#888888';
  rr(x + 2, y + 4, w, h, 10, 'rgba(0,0,0,.45)');
  rr(x, y, w, h, 10, COL.card, mix(col, '#2b2620', .35), 2.5);
  rr(x + 4, y + 4, w - 8, big ? 26 : 18, 6, col);
  fitTxt(name, x + w / 2, y + (big ? 17 : 13), big ? 16 : 11, w - 14, '#fff', 'center', 900);
  const ah = big ? 120 : 46;
  rr(x + 6, y + (big ? 34 : 26), w - 12, ah, 6, TINT[cat] || '#eee');
  ctx.save(); ctx.translate(x + w / 2, y + (big ? 34 : 26) + ah / 2); ctx.scale(big ? 2.2 : .9, big ? 2.2 : .9); drawMachineArt(kind); ctx.restore();
  if (big) wrapText(sub, x + 12, y + 172, w - 24, 13, '#3d362e', 1.35, 600, 5);
  else fitTxt(sub, x + w / 2, y + 84, 10, w - 12, '#4a3f33', 'center', 700);
  circle(x + w - 15, y + h - 15, big ? 16 : 12, afford ? '#e0a214' : '#7a5a40');
  txt(String(cost), x + w - 15, y + h - 14, big ? 13 : cost >= 100 ? 9 : 11, '#2b2010', 'center', 900);
}
function drawHand(i) {
  rr(0, 476, W, H - 476, 0, '#16120e');
  // deck and discard
  for (let k = 0; k < 3; k++) rr(18 + k * 2, 500 - k * 2, 72, 100, 8, '#5a4632', '#2a1d14', 2);
  txt('DECK', 56, 540, 12, '#ffe7c4', 'center', 900); txt(String([8, 14, 22][i]), 56, 562, 18, '#ffe7c4', 'center', 900);
  txt('draw 5 a shift', 56, 616, 9, '#cbb9a0', 'center', 700);
  const hand = HANDS[i];
  hand.forEach(([n, k, c, s], j) => handCard(114 + j * 128, 492, 118, 134, n, k, c, s, c <= GEARS[i]));
  txt('YOUR HAND · machines are cards: spend gears to place one on the map. Belts are free.', 114, 484, 10, '#cbb9a0', 'left', 700);
  // what this shift is about
  const notes = [
    ['A trickle', 'One drill, one forge, one cannon. Every die is a die.'],
    ['Crates and a bottleneck', 'Dice are packed ×10. The Forge Bank can’t keep up: refactor or draft a faster one.'],
    ['Containers and pure 6s', 'The same map, rebuilt: three wells, ×1000 containers, a sorted line of 6s for the armor.'],
  ][i];
  rr(904, 492, 364, 134, 14, '#2a221a', 'rgba(255,240,210,.15)', 1.5);
  txt(notes[0].toUpperCase(), 920, 512, 13, '#ffe7c4', 'left', 900);
  wrapText(notes[1], 920, 534, 332, 13, '#e6d6bf', 1.35, 600, 5);
}

// ============================================================ payday: the draft between shifts
function drawPayday() {
  shift5();
  drawThreat(1);
  drawHand(1);
  ctx.fillStyle = 'rgba(12,9,6,.84)'; ctx.fillRect(0, 44, W, H - 44);
  txt('PAYDAY', W / 2, 92, 34, COL.gold, 'center', 900, 4);
  txt('Shift 5 cleared · The Foundry is down · +180 ⚙ · the factory stays as you left it', W / 2, 124, 14, '#e6d6bf', 'center', 700);
  txt('PICK ONE BLUEPRINT FOR YOUR DECK', W / 2, 160, 12, '#cbb9a0', 'center', 900);
  const picks = [
    ['Pallet Press', 'pallet', 90, 'Packs 10 crates into a pallet (×100 dice). Pallets ride the same belts at 10× the dice.'],
    ['Overclock', 'forge', 120, 'Play on a machine: it runs twice as fast for the rest of the run, but jams on 1s.'],
    ['Loaded Drill', 'drill', 60, 'A drill that turns its well’s 1s into 6s, at half the rate. Pure 6s for armor.'],
  ];
  picks.forEach(([n, k, c, s], j) => {
    const x = 250 + j * 270, y = 180 + (j === 1 ? -6 : 0);
    handCard(x, y, 240, 290, n, k, c, s, true, true);
    if (j === 1) { rr(x - 4, y - 4, 248, 298, 14, null, COL.gold, 3); }
  });
  // event and skip
  rr(250, 494, 520, 64, 12, '#3a1a14', '#e2533d', 2);
  txt('EVENT · Rust storm', 266, 514, 13, '#ff8a73', 'left', 900);
  txt('Next shift your belts run at 70%. Pay 60 ⚙ to shelter them.', 266, 538, 12, '#e6d6bf', 'left', 600);
  button(790, 494, 240, 30, 'Skip the blueprint · +50 ⚙', false, () => {}, 12);
  button(790, 530, 240, 28, 'Remove a card from your deck', false, () => {}, 12);
}

// ============================================================ frame
function draw() {
  buttons.length = 0;
  if (view === 3) { drawPayday(); drawHud(3); return; }
  [shift1, shift5, shift10][view]();
  drawThreat(view);
  drawHand(view);
  drawHud(view);
}
cv.addEventListener('pointerdown', e => {
  const r = cv.getBoundingClientRect();
  const p = stageRotated ? {x: (e.clientY - r.top) * W / r.height, y: (r.right - e.clientX) * H / r.width} : {x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height};
  const b = buttons.find(bb => p.x >= bb.x && p.x <= bb.x + bb.w && p.y >= bb.y && p.y <= bb.y + bb.h);
  if (b) b.fn();
});
window.addEventListener('keydown', e => { if (/^[1-4]$/.test(e.key)) view = +e.key - 1; });
let last = performance.now();
function frame(now) {
  S.t += Math.min(.05, (now - last) / 1000); last = now;
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__run = {S, setView: v => { view = v; }, draw};
