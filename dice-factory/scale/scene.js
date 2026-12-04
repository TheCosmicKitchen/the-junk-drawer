// The Diceon Sphere · Scale: a mockup of three zoom levels (helpers shared with the duel mockup).
// The drawing helpers and machine art are the game's own (rows/view.js).
const W = 1280, H = 640;
const cv = document.getElementById('c');
let ctx = cv.getContext('2d');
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

// ============================================================ The Diceon Sphere · Scale: a mockup of three zoom levels
// Act 1 the Workshop (single dice) → Act 2 the Plant (workshops become cards, crates of dice)
// → Act 3 the Industry (plants become cards, rivers of dice shaped as distributions).
// A batch of dice is six face counts, so the same cards work at every size.
let act = +(new URLSearchParams(location.search).get('act') || 1) - 1;
let trans = null;                       // {t, snap, to: rect}
const snaps = [null, null, null];
const buttons = [];

const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 1 : 2) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(n >= 1e4 ? 1 : 2) + 'k' : String(Math.round(n));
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
const FACE_COL = ['#d9cbb4', '#e8c98a', '#f0b45a', '#ef8f4a', '#e2603d', '#c8402e'];

function button(x, y, w, h, label, on, fn, size = 12) {
  buttons.push({x, y, w, h, fn});
  rr(x, y, w, h, 9, on ? '#e0a214' : '#4a3a2c', on ? '#ffe7a0' : 'rgba(255,240,210,.25)', 1.5);
  fitTxt(label, x + w / 2, y + h / 2 + 1, size, w - 10, on ? '#2b2010' : '#fff6e6', 'center', 900);
}
// a histogram of face counts
function drawHist(x, y, w, h, counts, o = {}) {
  const max = Math.max(...counts, 1), n = counts.length, bw = w / n;
  if (o.back) rr(x - 4, y - 4, w + 8, h + 8, 6, o.back);
  counts.forEach((c, i) => {
    const bh = Math.max(1, (c / max) * h), lit = o.threshold === undefined || i + (o.base || 1) >= o.threshold;
    const col = o.cols ? o.cols[i % o.cols.length] : FACE_COL[Math.min(5, i)];
    rr(x + i * bw + 1, y + h - bh, bw - 2, bh, Math.min(3, bw / 3), lit ? col : 'rgba(160,150,140,.35)');
  });
  if (o.threshold !== undefined) {
    const tx = x + (o.threshold - (o.base || 1)) * bw;
    ctx.setLineDash([4, 4]); line(tx, y - 8, tx, y + h + 4, '#8cc2ff', 2); ctx.setLineDash([]);
  }
}
// a crate of dice: one die with a count badge and its face mix
function drawCrate(x, y, count, counts, size = 24) {
  const mode = counts.indexOf(Math.max(...counts)) + 1;
  rr(x - size / 2 - 3, y - size / 2 + 2, size + 6, size + 4, 5, 'rgba(0,0,0,.3)');
  drawDie(x - 3, y - 3, {v: mode}, 0, 1, size * .85);
  drawDie(x + 2, y + 1, {v: mode}, 0, 1, size * .85);
  const label = '×' + fmt(count);
  ctx.font = '900 10px system-ui,sans-serif'; const bw = ctx.measureText(label).width + 8;
  rr(x + size / 2 - 8, y - size / 2 - 10, bw, 15, 7, '#e0a214', '#2b2010', 1);
  txt(label, x + size / 2 - 8 + bw / 2, y - size / 2 - 2, 10, '#2b2010', 'center', 900);
  drawHist(x - 13, y + size / 2 + 5, 26, 7, counts);
}
// a machine card
function card(x, y, w, h, title, cat, icon, o = {}) {
  const col = COL[cat] || '#888888';
  rr(x + 2, y + 4, w, h, 10, 'rgba(0,0,0,.45)');
  rr(x, y, w, h, 10, o.hot ? '#fff1ea' : COL.card, o.alert ? '#ff5a4a' : mix(col, '#2b2620', .35), o.alert ? 3.5 : 2.5);
  rr(x + 4, y + 4, w - 8, 20, 6, col);
  fitTxt(title, x + w / 2, y + 14, 12, w - 14, '#fff', 'center', 900);
  const artH = o.artH ?? Math.min(54, h - 60);
  rr(x + 6, y + 28, w - 12, artH, 6, TINT[cat] || '#eee');
  if (typeof icon === 'function') icon(x + 6, y + 28, w - 12, artH);
  else if (icon) { ctx.save(); ctx.translate(x + w / 2, y + 28 + artH / 2); ctx.scale(o.iconScale || .95, o.iconScale || .95); drawIcon({kind: icon, work: Math.max(0, Math.sin(S.t * 3 + x)), fire: 0, load: [], mag: [], stack: [], lever: .5 + .5 * Math.sin(S.t * 2), charges: 2, spin: S.t * 2, mode: 0, alt: 0, dir: 'D'}); ctx.restore(); }
  if (o.stars) txt('★'.repeat(o.stars), x + 8, y + h - 12, 10, '#c58c00', 'left', 900);
  if (o.foot) fitTxt(o.foot, x + w - 8, y + h - 12, 11, w - 50, o.footCol || '#4a3f33', 'right', 900);
}
// a snapshot of an earlier act, shrunk into a card's art panel
function miniScene(a) {
  return (x, y, w, h) => {
    if (!snaps[a]) return;
    ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, h, 6); ctx.clip();
    const s = Math.max(w / W, h / (H - 100));
    ctx.drawImage(snaps[a], 0, 50, W, H - 100, x + w / 2 - W * s / 2, y + h / 2 - (H - 100) * s / 2, W * s, (H - 100) * s);
    ctx.restore();
  };
}
function belt(x0, y0, x1, y1, w = 18, col = '#1c1712', speed = 40) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,240,210,.1)'; ctx.lineWidth = 2; ctx.setLineDash([6, 10]); ctx.lineDashOffset = -S.t * speed;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  ctx.restore();
}
function along(x0, y0, x1, y1, k) { return {x: lerp(x0, x1, k), y: lerp(y0, y1, k)}; }

