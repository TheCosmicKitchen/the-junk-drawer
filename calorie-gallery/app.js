// CalorieGallery: screens and events. All numbers come from logic.js; all saving goes through store.js.
import { dayKey, addDays, dayTotals, scaleFood, searchFoods, weekAverage, tileHue, mergeById, cleanEntry, newId,
  KEEP_DAYS, oldestKept, keptDays } from './logic.js';
import { idbStore, memoryStore } from './store.js';
import { loadFoods } from './foods.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Math.round(n).toLocaleString();
const demo = new URLSearchParams(location.search).has('demo');

const S = {
  store: null, view: 'today', day: dayKey(), today: dayKey(),
  usda: [], foodsMeta: null, mine: [], entries: [], prefs: { target: 0, macros: false, lastBackup: 0 },
  photoUrls: new Map(),
};

// ---------- start ----------

async function start() {
  S.store = demo ? memoryStore(demoData()) : await idbStore().catch(() => null);
  if (!S.store) { S.store = memoryStore(); toast('This browser can’t save. Nothing will be kept.'); }
  $('#demoPill').hidden = !demo;
  for (const k of ['target', 'macros', 'lastBackup']) S.prefs[k] = await S.store.getPref(k, S.prefs[k]);
  // The backup reminder counts from your last backup, or from the day you started.
  S.prefs.since = await S.store.getPref('since', 0);
  if (!S.prefs.since) { S.prefs.since = Date.now(); await S.store.setPref('since', S.prefs.since); }
  await S.store.pruneBefore(oldestKept(S.today));
  S.mine = await S.store.allFoods();
  await loadDay();
  render();
  loadFoods().then(f => { S.usda = f.foods; S.foodsMeta = f.meta; if (S.view === 'settings') render(); })
    .catch(() => toast('Couldn’t load the food list. Quick add still works.'));
  if ('serviceWorker' in navigator && !demo) navigator.serviceWorker.register('sw.js').catch(() => {});
}

async function loadDay() { S.entries = (await S.store.entriesOn(S.day)).filter(e => !e.deleted).sort((a, b) => a.at - b.at); }

// A new day may have started while the app sat open.
document.addEventListener('visibilitychange', async () => {
  if (document.hidden || dayKey() === S.today) return;
  const wasToday = S.day === S.today;
  S.today = dayKey();
  if (wasToday) S.day = S.today;
  await S.store.pruneBefore(oldestKept(S.today));
  await loadDay(); render();
});

// ---------- screens ----------

