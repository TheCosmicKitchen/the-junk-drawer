// The screens and events (the name comes from brand.js). Plain DOM, no framework. The numbers come from core/ (pure);
// outings live in store.js (IndexedDB, or memory for ?demo). Nothing leaves this device.
import { idbStore, memoryStore } from './store.js';
import { BRAND } from './brand.js';
import { exportZip, readExportJson } from './core/export.js';
import { unpack, readTrack, ACCEPT } from './core/unpack.js';
import { buildOuting, withSport } from './core/outing.js';
import { fromColumns, profile, splits, pace, speed, haversine, KM, MILE } from './core/track.js';
import { standing, setWhen, LABELS, DISTANCES } from './core/bests.js';
import { visible, placeAt, DEFAULT_ENDS } from './core/privacy.js';
import { SPORTS } from './core/sport.js';

const DEMO = new URLSearchParams(location.search).has('demo');
const NEW_DAYS = 14;   // a best this recent gets the "new" mark
const SPORT_NAME = { run: 'Run', ride: 'Ride', walk: 'Walk' };
const view = document.getElementById('view');

let store, prefs, outings = [], setBy = new Map(), bestsRange = 'all';

// ---------- formatting ----------
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const unit = () => prefs.units === 'mi' ? MILE : KM;
const uName = () => prefs.units === 'mi' ? 'mi' : 'km';
const dist = m => { const x = m / unit(); return x.toFixed(x < 10 ? 2 : 1); };
const two = n => String(n).padStart(2, '0');
function dur(s) {
  if (s == null) return '—';
  s = Math.round(s);
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, sec = s % 60;
  return h ? `${h}:${two(m)}:${two(sec)}` : `${m}:${two(sec)}`;
}
const paceStr = secs => secs == null ? '—' : dur(secs);
const speedStr = kmh => kmh == null ? '—' : kmh.toFixed(1);
const climbStr = m => prefs.units === 'mi' ? `${Math.round(m * 3.28084)} ft` : `${Math.round(m)} m`;
const when = iso => new Date(iso).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const dayStr = iso => new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

// The second headline number: pace for runs and walks, speed for rides.
function rate(o, secs = o.stats.moving ?? o.stats.elapsed, m = o.stats.distance) {
  if (o.sport === 'ride') return { v: speedStr(speed(m, secs, unit())), u: prefs.units === 'mi' ? 'mph' : 'km/h' };
  return { v: paceStr(pace(m, secs, unit())), u: '/' + uName() };
}

// ---------- drawing ----------
// Pieces of [{lat, lon}] -> SVG polylines fitted into w×h (north up, east right).
function routeSvg(pieces, w, h, { pad = 8, cls = '', width = 2.5, ends = false } = {}) {
  const all = pieces.flat();
  if (!all.length) return '';
  let la0 = Infinity, la1 = -Infinity, lo0 = Infinity, lo1 = -Infinity;
  for (const p of all) { la0 = Math.min(la0, p.lat); la1 = Math.max(la1, p.lat); lo0 = Math.min(lo0, p.lon); lo1 = Math.max(lo1, p.lon); }
  const k = Math.cos((la0 + la1) / 2 * Math.PI / 180);
  const sw = (lo1 - lo0) * k || 1e-9, sh = la1 - la0 || 1e-9;
  const s = Math.min((w - 2 * pad) / sw, (h - 2 * pad) / sh);
  const ox = (w - sw * s) / 2, oy = (h - sh * s) / 2;
  const xy = p => [ox + (p.lon - lo0) * k * s, h - oy - (p.lat - la0) * s];
  let out = '';
  for (const pc of pieces) {
    const step = Math.max(1, Math.floor(pc.length / 400));
    const pts = pc.filter((_, i) => i % step === 0 || i === pc.length - 1).map(p => xy(p).map(v => v.toFixed(1)).join(',')).join(' ');
    out += `<polyline points="${pts}" fill="none" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>`;
  }
  if (ends) {
    const [a, b] = [xy(pieces[0][0]), xy(pieces.at(-1).at(-1))];
    out += `<circle class="start" cx="${a[0].toFixed(1)}" cy="${a[1].toFixed(1)}" r="5"/><circle class="end" cx="${b[0].toFixed(1)}" cy="${b[1].toFixed(1)}" r="5"/>`;
  }
  return `<svg class="route ${cls}" viewBox="0 0 ${w} ${h}" aria-hidden="true">${out}</svg>`;
}