// ============================================================ ACT 1 · the Workshop: every die is a die
function drawAct1() {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2a2119'); g.addColorStop(1, '#1b1611');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  rr(12, 58, 900, 516, 18, '#2c241c');
  const LY1 = [150, 316, 482], CX = [330, 490, 650, 810];
  // the Works
  rr(24, 70, 140, 492, 16, '#5a4632', '#2a1d14', 3);
  txt('THE WORKS', 94, 92, 13, '#ffe7c4', 'center', 900);
  ['#3a1f1c', '#3a3014', '#1c2a3a'].forEach((c, l) => {
    const y = LY1[l];
    rr(176, y - 72, 724, 144, 14, c);
    rr(36, y - 30, 116, 60, 10, '#2a1d14');
    for (let i = 0; i < 3; i++) circle(64 + i * 30, y + 6 - Math.abs(Math.sin(S.t * 6 + i + l)) * 5, 7, i % 2 ? '#ffd04a' : COL.ember);
    belt(190, y + 38, 890, y + 38, 26, '#1c1712', 50);
  });
  const lanes = [['forge', 'sorter', null, 'cannon'], [null, 'doubler', null, 'pult'], [null, null, 'bulwark', null]];
  const names = {forge: ['Forge', 'mod'], sorter: ['Hi / Lo', 'route'], cannon: ['Cannon', 'weapon'], doubler: ['Doubler', 'mod'], pult: ['Pult', 'weapon'], bulwark: ['Bulwark', 'defense']};
  lanes.forEach((row, l) => row.forEach((k, i) => {
    const x = CX[i] - 56, y = LY1[l] - 62;
    if (!k) { ctx.setLineDash([6, 5]); rr(x, y, 112, 124, 10, 'rgba(0,0,0,.18)', 'rgba(255,240,210,.16)', 2); ctx.setLineDash([]); return; }
    card(x, y, 112, 124, names[k][0], names[k][1], k, {stars: 1 + (i % 3), artH: 58});
    rr(x + 2, LY1[l] + 26, 108, 26, 6, 'rgba(43,38,32,.85)');
  }));
  // single dice riding the belts
  const dice = [[0, 0, 4], [0, .35, 6], [1, .15, 2], [1, .55, 5], [2, .3, 3], [2, .7, 1]];
  dice.forEach(([l, off, v], i) => {
    const k = (off + S.t * .05) % 1, x = 200 + k * 680;
    drawDie(x, LY1[l] + 38, {v, hot: l === 0 && k > .25}, Math.sin(S.t * 3 + i) * .05, 1, 26);
  });
  // the feeder and the foe
  rr(926, 58, 342, 250, 18, '#3a2c22', '#a07c5a', 2);
  txt('THE FEEDER', 946, 84, 14, '#ffe7c4', 'left', 900);
  [6, 5, 4, 3, 2, 1].forEach((v, i) => drawDie(962 + (i % 3) * 64, 140 + Math.floor(i / 3) * 66, {v}, 0, 1, 40, i === 0 ? 'rgba(127,224,138,.45)' : null));
  txt('6 dice a turn', 1097, 274, 22, '#fff6e6', 'center', 900);
  rr(926, 322, 342, 252, 18, '#3a2c22', '#a07c5a', 2);
  txt('THE RUST COLOSSUS', 1097, 348, 15, '#ffe7c4', 'center', 900);
  rr(950, 364, 294, 16, 8, 'rgba(0,0,0,.45)'); rr(950, 364, 294 * .7, 16, 8, '#d94c35');
  txt('112 / 160', 1097, 372, 11, '#fff', 'center', 900, 3);
  ctx.save(); ctx.translate(1097, 470); ctx.scale(.75, .75);
  rr(-80, -40, 160, 110, 30, '#9a6a48', '#4a3424', 4); rr(-46, -80, 92, 50, 16, '#9a6a48', '#4a3424', 4);
  circle(-16, -56, 12, '#2a1d14'); circle(-18, -56, 8 + Math.sin(S.t * 4), COL.gold);
  ctx.restore();
}
const ACT1_CAPTION = 'Every die is a die. You read faces, flip sorters and hope for a 6. Luck rules.';