function render() {
  document.querySelectorAll('nav.tabs button').forEach(b => b.dataset.view === S.view ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  $('#fab').hidden = S.view !== 'today';
  $('#main').innerHTML = S.view === 'today' ? todayHtml() : S.view === 'history' ? '<p class="hint" style="margin:24px 0">Loading…</p>' : settingsHtml();
  if (S.view === 'today') fillPhotos();
  if (S.view === 'history') historyHtml().then(h => { if (S.view === 'history') { $('#main').innerHTML = h; fillThumbs(); } });
}

function dayLabel(day) {
  if (day === S.today) return 'Today';
  if (day === addDays(S.today, -1)) return 'Yesterday';
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
}

function todayHtml() {
  const t = dayTotals(S.entries);
  const target = +S.prefs.target || 0;
  const backupDue = S.store.kind === 'device' && t.count && Date.now() - Math.max(S.prefs.lastBackup || 0, S.prefs.since || 0) > 14 * 864e5;
  return `
    <div class="daynav">
      <button class="iconbtn" data-act="prev" aria-label="Previous day" ${S.day <= oldestKept(S.today) ? 'disabled' : ''}>‹</button>
      <h1>${esc(dayLabel(S.day))}</h1>
      <button class="iconbtn" data-act="next" aria-label="Next day" ${S.day >= S.today ? 'disabled' : ''}>›</button>
    </div>
    <div class="total">
      <span class="big" data-testid="total">${fmt(t.kcal)}</span><span class="unit">kcal</span>
      ${target ? `<span class="of">of ${fmt(target)}</span><div class="bar" aria-hidden="true"><i style="width:${Math.min(100, t.kcal / target * 100)}%"></i></div>` : ''}
      ${S.prefs.macros ? `<div class="macros">Protein ${t.p} g · Carbs ${t.c} g · Fat ${t.f} g</div>` : ''}
    </div>
    ${backupDue ? `<div class="banner">It’s been a while since your last backup.<button data-view="settings">Back up</button></div>` : ''}
    ${S.entries.length ? `<div class="gallery">${S.entries.map(cardHtml).join('')}</div>`
      : `<div class="empty"><b>Nothing on the wall yet</b>Tap + to add what you ate.</div>`}`;
}

function cardHtml(e) {
  const time = new Date(e.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return `<button class="card" data-edit="${esc(e.id)}" aria-label="${esc(e.name || 'Food')}, ${fmt(e.kcal)} kcal, ${time}">
    <div class="pic" style="--h:${tileHue(e.name)}" ${e.photoId ? `data-photo="${esc(e.photoId)}"` : ''}>${esc(e.name || 'Food')}</div>
    <div class="plaque"><span class="name">${esc(e.name || 'Food')}</span><span class="kc">${fmt(e.kcal)} kcal</span><span class="time">${time}</span></div>
  </button>`;
}

async function photoUrl(id) {
  if (!S.photoUrls.has(id)) {
    const blob = await S.store.getPhoto(id);
    S.photoUrls.set(id, blob ? URL.createObjectURL(blob) : '');
  }
  return S.photoUrls.get(id);
}

async function fillPhotos() {
  for (const el of document.querySelectorAll('[data-photo]')) {
    const url = await photoUrl(el.dataset.photo);
    if (url) el.innerHTML = `<img src="${url}" alt="">`;
  }
}

async function historyHtml() {
  const all = (await S.store.allEntries()).filter(e => !e.deleted);
  const byDay = {};
  for (const e of all) (byDay[e.day] ||= []).push(e);
  const totals = Object.fromEntries(Object.entries(byDay).map(([d, es]) => [d, dayTotals(es)]));
  const avg = weekAverage(totals, S.today);
  const logged = Object.keys(totals).length;
  return `
    <div class="stat">
      <div><b>${avg == null ? '—' : fmt(avg)}</b><span>7-day average (kcal)</span></div>
      <div><b>${logged}</b><span>days logged of the last ${KEEP_DAYS}</span></div>
    </div>
    <ul class="days">${keptDays(S.today).map(d => {
      const es = (byDay[d] || []).sort((a, b) => a.at - b.at), t = totals[d];
      return `<li><button data-day="${d}">
        <span class="when">${esc(dayLabel(d))}<small>${t ? `${t.count} item${t.count === 1 ? '' : 's'}` : 'Nothing logged'}</small></span>
        <span class="thumbs">${es.slice(0, 4).map(e => `<i style="--h:${tileHue(e.name)}" ${e.photoId ? `data-thumb="${esc(e.photoId)}"` : ''}></i>`).join('')}</span>
        <span class="v ${t ? '' : 'none'}">${t ? fmt(t.kcal) : '—'}</span>
      </button></li>`;
    }).join('')}</ul>
    <p class="hint">CalorieGallery keeps the last ${KEEP_DAYS} days. Older days are cleared automatically.</p>`;
}

async function fillThumbs() {
  for (const el of document.querySelectorAll('[data-thumb]')) {
    const url = await photoUrl(el.dataset.thumb);
    if (url) el.style.backgroundImage = `url("${url}")`;
  }
}

function settingsHtml() {
  const m = S.foodsMeta;
  const last = S.prefs.lastBackup ? new Date(S.prefs.lastBackup).toLocaleDateString() : 'never';
  return `
    <div class="panel">
      <h2>Daily target</h2>
      <p>Optional. Leave it empty to hide it.</p>
      <label class="field">Calories a day<input type="number" inputmode="numeric" min="0" max="20000" id="target" value="${S.prefs.target || ''}" placeholder="No target"></label>
      <label class="check"><input type="checkbox" id="macros" ${S.prefs.macros ? 'checked' : ''}> Show protein, carbs and fat</label>
    </div>
    <div class="panel">
      <h2>Your data</h2>
      <p>Everything stays on this device. Nothing is sent anywhere, and there is no account. The last ${KEEP_DAYS} days are kept; older days are cleared automatically.</p>
      <p>Last backup: ${esc(last)}. A backup has your entries and your foods, not photos.</p>
      <div class="btns"><button class="btn" data-act="export">Export backup</button>
        <label class="btn" style="text-align:center">Import backup<input type="file" accept="application/json,.json" id="importFile" class="sr"></label></div>
    </div>
    <div class="panel">
      <h2>About</h2>
      <p><strong>Beta.</strong> Still being tested, and things may change. Export a backup of anything you want to keep.</p>
      <p>Calorie numbers are estimates. This isn’t medical or diet advice.</p>
      <p>Food data: <a href="https://fdc.nal.usda.gov/" target="_blank" rel="noopener">USDA FoodData Central</a> (public domain)${m ? `, ${S.usda.length.toLocaleString()} foods, built ${esc(m.built)}` : ''}.
        ${m?.sample ? '<br><strong>Prototype:</strong> this is a small sample list with approximate values, until the full USDA list is generated.' : ''}</p>
      <p>Free and open source. <a href="https://github.com/TheCosmicKitchen/the-junk-drawer" target="_blank" rel="noopener">Source on GitHub</a>.</p>
    </div>`;
}

// ---------- add / edit sheet ----------

const sheet = $('#sheet');
let draft = null;   // what the sheet is working on

function openSheet(html) { sheet.innerHTML = html; if (!sheet.open) sheet.showModal(); sheet.querySelector('[autofocus]')?.focus(); }
function closeSheet() { sheet.close(); draft = null; }
sheet.addEventListener('close', () => { draft = null; });
sheet.addEventListener('click', e => { if (e.target === sheet) closeSheet(); });

const head = (title, back) => `<div class="sheet-head">${back ? `<button class="iconbtn" data-act="back" aria-label="Back">‹</button>` : ''}<h2 id="sheetTitle">${esc(title)}</h2><button class="iconbtn" data-act="close" aria-label="Close">×</button></div>`;

function openAdd(q = '') {
  draft = { mode: 'search' };
  openSheet(`${head('Add food')}
    <div class="sheet-body">
      <label class="field search">Search foods<input type="search" id="q" autofocus autocomplete="off" placeholder="banana, rice, chicken breast…" value="${esc(q)}"></label>
      <div class="btns"><button class="btn grow" data-act="quick">Quick add calories</button></div>
      <div id="results"></div>
    </div>`);
  showResults(q);
}

function showResults(q) {
  const box = $('#results');
  if (!box) return;
  if (!q.trim()) {
    const recent = [...S.mine].sort((a, b) => (b.lastUsed || 0) - (a.lastUsed || 0)).slice(0, 12);
    box.innerHTML = recent.length
      ? `<p class="hint">Your foods</p><ul class="results">${recent.map(f => resultHtml({ food: f, own: true })).join('')}</ul>`
      : `<p class="hint">Type to search ${S.usda.length ? S.usda.length.toLocaleString() + ' foods' : 'the food list'}. Foods you save show up here.</p>`;
    return;
  }
  const hits = searchFoods(q, { mine: S.mine, usda: S.usda });
  box.innerHTML = hits.length ? `<ul class="results">${hits.map(resultHtml).join('')}</ul>`
    : `<p class="hint">No match. Try fewer words, or use Quick add.</p>`;
}

function resultHtml({ food, own }) {
  const k = own ? `${fmt(food.kcal)} kcal / ${esc(food.serving)}` : food.portions[0]
    ? `${fmt(scaleFood(food, food.portions[0].grams).kcal)} kcal / ${esc(food.portions[0].label)}` : `${fmt(food.kcal)} kcal / 100 g`;
  return `<li><button data-pick="${esc(food.id)}"><span class="n">${esc(food.name)}${own ? '<span class="tag">yours</span>' : ''}</span><span class="k">${k}</span></button></li>`;
}

function pickFood(id) {
  const own = S.mine.find(f => f.id === id);
  const food = own || S.usda.find(f => f.id === id);
  if (!food) return;
  draft = { mode: 'portion', food, own: !!own, qty: 1, grams: own ? 0 : (food.portions[0]?.grams || 100), portion: own ? food.serving : (food.portions[0]?.label || '100 g'), photo: null };
  const opts = own ? '' : [...food.portions, { label: '100 g', grams: 100 }].map((p, i) =>
    `<option value="${i}">${esc(p.label)}${p.label === '100 g' ? '' : ` (${fmt(p.grams)} g)`}</option>`).join('') + `<option value="g">Grams…</option>`;
  openSheet(`${head(food.name, true)}
    <div class="sheet-body">
      ${own ? `<p class="hint">${fmt(food.kcal)} kcal per ${esc(food.serving)}</p>` : `<label class="field">Portion<select id="portion">${opts}</select></label>
      <label class="field" id="gramsField" hidden>Grams<input type="number" inputmode="decimal" min="0" id="grams" value="${draft.grams}"></label>`}
      <div class="field">How many
        <div class="stepper"><button data-act="minus" aria-label="Less">−</button><input type="number" inputmode="decimal" min="0" step="0.25" id="qty" value="1"><button data-act="plus" aria-label="More">+</button></div>
      </div>
      <div class="live" id="live"></div>
      ${photoPickHtml()}
      ${own ? '' : `<label class="check"><input type="checkbox" id="saveMine"> Save to your foods</label>`}
      <button class="btn primary" data-act="savePortion">Add to ${esc(dayLabel(S.day).toLowerCase() === 'today' ? 'today' : dayLabel(S.day))}</button>
    </div>`);
  updateLive();
}

function portionNumbers() {
  const d = draft, q = Math.max(0, +d.qty || 0);
  if (d.own) return { kcal: Math.round(d.food.kcal * q), p: +(d.food.p * q).toFixed(1), f: +(d.food.f * q).toFixed(1), c: +(d.food.c * q).toFixed(1) };
  return { ...scaleFood(d.food, d.grams * q), grams: Math.round(d.grams * q) };
}

function updateLive() {
  const n = portionNumbers();
  $('#live').innerHTML = `${fmt(n.kcal)} <small>kcal${S.prefs.macros ? ` · P ${n.p} · C ${n.c} · F ${n.f}` : ''}${n.grams ? ` · ${fmt(n.grams)} g` : ''}</small>`;
}

const photoPickHtml = (has = '') => `<div class="photo-pick">
  <span id="photoPrev">${has}</span>
  <label class="btn">${has ? 'Change photo' : 'Add a photo'}<input type="file" accept="image/*" capture="environment" id="photo" class="sr"></label>
  <span class="hint">Optional. Stays on this device.</span></div>`;

function openQuick() {
  draft = { mode: 'quick', photo: null };
  openSheet(`${head('Quick add', true)}
    <div class="sheet-body">
      <label class="field">What was it? (optional)<input id="qName" autocomplete="off" placeholder="Lunch"></label>
      <label class="field">Calories<input type="number" inputmode="numeric" min="0" id="qKcal" autofocus placeholder="About how many?"></label>
      ${S.prefs.macros ? `<div class="row"><label class="field">Protein g<input type="number" inputmode="decimal" min="0" id="qP"></label>
        <label class="field">Carbs g<input type="number" inputmode="decimal" min="0" id="qC"></label><label class="field">Fat g<input type="number" inputmode="decimal" min="0" id="qF"></label></div>` : ''}
      ${photoPickHtml()}
      <label class="check"><input type="checkbox" id="saveMine"> Save to your foods</label>
      <button class="btn primary" data-act="saveQuick">Add</button>
    </div>`);
}

async function openEdit(id) {
  const e = S.entries.find(x => x.id === id);
  if (!e) return;
  draft = { mode: 'edit', entry: e, photo: null };
  const url = e.photoId ? await photoUrl(e.photoId) : '';
  openSheet(`${head('Edit')}
    <div class="sheet-body">
      <label class="field">Name<input id="qName" value="${esc(e.name)}" autocomplete="off"></label>
      <label class="field">Calories<input type="number" inputmode="numeric" min="0" id="qKcal" value="${e.kcal}"></label>
      ${S.prefs.macros ? `<div class="row"><label class="field">Protein g<input type="number" inputmode="decimal" min="0" id="qP" value="${e.p ?? ''}"></label>
        <label class="field">Carbs g<input type="number" inputmode="decimal" min="0" id="qC" value="${e.c ?? ''}"></label><label class="field">Fat g<input type="number" inputmode="decimal" min="0" id="qF" value="${e.f ?? ''}"></label></div>` : ''}
      ${e.portion ? `<p class="hint">${esc(e.portion)}${e.grams ? ` · ${fmt(e.grams)} g` : ''}</p>` : ''}
      ${photoPickHtml(url ? `<img src="${url}" alt="">` : '')}
      <div class="btns"><button class="btn danger" data-act="delete">Delete</button><button class="btn primary grow" data-act="saveEdit">Save</button></div>
    </div>`);
}

// Shrinks a picked photo to 512 px on its longest side, as WebP where the browser can make it.
async function shrinkPhoto(file) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 512 / Math.max(bmp.width, bmp.height));
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  const blob = await new Promise(ok => c.toBlob(ok, 'image/webp', 0.8));
  return blob?.type === 'image/webp' ? blob : new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.82));
}