// Faint contour rings behind a big route: decoration only, the same for an outing every time.
function contours(id, w, h) {
  let seed = 0;
  for (const c of id) seed = (seed * 31 + c.charCodeAt(0)) | 0;
  const cx = w * (0.35 + ((seed >>> 3) % 30) / 100), cy = h * (0.35 + ((seed >>> 7) % 30) / 100);
  let out = '';
  for (let r = 1; r < 16; r++) out += `<ellipse cx="${(cx + Math.sin(r + seed) * 6).toFixed(1)}" cy="${cy.toFixed(1)}" rx="${r * 17}" ry="${r * 10}"/>`;
  return `<svg class="contours" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${out}</svg>`;
}

function elevationSvg(points) {
  const { d } = profile(points);
  const total = d[d.length - 1];
  const known = points.map((p, i) => [d[i], p.ele]).filter(q => q[1] != null);
  if (known.length < 2 || !total) return '';
  const step = Math.max(1, Math.floor(known.length / 240));
  const pts = known.filter((_, i) => i % step === 0);
  const lo = Math.min(...pts.map(q => q[1])), hi = Math.max(...pts.map(q => q[1]));
  const W = 600, H = 120, span = Math.max(hi - lo, 10);
  const line = pts.map(([x, e]) => `${(x / total * W).toFixed(1)},${(H - 6 - (e - lo) / span * (H - 16)).toFixed(1)}`).join(' ');
  return `<svg class="elev" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><polygon points="0,${H} ${line} ${W},${H}"/><polyline points="${line}" fill="none" vector-effect="non-scaling-stroke"/></svg>
    <p class="meta">Height ${climbStr(lo).replace(/ (m|ft)$/, '')}–${climbStr(hi)}</p>`;
}

// ---------- screens ----------
const pieces = o => visible(fromColumns(o.points), { ends: prefs.hideEnds, places: prefs.places });

function weekStart(d = new Date()) {
  const s = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  s.setDate(s.getDate() - ((s.getDay() + 6) % 7));   // Monday
  return s;
}

function logbook() {
  const ws = weekStart(), we = new Date(ws); we.setDate(ws.getDate() + 7);
  const week = outings.filter(o => { const t = new Date(o.start); return t >= ws && t < we; });
  const perDay = Array(7).fill(0);
  for (const o of week) perDay[(new Date(o.start).getDay() + 6) % 7] += o.stats.distance;
  const max = Math.max(...perDay, 1);
  const sum = k => week.reduce((a, o) => a + (o.stats[k] ?? 0), 0);
  let html = `<section class="card week">
    <p class="meta">This week · ${week.length} ${week.length === 1 ? 'outing' : 'outings'}</p>
    <div class="nums"><div><b>${dist(sum('distance'))} ${uName()}</b>distance</div><div><b>${dur(sum('moving'))}</b>moving</div><div><b>${climbStr(sum('climb'))}</b>climb</div></div>
    <div class="strip">${perDay.map((v, i) => `<span><i class="${v ? '' : 'z'}" style="height:${v ? Math.max(8, v / max * 100) : 0}%"></i><small>${'MTWTFSS'[i]}</small></span>`).join('')}</div>
  </section>`;
  if (!outings.length) {
    html += `<section class="card empty"><p><b>No outings yet.</b></p><p>Bring GPX, TCX or FIT files from your watch or another app. They stay on this device.</p><a class="btn" href="#add">Add outings</a></section>`;
  }
  let month = '';
  for (const o of outings) {
    const m = new Date(o.start).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    if (m !== month) { html += `<h2 class="month">${esc(m)}</h2>`; month = m; }
    const r = rate(o);
    html += `<a class="card outing ${o.sport}" href="#o/${encodeURIComponent(o.id)}">
      <div class="thumb">${routeSvg(pieces(o), 72, 72, { pad: 8, cls: o.sport }) || '<span class="meta">hidden</span>'}</div>
      <div class="body"><span class="tag ${o.sport}">${SPORT_NAME[o.sport]}</span> <span class="meta">${esc(when(o.start))}</span>
        <div class="title">${esc(o.name)}</div>
        <div class="nums"><div><b>${dist(o.stats.distance)}</b>${uName()}</div><div><b>${r.v}</b>${r.u}</div><div><b>${dur(o.stats.moving ?? o.stats.elapsed)}</b>time</div></div>
      </div></a>`;
  }
  view.innerHTML = html;
}