// ============================================================ ACT 2 · the Plant: workshops become cards, dice come in crates
const H_IN = [21, 19, 20, 22, 18, 20], H_HI = [0, 0, 0, 22, 18, 20], H_LO = [21, 19, 20, 0, 0, 0], H_FORGED = [0, 0, 0, 0, 0, 22, 18, 20];
function drawAct2() {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#24201b'); g.addColorStop(1, '#17130f');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  rr(12, 58, 930, 516, 18, '#28221c');
  // grid floor
  ctx.strokeStyle = 'rgba(255,240,210,.04)'; ctx.lineWidth = 1;
  for (let x = 12; x < 942; x += 30) { ctx.beginPath(); ctx.moveTo(x, 58); ctx.lineTo(x, 574); ctx.stroke(); }
  // three workshops (each is your whole Act 1 factory)
  const WY = [78, 236, 394];
  WY.forEach((y, i) => {
    card(28, y, 196, 150, 'WORKSHOP', 'pool', miniScene(0), {artH: 92, stars: 4 - i, foot: '×40 / turn', footCol: '#7a5404'});
    belt(226, y + 75, 300, 316, 20, '#1c1712', 60);
  });
  // the main line
  belt(300, 316, 380, 316, 30, '#1c1712', 60);
  // batch sorter splits the histogram
  card(380, 236, 150, 160, 'BATCH SORTER', 'route', (x, y, w, h) => {
    drawHist(x + 12, y + 8, w - 24, h - 26, H_IN);
    ctx.setLineDash([3, 3]); line(x + w / 2, y + 2, x + w / 2, y + h - 12, '#1b6b59', 2); ctx.setLineDash([]);
    txt('1–3', x + w / 4, y + h - 6, 10, '#1b6b59', 'center', 900); txt('4–6', x + w * 3 / 4, y + h - 6, 10, '#1b6b59', 'center', 900);
  }, {artH: 96, stars: 2, foot: '120 in'});
  // upper branch: 4–6 → forge bank (the bottleneck) → artillery
  belt(530, 280, 600, 180, 26, '#1c1712', 70); belt(600, 180, 620, 180, 26);
  card(620, 104, 150, 150, 'FORGE BANK', 'mod', 'forge', {artH: 70, iconScale: 1.3, stars: 2, foot: '+2 to all', alert: true});
  // throughput meter
  rr(620, 262, 150, 30, 8, '#3a1a14', '#ff5a4a', 2);
  rr(626, 268, 138 * 1, 18, 5, 'rgba(0,0,0,.4)'); rr(626, 268, 138, 18, 5, `rgba(226,83,61,${.75 + .25 * Math.sin(S.t * 6)})`);
  txt('60 in · 50 max', 695, 277, 11, '#fff', 'center', 900, 3);
  txt('BOTTLENECK', 695, 92, 12, '#ff8a73', 'center', 900, 3);
  // crates piling up in front of it
  for (let i = 0; i < 3; i++) drawCrate(560 + i * 10, 200 - i * 22 + Math.sin(S.t * 8 + i) * 1.5, 50, H_HI, 22);
  belt(770, 180, 830, 180, 26, '#1c1712', 70);
  card(830, 104, 100, 150, 'ARTILLERY', 'weapon', 'cannon', {artH: 70, iconScale: 1.2, foot: '×1 per die'});
  // lower branch: 1–3 → junk press → lobber battery
  belt(530, 350, 600, 450, 26, '#1c1712', 70); belt(600, 450, 620, 450, 26);
  card(620, 376, 150, 150, 'JUNK PRESS', 'junk', 'crusher', {artH: 70, iconScale: 1.2, foot: '→ slag'});
  belt(770, 450, 830, 450, 26, '#1c1712', 70);
  card(830, 376, 100, 150, 'LOBBER BATTERY', 'junk', 'pult', {artH: 70, iconScale: 1.1, foot: '×60'});
  // crates moving
  const runs = [[226, 153, 300, 316, H_IN, 40], [226, 311, 300, 316, H_IN, 40], [226, 469, 300, 316, H_IN, 40], [300, 316, 380, 316, H_IN, 120],
    [770, 180, 830, 180, H_FORGED.slice(2), 50], [530, 350, 610, 450, H_LO, 60], [770, 450, 830, 450, [60, 0, 0, 0, 0, 0], 60]];
  runs.forEach(([x0, y0, x1, y1, h, n], i) => { const p = along(x0, y0, x1, y1, (S.t * .35 + i * .3) % 1); drawCrate(p.x, p.y - 4, n, h, 22); });
  // slag pollution
  rr(380, 520, 550, 40, 10, '#211a15', 'rgba(255,240,210,.12)', 1.5);
  txt('SLAG IN YOUR BELTS', 396, 540, 11, '#c9cdd1', 'left', 900);
  rr(540, 532, 300, 16, 8, 'rgba(0,0,0,.4)'); rr(540, 532, 300 * .12, 16, 8, '#8a8f98');
  txt('12%', 856, 540, 13, '#c9cdd1', 'left', 900);
  // the foe: the Foundry, also at plant scale
  rr(956, 58, 312, 516, 18, '#2a1d18', '#7a2e1e', 2);
  txt('THE FOUNDRY', 1112, 86, 16, '#ffe7c4', 'center', 900);
  txt('a plant-scale foe', 1112, 106, 11, '#d9b892', 'center', 700);
  rr(976, 122, 272, 18, 9, 'rgba(0,0,0,.45)'); rr(976, 122, 272 * .64, 18, 9, '#d94c35');
  txt('30.8k / 48.2k', 1112, 131, 11, '#fff', 'center', 900, 3);
  // armor: crates under 6 bounce
  rr(976, 154, 272, 96, 12, '#1f1812');
  txt('ARMOR 6', 990, 172, 12, '#8cc2ff', 'left', 900);
  txt('only dice of 6+ get through', 990, 190, 11, '#cbb9a0', 'left', 700);
  drawHist(1000, 202, 220, 38, [8, 9, 11, 14, 17, 20, 16, 12], {threshold: 6, back: null});
  // its own workshops (cards) feeding at you
  for (let i = 0; i < 3; i++) {
    card(976 + i * 92, 266, 84, 112, 'FORGE-HALL', 'foe', (x, y, w, h) => { ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.scale(.7, .7); drawIcon({kind: 'forge', work: 0, fire: 0}); ctx.restore(); }, {artH: 52, foot: '×36'});
  }
  for (let i = 0; i < 3; i++) drawCrate(1000 + i * 90, 420 + Math.sin(S.t * 2 + i) * 3, 36, [0, 2, 6, 10, 9, 9], 22);
  txt('its crates head your way →', 1112, 470, 11, '#d9b892', 'center', 700);
  // counter
  rr(976, 496, 272, 64, 12, '#1f1812');
  txt('THIS TURN', 990, 514, 11, '#cbb9a0', 'left', 900);
  txt('120 dice', 990, 540, 26, '#fff6e6', 'left', 900);
  txt('= 3 workshops', 1236, 540, 12, '#d9b892', 'right', 700);
}
const ACT2_CAPTION = 'Your whole workshop is now one card. Dice travel in crates (×50) with their face mix underneath. The puzzle is throughput: the Forge Bank can’t keep up.';