async function savePhoto() {
  if (!draft.photo) return undefined;
  const id = newId();
  await S.store.putPhoto(id, draft.photo);
  return id;
}

const numOr = (sel, d) => { const v = $(sel)?.value; return v === '' || v == null ? d : Math.max(0, +v); };
const at = () => (S.day === S.today ? Date.now() : new Date(S.day + 'T12:00').getTime());

async function addEntry(e, mine) {
  e.photoId = await savePhoto();
  if (!e.photoId) delete e.photoId;
  await S.store.putEntry(e);
  if (mine) {
    const ex = S.mine.find(f => f.id === mine.id) || mine;
    Object.assign(ex, { uses: (ex.uses || 0) + 1, lastUsed: Date.now() });
    await S.store.putFood(ex);
    if (!S.mine.includes(ex)) S.mine.push(ex);
  }
  closeSheet();
  await loadDay(); render();
  toast(`Added ${fmt(e.kcal)} kcal`);
}

async function savePortion() {
  const d = draft, n = portionNumbers();
  if (!n.kcal && !(+d.qty)) return;
  const e = { id: newId(), day: S.day, at: at(), name: d.food.name, kcal: n.kcal, source: d.food.id };
  Object.assign(e, { p: n.p, f: n.f, c: n.c });   // kept even when macros are hidden, so turning them on later shows them
  if (!d.own) { e.grams = n.grams; e.portion = `${+d.qty === 1 ? '' : d.qty + ' × '}${d.portion}`; }
  let mine = null;
  if (d.own) mine = d.food;
  else if ($('#saveMine')?.checked) mine = { id: 'mine:' + newId(), name: d.food.name, kcal: n.kcal, p: n.p, f: n.f, c: n.c, serving: e.portion || '1 serving', from: d.food.id };
  if (mine && !d.own) e.source = mine.id;
  await addEntry(e, mine);
}