async function outingPage(id) {
  const o = outings.find(x => x.id === id);
  if (!o) { view.innerHTML = `<section class="card empty"><p>That outing isn't here any more.</p><a class="btn" href="#logbook">Logbook</a></section>`; return; }
  const points = fromColumns(o.points);
  const pcs = pieces(o);
  const r = rate(o);
  const sp = splits(points, unit());
  const full = sp.filter(s => s.time != null && s.dist >= unit() * 0.999);
  const fastest = full.length ? Math.min(...full.map(s => s.time)) : null;
  const set = setBy.get(o.id) ?? [];
  const nearPlace = prefs.places.some(pl => haversine(points[0], pl) < pl.r);
  const big = routeSvg(pcs, 600, 340, { pad: 26, cls: o.sport, width: 4, ends: true });
  view.innerHTML = `
    <a class="back" href="#logbook">‹ Logbook</a>
    <section class="hero ${o.sport}">
      ${contours(o.id, 600, 340)}
      ${big || `<p class="hidden-note">All of this route is hidden by your privacy settings.</p>`}
      <div class="map" hidden></div>
      <span class="note">${prefs.hideEnds ? `Ends hidden: first and last ${prefs.hideEnds} m` : 'Ends shown'}${prefs.places.length ? ' · marked places blanked' : ''}</span>
      ${big ? '<button class="pill map-toggle" aria-pressed="false">Show map</button>' : ''}
      <div class="ask" hidden><p>A map asks OpenStreetMap's tile server for the area around this route, so it learns roughly where you went. The ends stay hidden.</p>
        <button class="btn yes">Show the map</button> <button class="no">Not now</button></div>
    </section>
    <div class="head">
      <input class="name" aria-label="Name" value="${esc(o.name)}" maxlength="80">
      <p class="meta">${esc(when(o.start))}${o.file && o.file !== 'demo' ? ' · ' + esc(o.file) : ''}</p>
      <select class="sport" aria-label="Sport">${SPORTS.map(s => `<option value="${s}" ${s === o.sport ? 'selected' : ''}>${SPORT_NAME[s]}</option>`).join('')}</select>
    </div>
    <div class="nums big">
      <div><b>${dist(o.stats.distance)}</b>${uName()}</div>
      <div><b>${r.v}</b>${o.sport === 'ride' ? r.u : 'avg ' + r.u}</div>
      <div><b>${dur(o.stats.moving)}</b>moving</div>
      <div><b>${climbStr(o.stats.climb)}</b>climb</div>
      ${o.stats.avgHr ? `<div><b>${o.stats.avgHr}</b>avg bpm</div><div><b>${o.stats.maxHr}</b>max bpm</div>` : ''}
    </div>
    ${o.stats.elapsed != null && o.stats.moving != null && o.stats.elapsed - o.stats.moving > 60 ? `<p class="meta">${dur(o.stats.elapsed)} from start to finish, with stops.</p>` : ''}
    ${(() => { const e = elevationSvg(points); return e ? `<section class="card">${e}</section>` : ''; })()}
    ${sp.length && sp[0].time != null ? `<section class="card"><table class="splits">
      <thead><tr><th>${uName()}</th><th>${o.sport === 'ride' ? (prefs.units === 'mi' ? 'mph' : 'km/h') : 'pace'}</th><th></th><th>${prefs.units === 'mi' ? '±ft' : '±m'}</th></tr></thead>
      <tbody>${sp.map(s => {
        const top = s.time === fastest;
        const v = o.sport === 'ride' ? speedStr(speed(s.dist, s.time, unit())) : paceStr(pace(s.dist, s.time, unit()));
        const w = fastest && s.time ? Math.max(6, Math.min(100, fastest / (s.time * unit() / s.dist) * 100)) : 0;
        const rise = s.rise == null ? '' : (s.rise >= 0 ? '+' : '−') + climbStr(Math.abs(s.rise)).replace(/ (m|ft)$/, '');
        return `<tr class="${top ? 'top' : ''}"><td>${s.dist < unit() * 0.999 ? (s.n - 1 + s.dist / unit()).toFixed(2) : s.n}</td><td>${v}</td><td class="bar"><i style="width:${w.toFixed(0)}%"></i></td><td>${rise}</td></tr>`;
      }).join('')}</tbody></table></section>` : ''}
    ${set.length ? `<section class="card"><h3>Bests set here</h3>${set.map(k => `<div class="best"><span>${esc(bestLabel(o.sport, k))}</span><b>${bestValue(k, o.bests[k])}</b></div>`).join('')}</section>` : ''}
    <section class="actions">
      <button class="mark" ${nearPlace ? 'disabled' : ''}>${nearPlace ? 'Start is in a marked place' : 'Mark this start as a place'}</button>
      <button class="delete">Delete outing</button>
    </section>`;
  wireMap(o, pcs);
  view.querySelector('.name').addEventListener('change', async e => {
    o.name = e.target.value.trim() || o.name;
    await store.putOuting(o);
  });
  view.querySelector('.sport').addEventListener('change', async e => {
    const next = withSport(o, e.target.value);
    await store.putOuting(next);
    await reload();
    render();
  });
  view.querySelector('.mark').addEventListener('click', async () => {
    prefs.places.push({ ...placeAt(points[0]), label: o.name });
    await savePrefs();
    render();
  });
  view.querySelector('.delete').addEventListener('click', async () => {
    if (!confirm(`Delete "${o.name}"? It can't be undone.`)) return;
    await store.deleteOuting(o.id);
    await reload();
    location.hash = '#logbook';
  });
}