// ============================================================ ACT 3 · the Industry: rivers of dice, shaped as distributions
function drawAct3() {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1c1a18'); g.addColorStop(1, '#100e0c');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  rr(12, 58, 1256, 516, 18, '#1f1b17');
  // three plants (each is your whole Act 2 board)
  const PY = [76, 236, 396];
  PY.forEach((y, i) => card(26, y, 210, 156, 'PLANT', 'pool', miniScene(1), {artH: 98, stars: 4, foot: `×${['1.2M', '1.1M', '1.1M'][i]}`, footCol: '#7a5404'}));
  // rivers: ribbons that merge, tinted by their face mix
  const river = (x0, y0, x1, y1, w, off) => {
    const gr = ctx.createLinearGradient(x0, 0, x1, 0);
    gr.addColorStop(0, '#e8c98a'); gr.addColorStop(.5, '#ef8f4a'); gr.addColorStop(1, '#c8402e');
    ctx.save();
    ctx.beginPath(); ctx.moveTo(x0, y0 - w / 2); ctx.bezierCurveTo((x0 + x1) / 2, y0 - w / 2, (x0 + x1) / 2, y1 - w / 2, x1, y1 - w / 2);
    ctx.lineTo(x1, y1 + w / 2); ctx.bezierCurveTo((x0 + x1) / 2, y1 + w / 2, (x0 + x1) / 2, y0 + w / 2, x0, y0 + w / 2); ctx.closePath();
    ctx.fillStyle = gr; ctx.globalAlpha = .85; ctx.fill(); ctx.clip();
    ctx.globalAlpha = .35;
    for (let k = 0; k < 40; k++) {
      const t = ((k * 37) % 100) / 100, px2 = lerp(x0, x1, (t + S.t * .08 + off) % 1), py = lerp(y0, y1, easeOut((px2 - x0) / (x1 - x0))) + ((k * 13) % w) - w / 2;
      circle(px2, py, 2, '#fff6e6');
    }
    ctx.restore();
  };
  PY.forEach((y, i) => river(236, y + 78, 420, 316, 26, i * .3));
  river(420, 316, 520, 316, 70, .1);
  // the shaping line: forge chains push the whole distribution up
  card(520, 214, 150, 204, 'FORGE CHAIN', 'mod', (x, y, w, h) => {
    drawHist(x + 10, y + 10, w - 20, 50, [20, 20, 20, 20, 20, 20]);
    tri(x + w / 2, y + 82, x + w / 2 - 10, y + 70, x + w / 2 + 10, y + 70, '#7d47b0');
    drawHist(x + 10, y + 90, w - 20, 50, [0, 0, 0, 0, 0, 0, 20, 20, 20, 20, 20, 20], {cols: FACE_COL.concat(['#a83228', '#8a2a22', '#6a2018', '#5a1a14', '#4a1410', '#3a100c'])});
  }, {artH: 148, foot: '+6 ×3 levels'});
  river(670, 316, 760, 316, 70, .2);
  // the distribution against armor
  rr(760, 96, 300, 300, 16, '#2a221a', 'rgba(255,240,210,.15)', 1.5);
  txt('YOUR RIVER vs ARMOR 12', 778, 120, 13, '#ffe7c4', 'left', 900);
  const dist = [1, 2, 4, 7, 11, 16, 21, 24, 23, 19, 14, 9, 5, 3];
  drawHist(784, 142, 252, 170, dist, {threshold: 12, base: 3, cols: FACE_COL.concat(['#a83228', '#8a2a22', '#6a2018', '#5a1a14', '#4a1410', '#3a100c', '#2a0c08', '#200806'])});
  for (let i = 0; i < dist.length; i += 2) txt(String(i + 3), 784 + (i + .5) * 18, 326, 10, '#cbb9a0', 'center', 800);
  txt('41% of 3.41M clears the armor', 910, 352, 14, '#7fe08a', 'center', 900);
  txt('the rest bounces off', 910, 372, 11, '#cbb9a0', 'center', 700);
  // the mass driver
  card(820, 420, 180, 140, 'MASS DRIVER', 'weapon', 'cannon', {artH: 70, iconScale: 1.4, foot: '1.40M hits'});
  // the foe: a swarm that is itself a batch
  rr(1080, 70, 176, 490, 16, '#2a1d18', '#7a2e1e', 2);
  txt('THE SWARM', 1168, 96, 16, '#ffe7c4', 'center', 900);
  txt('40,212 mites', 1168, 118, 13, '#ff8a73', 'center', 900);
  ctx.save(); ctx.beginPath(); ctx.roundRect(1092, 132, 152, 250, 10); ctx.clip();
  rr(1092, 132, 152, 250, 10, '#1f1812');
  for (let k = 0; k < 420; k++) {
    const x = 1098 + ((k * 53) % 140) + Math.sin(S.t * 3 + k) * 2, y = 140 + ((k * 29) % 236) + Math.cos(S.t * 2.6 + k) * 2;
    circle(x, y, k % 17 === 0 ? 3.2 : 1.8, k % 17 === 0 ? '#8a4a3a' : '#b0845c');
  }
  ctx.restore();
  txt('MITE HP', 1100, 400, 11, '#cbb9a0', 'left', 900);
  drawHist(1100, 412, 136, 44, [30, 22, 14, 8, 4, 2], {cols: ['#b0845c']});
  txt('1        3        6+', 1168, 466, 10, '#cbb9a0', 'center', 800);
  txt('bites 40.2k / turn', 1168, 492, 12, '#ff8a73', 'center', 900);
  txt('a wide river beats a', 1168, 520, 11, '#d9b892', 'center', 700);
  txt('deep one here', 1168, 536, 11, '#d9b892', 'center', 700);
}
const ACT3_CAPTION = 'Plants are cards now and dice flow as rivers. Luck is gone: a million dice always roll a sixth 6s. The skill is shaping the distribution, like pushing it past the armor line.';