async function saveQuick() {
  const kcal = numOr('#qKcal', null);
  if (kcal == null) { $('#qKcal').focus(); return; }
  const name = $('#qName').value.trim().slice(0, 120);
  const e = { id: newId(), day: S.day, at: at(), name, kcal: Math.round(kcal), source: 'quick' };
  for (const [k, s] of [['p', '#qP'], ['c', '#qC'], ['f', '#qF']]) { const v = numOr(s, null); if (v != null) e[k] = v; }
  let mine = null;
  if ($('#saveMine').checked) {
    mine = { id: 'mine:' + newId(), name: name || 'My food', kcal: e.kcal, p: e.p || 0, f: e.f || 0, c: e.c || 0, serving: '1 serving' };
    e.source = mine.id;
  }
  await addEntry(e, mine);
}

async function saveEdit() {
  const e = { ...draft.entry, name: $('#qName').value.trim().slice(0, 120), kcal: Math.round(numOr('#qKcal', draft.entry.kcal)) };
  for (const [k, s] of [['p', '#qP'], ['c', '#qC'], ['f', '#qF']]) if ($(s)) { const v = numOr(s, null); if (v == null) delete e[k]; else e[k] = v; }
  const pid = await savePhoto();
  if (pid) e.photoId = pid;
  await S.store.putEntry(e);
  closeSheet(); await loadDay(); render();
}