// "Show map": asks once (the tile server sees roughly where the route is), then swaps the drawn
// route for a real map of the same trimmed pieces. Leaflet loads only now.
let dropMap = null;
function wireMap(o, pcs) {
  const hero = view.querySelector('.hero'), btn = hero.querySelector('.map-toggle');
  if (!btn) return;
  const ask = hero.querySelector('.ask');
  let box = hero.querySelector('.map');
  const off = () => {
    dropMap?.(); dropMap = null;
    const fresh = Object.assign(document.createElement('div'), { className: 'map', hidden: true });   // a clean box for next time
    box.replaceWith(fresh); box = fresh; hero.classList.remove('mapped'); btn.textContent = 'Show map'; btn.setAttribute('aria-pressed', 'false'); };
  const on = async () => {
    ask.hidden = true;
    box.hidden = false;
    hero.classList.add('mapped');
    btn.textContent = 'Hide map';
    btn.setAttribute('aria-pressed', 'true');
    try {
      const { showMap } = await import('./map.js');
      const color = getComputedStyle(hero).getPropertyValue('--' + o.sport).trim() || '#3e6b4f';
      dropMap = await showMap(box, pcs, color);
    } catch (e) { off(); hero.querySelector('.note').textContent = e.message; }
  };
  btn.addEventListener('click', () => {
    if (dropMap || !box.hidden) return off();
    if (prefs.mapOk) return on();
    ask.hidden = !ask.hidden;
  });
  ask.querySelector('.yes').addEventListener('click', async () => { prefs.mapOk = true; await savePrefs(); on(); });
  ask.querySelector('.no').addEventListener('click', () => { ask.hidden = true; });
  if (prefs.alwaysMap && prefs.mapOk) on();
}

const bestLabel = (sport, k) => k === 'longest' ? `Longest ${sport}` : LABELS[k];
const bestValue = (k, v) => k === 'longest' ? `${dist(v.dist)} ${uName()}` : k === 'climb' ? climbStr(v.rise) : dur(v.time);

function bestsPage() {
  const since = bestsRange === 'year' ? new Date(new Date().getFullYear(), 0, 1).toISOString() : null;
  const st = standing(outings, since);
  const recent = Date.now() - NEW_DAYS * 864e5;
  let html = `<div class="seg" role="tablist">
      <button role="tab" data-r="all" aria-selected="${bestsRange === 'all'}">All time</button>
      <button role="tab" data-r="year" aria-selected="${bestsRange === 'year'}">This year</button></div>`;
  let any = false;
  for (const sport of SPORTS) {
    const s = st[sport];
    if (!s) continue;
    any = true;
    const keys = [...DISTANCES[sport].map(d => d[0]), 'longest', 'climb'];
    html += `<h2 class="month">${SPORT_NAME[sport]}</h2><section class="card bests ${sport}">` + keys.map(k => {
      const v = s[k];
      if (!v) return DISTANCES[sport].some(d => d[0] === k) ? `<div class="best none"><span>${esc(bestLabel(sport, k))}</span><b>—</b></div>` : '';
      const isNew = Date.parse(v.start) >= recent;
      return `<a class="best" href="#o/${encodeURIComponent(v.id)}"><span>${esc(bestLabel(sport, k))}<small>${esc(dayStr(v.start))}</small></span>
        <b>${bestValue(k, v)}${isNew ? '<em class="new">new</em>' : ''}</b></a>`;
    }).join('') + `</section>`;
  }
  if (!any) html += `<section class="card empty"><p>Bests show up here once you add outings: fastest 1 km, 5 km and 10 km, longest ride and more. Nothing to enter.</p></section>`;
  view.innerHTML = html;
  view.querySelectorAll('.seg button').forEach(b => b.addEventListener('click', () => { bestsRange = b.dataset.r; render(); }));
}