// ============================================================ HUD, transition, frame
const ACTS = [
  {name: 'The Workshop', unit: 'dice', draw: drawAct1, caption: ACT1_CAPTION, count: '6 dice / turn'},
  {name: 'The Plant', unit: 'crates', draw: drawAct2, caption: ACT2_CAPTION, count: '120 dice / turn'},
  {name: 'The Industry', unit: 'rivers', draw: drawAct3, caption: ACT3_CAPTION, count: '3.41M dice / turn'},
];
function drawHud() {
  rr(0, 0, W, 48, 0, '#15110d'); line(0, 48, W, 48, 'rgba(255,240,210,.1)', 2);
  txt(`ACT ${act + 1} · ${ACTS[act].name.toUpperCase()}`, 16, 18, 16, '#ffd25e', 'left', 900);
  txt(ACTS[act].count, 16, 37, 12, '#cbb9a0', 'left', 800);
  ACTS.forEach((a, i) => button(470 + i * 120, 10, 112, 28, `${i + 1} · ${a.name.replace('The ', '')}`, i === act, () => { trans = null; act = i; }));
  const canZoom = act < 2;
  button(1100, 10, 168, 28, canZoom ? 'Zoom out ▸ collapse' : 'Back to the Workshop', canZoom, () => {
    if (act < 2) {
      snaps[act] = sceneImage(act);
      trans = {t: 0, snap: snaps[act], to: [{x: 34, y: 112, w: 180, h: 92}, {x: 32, y: 104, w: 198, h: 98}][act]};
      act++;
    } else { trans = null; act = 0; }
  });
}
function drawCaption() {
  rr(0, 584, W, 56, 0, '#15110d'); line(0, 584, W, 584, 'rgba(255,240,210,.1)', 2);
  wrapText(ACTS[act].caption, 18, 604, W - 36, 14, '#e6d6bf', 1.35, 600, 2);
}
// draw an act into an offscreen image
function sceneImage(a) {
  const off = document.createElement('canvas'); off.width = W; off.height = H;
  const keep = ctx; ctx = off.getContext('2d');
  ACTS[a].draw();
  ctx = keep;
  return off;
}
function draw() {
  buttons.length = 0;
  ACTS[act].draw();
  if (trans) {
    // the old factory shrinks into its card on the new board
    const k = easeOut(trans.t / 1.4), to = trans.to;
    const x = lerp(0, to.x, k), y = lerp(0, to.y, k), w = lerp(W, to.w, k), h = lerp(H, to.h, k);
    ctx.globalAlpha = 1 - Math.max(0, (trans.t - 1.1) / .4);
    ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, h, lerp(0, 8, k)); ctx.clip();
    ctx.drawImage(trans.snap, x, y, w, h); ctx.restore();
    rr(x, y, w, h, lerp(0, 8, k), null, COL.gold, 3);
    ctx.globalAlpha = 1;
    if (trans.t > 1.5) trans = null;
  }
  drawHud();
  drawCaption();
}
cv.addEventListener('pointerdown', e => {
  const r = cv.getBoundingClientRect();
  const p = stageRotated ? {x: (e.clientY - r.top) * W / r.height, y: (r.right - e.clientX) * H / r.width} : {x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height};
  const b = buttons.find(bb => p.x >= bb.x && p.x <= bb.x + bb.w && p.y >= bb.y && p.y <= bb.y + bb.h);
  if (b) b.fn();
});
window.addEventListener('keydown', e => { if (/^[1-3]$/.test(e.key)) { trans = null; act = +e.key - 1; } });
let last = performance.now(), frameN = 0;
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  S.t += dt;
  if (trans) trans.t += dt;
  // keep the miniatures inside the cards live
  if (frameN++ % 8 === 0) { if (act >= 1) snaps[0] = sceneImage(0); if (act >= 2) snaps[1] = sceneImage(1); }
  draw();
  requestAnimationFrame(frame);
}
snaps[0] = sceneImage(0); snaps[1] = sceneImage(1);
requestAnimationFrame(frame);
window.__scale = {S, setAct: a => { act = a; trans = null; }, draw};