async function deleteEntry() {
  const e = draft.entry;
  await S.store.putEntry({ ...e, deleted: true, at: e.at });
  closeSheet(); await loadDay(); render();
  toast(`Deleted ${e.name || 'entry'}`, async () => { await S.store.putEntry({ ...e }); await loadDay(); render(); });
}

// ---------- backup ----------

async function exportBackup() {
  const data = { app: 'CalorieGallery', v: 1, exported: new Date().toISOString(),
    entries: await S.store.allEntries(), foods: await S.store.allFoods(), prefs: { target: S.prefs.target, macros: S.prefs.macros } };
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `calorie-gallery-${S.today}.json` });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  S.prefs.lastBackup = Date.now(); await S.store.setPref('lastBackup', S.prefs.lastBackup);
  render();
}

async function importBackup(file) {
  let data;
  try { data = JSON.parse(await file.text()); } catch { toast('That file isn’t a CalorieGallery backup.'); return; }
  if (data?.app !== 'CalorieGallery' || !Array.isArray(data.entries)) { toast('That file isn’t a CalorieGallery backup.'); return; }
  const cutoff = oldestKept(S.today);
  const incoming = data.entries.map(cleanEntry).filter(e => e && e.day >= cutoff);
  const foods = (Array.isArray(data.foods) ? data.foods : []).filter(f => f && typeof f.id === 'string' && f.name && Number.isFinite(+f.kcal))
    .map(f => ({ id: f.id.slice(0, 64), name: String(f.name).slice(0, 120), kcal: +f.kcal, p: +f.p || 0, f: +f.f || 0, c: +f.c || 0,
      serving: String(f.serving || '1 serving').slice(0, 60), uses: +f.uses || 0, lastUsed: +f.lastUsed || 0 }));
  const m = mergeById(await S.store.allEntries(), incoming);
  const fm = mergeById(S.mine, foods);
  if (!confirm(`Import ${m.added} new and ${m.updated} updated entries, and ${fm.added} foods? Entries older than ${KEEP_DAYS} days are skipped.`)) return;
  for (const e of m.rows) await S.store.putEntry(e);
  for (const f of fm.rows) await S.store.putFood(f);
  S.mine = await S.store.allFoods();
  await loadDay(); render();
  toast('Backup imported');
}