function addPage() {
  view.innerHTML = `
    <label class="drop" tabindex="0">
      <input type="file" multiple accept="${ACCEPT}" hidden>
      <span class="icon" aria-hidden="true">📂</span>
      <b>Drop GPX, TCX or FIT files</b>
      <span class="meta">or a .zip or .gz from your watch, another app, or an export from here</span>
      <span class="btn">Choose files</span>
    </label>
    <ul class="results" aria-live="polite"></ul>
    <section class="card"><h3>Stays on this device</h3>
      <p class="meta">Outings are kept in this browser${DEMO ? ' (in the demo, only until you leave the page)' : ''} and nowhere else: no account, no upload, no tracking. Your data is yours. Routes are drawn with their ends hidden; change that in Settings.</p></section>`;
  const drop = view.querySelector('.drop'), input = drop.querySelector('input');
  input.addEventListener('change', () => { importFiles([...input.files]); input.value = ''; });
  drop.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
  drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); importFiles([...e.dataTransfer.files]); });
}

async function importFiles(files) {
  const list = view.querySelector('.results');
  const line = (cls, text) => { const li = document.createElement('li'); li.className = cls; li.textContent = text; list?.append(li); return li; };
  let added = 0;
  for (const f of files) {
    let parts;
    try { parts = await unpack(f.name, new Uint8Array(await f.arrayBuffer())); }
    catch (e) { line('bad', `${f.name}: couldn't open (${e.message})`); continue; }
    if (!parts.length) line('bad', `${f.name}: nothing inside to read`);
    for (const p of parts) {
      if (/.json$/i.test(p.name)) {   // an export's outings.json: bring its settings over
        const r = readExportJson(new TextDecoder().decode(p.bytes), prefs);
        if (!r) { line('bad', `${p.name}: not an export from this app`); continue; }
        prefs = r.prefs;
        await savePrefs();
        line('ok', `${p.name}: settings brought over (${prefs.units}, ends hidden ${prefs.hideEnds} m, ${prefs.places.length} marked ${prefs.places.length === 1 ? 'place' : 'places'})`);
        continue;
      }
      try {
        const { source, track } = readTrack(p.name, p.bytes);
        const o = buildOuting(track, { source, file: p.name, fallbackStart: f.lastModified });
        if (await store.hasOuting(o.id)) { line('same', `${p.name}: already here`); continue; }
        await store.putOuting(o);
        added++;
        line('ok', `${p.name}: added “${o.name}”, ${dist(o.stats.distance)} ${uName()}`);
      } catch (e) {
        line('bad', `${p.name}: ${e.message}`);
      }
    }
  }
  if (added) await reload();
}

function settingsPage() {
  const ends = [0, 100, 200, 300, 500, 800];
  view.innerHTML = `
    <section class="card"><h3>Units</h3>
      <div class="seg" role="radiogroup" aria-label="Units">
        <button role="radio" data-u="km" aria-checked="${prefs.units === 'km'}">Kilometers</button>
        <button role="radio" data-u="mi" aria-checked="${prefs.units === 'mi'}">Miles</button></div></section>
    <section class="card"><h3>Privacy</h3>
      <label class="row">Hide the start and end of every route
        <select class="ends">${ends.map(m => `<option value="${m}" ${m === prefs.hideEnds ? 'selected' : ''}>${m ? m + ' m' : 'Off'}</option>`).join('')}</select></label>
      <p class="meta">Marked places are blanked out of every route. Mark one from an outing's page.</p>
      <label class="row">Always show the map under a route <input type="checkbox" class="always" ${prefs.alwaysMap ? 'checked' : ''}></label>
      <p class="meta">Maps come from OpenStreetMap, which then sees roughly where each route is. Off by default.</p>
      <ul class="places">${prefs.places.length ? prefs.places.map((p, i) => `<li><span>Near the start of “${esc(p.label ?? 'an outing')}” · ${p.r} m</span><button data-i="${i}">Remove</button></li>`).join('') : '<li class="meta">No marked places.</li>'}</ul></section>
    <section class="card"><h3>Everything on this device</h3>
      <p class="meta">${outings.length} ${outings.length === 1 ? 'outing' : 'outings'} kept in this browser and nowhere else. There's no account, no server and no tracking: your data is yours.</p>
      <div class="actions"><button class="export" ${outings.length ? '' : 'disabled'}>Export everything</button><button class="danger wipe">Delete everything</button></div>
      <p class="meta">Export makes one .zip: a GPX file for every outing (whole routes, ends included, since they're yours) and outings.json with names and settings. Any app that reads GPX can open them, and Add here reads the .zip straight back.</p></section>
    <p class="meta foot">${esc(BRAND.name)}: ${esc(BRAND.tagline)} Open source, part of The Junk Drawer. Reads GPX, TCX and FIT files. Maps © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, drawn with Leaflet.</p>`;
  view.querySelectorAll('[data-u]').forEach(b => b.addEventListener('click', async () => { prefs.units = b.dataset.u; await savePrefs(); render(); }));
  view.querySelector('.always').addEventListener('change', async e => { prefs.alwaysMap = e.target.checked; if (prefs.alwaysMap) prefs.mapOk = true; await savePrefs(); });
  view.querySelector('.ends').addEventListener('change', async e => { prefs.hideEnds = +e.target.value; await savePrefs(); });
  view.querySelectorAll('.places button').forEach(b => b.addEventListener('click', async () => { prefs.places.splice(+b.dataset.i, 1); await savePrefs(); render(); }));
  view.querySelector('.export').addEventListener('click', () => {
    const now = new Date();
    const zip = exportZip(outings, prefs, { app: BRAND.name, now });
    const a = Object.assign(document.createElement('a'), {
      href: URL.createObjectURL(new Blob([zip], { type: 'application/zip' })),
      download: `${BRAND.slug}-export-${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}.zip`,
    });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  });
  view.querySelector('.wipe').addEventListener('click', async () => {
    if (!confirm('Delete every outing and setting on this device? It can\'t be undone.')) return;
    await store.clearAll();
    location.hash = '#logbook';
    location.reload();
  });
}

// ---------- data + routing ----------
async function reload() {
  outings = (await store.allOutings()).sort((a, b) => a.start < b.start ? 1 : a.start > b.start ? -1 : 0);
  setBy = setWhen(outings);
}
const savePrefs = () => store.putPrefs(prefs);

function render() {
  dropMap?.(); dropMap = null;
  const h = decodeURIComponent(location.hash.slice(1));
  const tab = h.startsWith('o/') ? 'logbook' : (['bests', 'add', 'settings'].includes(h) ? h : 'logbook');
  document.querySelectorAll('.tabs a').forEach(a => a.setAttribute('aria-current', a.getAttribute('href') === '#' + tab ? 'page' : 'false'));
  if (h.startsWith('o/')) outingPage(h.slice(2));
  else ({ bests: bestsPage, add: addPage, settings: settingsPage }[tab] ?? logbook)();
  if (!h.startsWith('o/')) window.scrollTo(0, 0);
}

// The name everywhere it shows, from brand.js.
function applyBrand() {
  document.title = BRAND.name;
  const [a, b] = BRAND.mark;
  document.querySelector('.brand').innerHTML = `${esc(a)}<span>${esc(b)}</span>`;
  document.querySelector('nav.tabs').setAttribute('aria-label', BRAND.name);
}

async function boot() {
  applyBrand();
  if (DEMO) {
    const { demoOutings } = await import('./demo.js');
    store = memoryStore(demoOutings());
    document.documentElement.dataset.demo = '';
  } else {
    store = await idbStore();
  }
  const saved = await store.getPrefs();
  prefs = { units: /^en-US$/i.test(navigator.language) ? 'mi' : 'km', hideEnds: DEFAULT_ENDS, places: [], alwaysMap: false, mapOk: false, ...saved };
  await reload();
  window.addEventListener('hashchange', render);
  render();
  document.body.classList.add('ready');
}

boot().catch(e => {
  view.innerHTML = `<section class="card empty"><p><b>${esc(BRAND.name)} couldn't start.</b></p><p class="meta">${esc(e.message)}. Private browsing can block storage; try a normal window.</p></section>`;
  console.warn(e);
});