// ---------- events ----------

document.addEventListener('click', async ev => {
  const b = ev.target.closest('button, [data-view]');
  if (!b) return;
  if (b.dataset.view) { S.view = b.dataset.view; if (S.view === 'today') await loadDay(); render(); window.scrollTo(0, 0); return; }
  if (b.dataset.edit) return openEdit(b.dataset.edit);
  if (b.dataset.pick) return pickFood(b.dataset.pick);
  if (b.dataset.day) { S.day = b.dataset.day; S.view = 'today'; await loadDay(); render(); window.scrollTo(0, 0); return; }
  switch (b.dataset.act) {
    case 'prev': S.day = addDays(S.day, -1); await loadDay(); return render();
    case 'next': S.day = addDays(S.day, 1); await loadDay(); return render();
    case 'close': return closeSheet();
    case 'back': return openAdd();
    case 'quick': return openQuick();
    case 'minus': case 'plus': {
      // Whole steps above 1, quarter steps below it (half a banana, a quarter of a pizza).
      const q = $('#qty'), v = +q.value || 0, up = b.dataset.act === 'plus';
      const step = up ? (v >= 1 ? 1 : 0.25) : (v > 1 ? 1 : 0.25);
      q.value = Math.max(0.25, v + (up ? step : -step));
      draft.qty = +q.value; return updateLive();
    }
    case 'savePortion': return savePortion();
    case 'saveQuick': return saveQuick();
    case 'saveEdit': return saveEdit();
    case 'delete': return deleteEntry();
    case 'export': return exportBackup();
  }
});
$('#fab').addEventListener('click', () => openAdd());

document.addEventListener('input', ev => {
  const t = ev.target;
  if (t.id === 'q') showResults(t.value);
  if (t.id === 'qty') { draft.qty = +t.value; updateLive(); }
  if (t.id === 'grams') { draft.grams = Math.max(0, +t.value || 0); draft.portion = `${fmt(draft.grams)} g`; updateLive(); }
  if (t.id === 'target') { S.prefs.target = Math.max(0, Math.round(+t.value || 0)); S.store.setPref('target', S.prefs.target); }
});

document.addEventListener('change', async ev => {
  const t = ev.target;
  if (t.id === 'portion') {
    const g = t.value === 'g';
    $('#gramsField').hidden = !g;
    if (g) { draft.grams = +$('#grams').value || 100; draft.portion = `${fmt(draft.grams)} g`; $('#grams').focus(); }
    else { const p = [...draft.food.portions, { label: '100 g', grams: 100 }][+t.value]; draft.grams = p.grams; draft.portion = p.label; }
    updateLive();
  }
  if (t.id === 'macros') { S.prefs.macros = t.checked; await S.store.setPref('macros', t.checked); }
  if (t.id === 'photo' && t.files[0]) {
    try {
      draft.photo = await shrinkPhoto(t.files[0]);
      $('#photoPrev').innerHTML = `<img src="${URL.createObjectURL(draft.photo)}" alt="">`;
    } catch { toast('Couldn’t read that photo.'); }
  }
  if (t.id === 'importFile' && t.files[0]) { await importBackup(t.files[0]); t.value = ''; }
});

document.addEventListener('keydown', ev => {
  if (ev.key !== 'Enter' || !sheet.open) return;
  if (ev.target.id === 'q') { sheet.querySelector('[data-pick]')?.click(); }
  else if (draft?.mode === 'quick' && ev.target.tagName === 'INPUT') saveQuick();
});

let toastTimer;
function toast(msg, undo) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button>Undo</button>' : ''}`;
  t.hidden = false;
  if (undo) t.querySelector('button').onclick = () => { t.hidden = true; undo(); };
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, undo ? 6000 : 2500);
}

// ---------- demo ----------

function demoData() {
  const today = dayKey(), t = (d, h, m) => { const [y, mo, da] = d.split('-').map(Number); return new Date(y, mo - 1, da, h, m).getTime(); };
  const y1 = addDays(today, -1), y2 = addDays(today, -2);
  const e = (day, h, m, name, kcal, p, c, f) => ({ id: newId(), day, at: t(day, h, m), name, kcal, p, c, f, source: 'demo' });
  return {
    entries: [
      e(today, 7, 40, 'Oatmeal with banana', 310, 9, 58, 5), e(today, 12, 15, 'Chicken rice bowl', 640, 42, 70, 16), e(today, 15, 30, 'Greek yogurt', 150, 15, 9, 4),
      e(y1, 8, 0, 'Scrambled eggs, toast', 420, 22, 30, 22), e(y1, 13, 0, 'Turkey sandwich', 520, 32, 48, 18), e(y1, 19, 10, 'Salmon, potatoes, broccoli', 690, 40, 52, 30), e(y1, 21, 0, 'Apple', 95, 0.5, 25, 0.3),
      e(y2, 9, 0, 'Peanut butter toast', 380, 14, 34, 20), e(y2, 18, 30, 'Pasta with meat sauce', 760, 34, 95, 24),
    ],
    foods: [{ id: 'mine:demo1', name: 'Usual breakfast', kcal: 310, p: 9, f: 5, c: 58, serving: '1 bowl', uses: 12, lastUsed: Date.now() }],
  };
}

start();
