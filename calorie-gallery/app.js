// CalorieGallery: screens and events. All numbers come from logic.js; all saving goes through store.js.
import { dayKey, addDays, dayTotals, scaleFood, searchFoods, weekAverage, tileHue, mergeById, cleanEntry, newId,
  KEEP_DAYS, oldestKept, keptDays, emojiFor, SCAN_DAYS, scanFresh,
  copyEntry, mealName, mealFromEntries, entriesFromMeal, recentItems, cleanFood, ring, prepOf, variants, parseAmount, OZ } from './logic.js';
import { idbStore, memoryStore } from './store.js';
import { loadFoods } from './foods.js';
import { startScanner, lookupBarcode } from './scan.js';
import { validBarcode } from './logic.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Math.round(n).toLocaleString();
const demo = new URLSearchParams(location.search).has('demo');

const S = {
  store: null, view: 'today', day: dayKey(), today: dayKey(),
  usda: [], foodsMeta: null, mine: [], entries: [], prefs: { target: 0, tP: 0, tC: 0, tF: 0, macros: true, lastBackup: 0 },   // protein, carbs and fat shown unless switched off
  photoUrls: new Map(),
  select: null,   // a Set of entry ids while choosing cards on Today
};

// ---------- start ----------

async function start() {
  S.store = demo ? memoryStore(demoData()) : await idbStore().catch(() => null);
  if (!S.store) { S.store = memoryStore(); toast('This browser can’t save. Nothing will be kept.'); }
  $('#demoPill').hidden = !demo;
  for (const k of ['target', 'tP', 'tC', 'tF', 'macros', 'lastBackup']) S.prefs[k] = await S.store.getPref(k, S.prefs[k]);
  // The backup reminder counts from your last backup, or from the day you started.
  if (demo) Object.assign(S.prefs, { target: 2000, tP: 140, tC: 220, tF: 70 });   // so the demo shows the rings
  S.prefs.since = await S.store.getPref('since', 0);
  if (!S.prefs.since) { S.prefs.since = Date.now(); await S.store.setPref('since', S.prefs.since); }
  await S.store.pruneBefore(oldestKept(S.today));
  await S.store.pruneScans(Date.now() - SCAN_DAYS * 864e5);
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
  await S.store.pruneScans(Date.now() - SCAN_DAYS * 864e5);
  await loadDay(); render();
});

// ---------- screens ----------

function render() {
  document.querySelectorAll('nav.tabs button').forEach(b => b.dataset.view === S.view ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  if (S.view !== 'today') S.select = null;
  $('#fab').hidden = S.view !== 'today' || !!S.select;
  $('#selbar').hidden = !S.select;
  if (S.select) $('#selbar').innerHTML = selbarHtml();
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
  const backupDue = S.store.kind === 'device' && t.count && Date.now() - Math.max(S.prefs.lastBackup || 0, S.prefs.since || 0) > 14 * 864e5;
  return `
    <div class="daynav">
      <button class="iconbtn" data-act="prev" aria-label="Previous day" ${S.day <= oldestKept(S.today) ? 'disabled' : ''}>‹</button>
      <h1>${esc(dayLabel(S.day))}</h1>
      <button class="iconbtn" data-act="next" aria-label="Next day" ${S.day >= S.today ? 'disabled' : ''}>›</button>
    </div>
    ${totalsHtml(t)}
    ${backupDue ? `<div class="banner">It’s been a while since your last backup.<button data-view="settings">Back up</button></div>` : ''}
    ${S.entries.length ? `<div class="tools">${S.select
        ? `<span>${S.select.size ? `${S.select.size} selected` : 'Tap cards to select'}</span><button data-act="selAll">All</button><button data-act="selDone">Done</button>`
        : `<button data-act="select">Select</button>`}</div>
      <div class="gallery${S.select ? ' selecting' : ''}">${S.entries.map(cardHtml).join('')}</div>`
      : `<div class="empty"><b>Nothing on the wall yet</b>Tap + to add what you ate.</div>`}`;
}

// The day's totals. With targets set, a ring for each (calories big, then protein, carbs, fat);
// without, the plain total and a macros line.
const RINGS = [['kcal', 'target', 'Calories', ''], ['p', 'tP', 'Protein', ' g'], ['c', 'tC', 'Carbs', ' g'], ['f', 'tF', 'Fat', ' g']];
function totalsHtml(t) {
  const set = RINGS.filter(([, k]) => +S.prefs[k] > 0 && (k === 'target' || S.prefs.macros));
  if (!set.length) return `<div class="total">
      <span class="big" data-testid="total">${fmt(t.kcal)}</span><span class="unit">kcal</span>
      ${S.prefs.macros ? `<div class="macros">Protein ${t.p} g · Carbs ${t.c} g · Fat ${t.f} g</div>` : ''}
    </div>`;
  const shown = new Set(set.map(([v]) => v));
  const rest = S.prefs.macros ? RINGS.slice(1).filter(([v]) => !shown.has(v)).map(([v, , label]) => `${label} ${t[v]} g`) : [];
  return `<div class="total rings">
      ${!shown.has('kcal') ? `<div class="plain"><span class="big" data-testid="total">${fmt(t.kcal)}</span><span class="unit">kcal</span></div>` : ''}
      ${set.map(([v, k, label, unit]) => ringHtml(v, label, t[v], +S.prefs[k], unit)).join('')}
      ${rest.length ? `<div class="macros">${rest.join(' · ')}</div>` : ''}
    </div>`;
}

function ringHtml(v, label, value, target, unit) {
  const r = ring(value, target), C = 2 * Math.PI * 42;
  const big = v === 'kcal';
  const shown = big ? fmt(value) : (Math.round(value * 10) / 10).toString();
  return `<figure class="ring r-${v}${big ? ' big' : ''}" aria-label="${label}: ${shown}${unit} of ${fmt(target)}${unit}">
      <svg viewBox="0 0 100 100" aria-hidden="true"><circle class="track" cx="50" cy="50" r="42"/>
        <circle class="fill" cx="50" cy="50" r="42" stroke-dasharray="${(r.frac * C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 50 50)"/></svg>
      <div class="in">${big ? `<b data-testid="total">${shown}</b>` : `<b>${shown}</b>`}<small>of ${fmt(target)}${unit}</small></div>
      <figcaption>${label}<small>${r.left === 0 ? 'at target' : r.over ? `${fmt(r.left)}${unit} past target` : `${fmt(r.left)}${unit} to target`}</small></figcaption>
    </figure>`;
}

function selbarHtml() {
  const n = S.select.size, copyLabel = S.day === S.today ? 'Log again' : 'Copy to today';
  return `<div class="wrap"><button class="btn primary" data-act="selCopy" ${n ? '' : 'disabled'}>${copyLabel}</button>
    <button class="btn" data-act="selMeal" ${n ? '' : 'disabled'}>Save as meal</button>
    <button class="btn danger" data-act="selDelete" ${n ? '' : 'disabled'}>Delete</button></div>`;
}

// A card with no photo: the picture is split into one coloured band per matched emoji, with the name across the bottom.
function emojiTile(name) {
  const es = emojiFor(name);
  return `<div class="split" aria-hidden="true">${es.map(x => `<span style="--h:${tileHue(x)}">${x}</span>`).join('')}</div>
    <span class="label">${esc(name || 'Food')}</span>`;
}

function cardHtml(e) {
  const time = new Date(e.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const sel = S.select ? ` aria-pressed="${S.select.has(e.id)}"` : '';
  return `<button class="card" data-edit="${esc(e.id)}"${sel} aria-label="${esc(e.name || 'Food')}, ${fmt(e.kcal)} kcal, ${time}">
    <div class="pic" ${e.photoId ? `data-photo="${esc(e.photoId)}"` : ''}>${emojiTile(e.name)}</div>
    <div class="plaque">${e.photoId ? `<span class="name">${esc(e.name || 'Food')}</span>` : ''}<span class="kc">${fmt(e.kcal)} kcal</span><span class="time">${time}</span></div>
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
        <span class="thumbs">${es.slice(0, 4).map(e => { const x = emojiFor(e.name, 1)[0]; return `<i style="--h:${tileHue(x)}" ${e.photoId ? `data-thumb="${esc(e.photoId)}"` : ''}>${x}</i>`; }).join('')}</span>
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
      <h2>Daily targets</h2>
      <p>All optional. Each one you set gets a ring on Today. Leave a box empty to skip it.</p>
      <label class="field">Calories<input type="number" inputmode="numeric" min="0" max="20000" id="target" data-pref="target" value="${S.prefs.target || ''}" placeholder="No target"></label>
      <div class="row"><label class="field">Protein g<input type="number" inputmode="numeric" min="0" max="1000" data-pref="tP" value="${S.prefs.tP || ''}" placeholder="\u2014"></label>
        <label class="field">Carbs g<input type="number" inputmode="numeric" min="0" max="2000" data-pref="tC" value="${S.prefs.tC || ''}" placeholder="\u2014"></label>
        <label class="field">Fat g<input type="number" inputmode="numeric" min="0" max="1000" data-pref="tF" value="${S.prefs.tF || ''}" placeholder="\u2014"></label></div>
      <label class="check"><input type="checkbox" id="macros" ${S.prefs.macros ? 'checked' : ''}> Show protein, carbs and fat</label>
    </div>
    <div class="panel">
      <h2>Your foods and meals</h2>
      ${S.mine.length ? `<ul class="mine">${[...S.mine].sort((a, b) => a.name.localeCompare(b.name)).map(f => `<li>
        <span><b>${esc(f.name)}</b>${f.kind === 'meal' ? '<span class="tag">meal</span>' : ''}<small>${fmt(f.kcal)} kcal \u00b7 ${esc(f.serving)}</small></span>
        <button class="iconbtn" data-delfood="${esc(f.id)}" aria-label="Delete ${esc(f.name)}">\u00d7</button></li>`).join('')}</ul>`
        : '<p>Nothing saved yet. Tick \u201cSave to your foods\u201d when adding, or select cards on Today and tap Save as meal.</p>'}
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
      <p>Scanned products: <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener">Open Food Facts</a>. Contains data from Open Food Facts, available under the <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener">Open Database License</a>. Only the barcode number is sent, once per scan.</p>
      <p>Free and open source. <a href="https://github.com/TheCosmicKitchen/the-junk-drawer" target="_blank" rel="noopener">Source on GitHub</a>.</p>
    </div>`;
}

// ---------- add / edit sheet ----------

const sheet = $('#sheet');
let draft = null;   // what the sheet is working on

function openSheet(html) { sheet.innerHTML = html; if (!sheet.open) sheet.showModal(); sheet.querySelector('[autofocus]')?.focus(); }
function closeSheet() { sheet.close(); }
sheet.addEventListener('close', () => { stopCamera(); draft = null; });
sheet.addEventListener('click', e => { if (e.target === sheet) closeSheet(); });

const head = (title, back) => `<div class="sheet-head">${back ? `<button class="iconbtn" data-act="back" aria-label="Back">‹</button>` : ''}<h2 id="sheetTitle">${esc(title)}</h2><button class="iconbtn" data-act="close" aria-label="Close">×</button></div>`;

function openAdd(q = '') {
  draft = { mode: 'search', recent: [] };
  openSheet(`${head('Add food')}
    <div class="sheet-body">
      <label class="field search">Search foods<input type="search" id="q" autofocus autocomplete="off" placeholder="banana, rice, chicken breast…" value="${esc(q)}"></label>
      <div class="btns"><button class="btn grow" data-act="scan">Scan barcode</button><button class="btn grow" data-act="quick">Quick add calories</button></div>
      <div id="results"></div>
    </div>`);
  showResults(q);
  S.store.allEntries().then(all => { if (draft?.mode !== 'search') return; draft.recent = recentItems(all, S.today); if (!$('#q').value.trim()) showResults(''); });
}

function showResults(q) {
  const box = $('#results');
  if (!box) return;
  if (!q.trim()) {
    const byUse = [...S.mine].sort((a, b) => (b.lastUsed || 0) - (a.lastUsed || 0));
    const meals = byUse.filter(f => f.kind === 'meal').slice(0, 6), foods = byUse.filter(f => f.kind !== 'meal').slice(0, 8);
    const recent = draft.recent || [];
    const parts = [];
    if (recent.length) parts.push(`<p class="hint">Recent \u00b7 tap to log again</p><ul class="results">${recent.map((e, i) =>
      `<li><button data-relog="${i}"><span class="n">${emojiFor(e.name, 1)[0]} ${esc(e.name || 'Food')}</span><span class="k">${fmt(e.kcal)} kcal</span></button></li>`).join('')}</ul>`);
    if (meals.length) parts.push(`<p class="hint">Your meals</p><ul class="results">${meals.map(f => resultHtml({ food: f, own: true })).join('')}</ul>`);
    if (foods.length) parts.push(`<p class="hint">Your foods</p><ul class="results">${foods.map(f => resultHtml({ food: f, own: true })).join('')}</ul>`);
    box.innerHTML = parts.join('') || `<p class="hint">Type to search ${S.usda.length ? S.usda.length.toLocaleString() + ' foods' : 'the food list'}. What you eat and save shows up here.</p>`;
    return;
  }
  const hits = searchFoods(q, { mine: S.mine, usda: S.usda });
  box.innerHTML = hits.length ? `<ul class="results">${hits.map(resultHtml).join('')}</ul>`
    : `<p class="hint">No match. Try fewer words, or use Quick add.</p>`;
}

function resultHtml({ food, own }) {
  const k = own ? `${fmt(food.kcal)} kcal / ${esc(food.serving)}` : food.portions[0]
    ? `${fmt(scaleFood(food, food.portions[0].grams).kcal)} kcal / ${esc(food.portions[0].label)}` : `${fmt(food.kcal)} kcal / 100 g`;
  const pr = own ? null : prepOf(food.name);
  return `<li><button data-pick="${esc(food.id)}"><span class="n">${esc(food.name)}${pr ? `<span class="tag prep-${pr.key}">${pr.label}</span>` : ''}${own ? `<span class="tag">${food.kind === 'meal' ? 'meal' : 'yours'}</span>` : ''}</span><span class="k">${k}</span></button></li>`;
}

function pickFood(id) {
  const own = S.mine.find(f => f.id === id);
  const food = own || S.usda.find(f => f.id === id);
  if (own?.kind === 'meal') showMeal(own);
  else if (food) showFood(food, !!own);
}

// A saved meal: every item ticked; untick what you skipped this time, then add them all.
function showMeal(meal) {
  draft = { mode: 'meal', meal };
  openSheet(`${head(meal.name, true)}
    <div class="sheet-body">
      <ul class="results meal-items">${meal.items.map((it, i) => `<li><label class="check"><input type="checkbox" data-item="${i}" checked>
        <span class="n">${emojiFor(it.name, 1)[0]} ${esc(it.name || 'Food')}</span><span class="k">${fmt(it.kcal)} kcal</span></label></li>`).join('')}</ul>
      <div class="live" id="live"></div>
      <button class="btn primary" data-act="saveMeal">Add to ${esc(S.day === S.today ? 'today' : dayLabel(S.day))}</button>
    </div>`);
  updateMealLive();
}
const mealChosen = () => draft.meal.items.filter((_, i) => sheet.querySelector(`[data-item="${i}"]`)?.checked);
function updateMealLive() {
  const t = dayTotals(mealChosen());
  $('#live').innerHTML = `${fmt(t.kcal)} <small>kcal${S.prefs.macros ? ` \u00b7 P ${t.p} \u00b7 C ${t.c} \u00b7 F ${t.f}` : ''} \u00b7 ${t.count} item${t.count === 1 ? '' : 's'}</small>`;
}
async function saveMeal() {
  const items = mealChosen();
  if (!items.length) return;
  const es = entriesFromMeal({ items }, { day: S.day, at: at() });
  for (const e of es) await S.store.putEntry(e);
  Object.assign(draft.meal, { uses: (draft.meal.uses || 0) + 1, lastUsed: Date.now() });
  await S.store.putFood(draft.meal);
  closeSheet(); await loadDay(); render();
  toast(`Added ${draft?.meal?.name || 'meal'}: ${fmt(dayTotals(es).kcal)} kcal`, async () => { for (const e of es) await S.store.putEntry({ ...e, deleted: true }); await loadDay(); render(); });
}

// The portion sheet for one food: built-in (per 100 g), scanned (per 100 g) or yours (per serving).
// One amount box (1.5, 1/2, 1 1/2 all work) and a unit: the food's portions, or a weight in g or oz.
const portionUnits = food => [...food.portions.map(p => ({ label: p.label, grams: p.grams })),
  { label: 'g', grams: 1, weight: true }, { label: 'oz', grams: OZ, weight: true }];
const unitName = u => u.weight ? u.label : u.label.replace(/^1 /, '');

function showFood(food, own) {
  const units = own ? [{ label: food.serving || '1 serving', grams: 0 }] : portionUnits(food);
  const unit = own || food.portions.length ? 0 : units.findIndex(u => u.label === 'g');
  draft = { mode: 'portion', food, own, units, unit, amount: units[unit].weight ? 100 : 1, photo: null };
  const pr = own ? null : prepOf(food.name);
  const vs = own ? [] : variants(food, S.usda);
  openSheet(`${head(food.name, true)}
    <div class="sheet-body">
      ${vs.length ? `<div class="variants" role="group" aria-label="How it was prepared">${vs.map(v =>
        `<button data-variant="${esc(v.food.id)}" class="${v.food.id === food.id ? 'on' : ''}" aria-pressed="${v.food.id === food.id}">${v.label}<small>${fmt(v.food.kcal)} kcal / 100 g</small></button>`).join('')}</div>`
        : pr ? `<p class="hint"><span class="tag prep-${pr.key}">${pr.label}</span></p>` : ''}
      ${pr?.key === 'dry' ? `<p class="hint">Weighed dry, before cooking. Cooked, it weighs about 2 to 3 times as much.</p>` : ''}
      ${own ? `<p class="hint">${fmt(food.kcal)} kcal per ${esc(food.serving)}</p>` : ''}
      <div class="field">Amount
        <div class="amount">
          <div class="stepper"><button data-act="minus" aria-label="Less">−</button><input type="text" inputmode="decimal" id="amount" value="${draft.amount}" aria-label="Amount" autocomplete="off"><button data-act="plus" aria-label="More">+</button></div>
          ${own ? `<span class="unit-own">${esc(unitName(units[0]))}</span>` : `<select id="unit" aria-label="Unit">${units.map((u, i) =>
            `<option value="${i}"${i === unit ? ' selected' : ''}>${esc(unitName(u))}${u.weight ? '' : ` (${fmt(u.grams)} g)`}</option>`).join('')}</select>`}
        </div>
      </div>
      <div class="live" id="live"></div>
      ${food.url ? `<p class="hint">From <a href="${esc(food.url)}" target="_blank" rel="noopener">Open Food Facts</a>. Numbers there are added by volunteers, so check they look right.</p>` : ''}
      ${photoPickHtml()}
      ${own ? '' : `<label class="check"><input type="checkbox" id="saveMine"> Save to your foods</label>`}
      <button class="btn primary" data-act="savePortion">Add to ${esc(dayLabel(S.day).toLowerCase() === 'today' ? 'today' : dayLabel(S.day))}</button>
    </div>`);
  updateLive();
}

// What the amount box means right now: grams eaten, and the words for the log ("1.5 cup", "150 g", "2 × 1 bar").
function portionNumbers() {
  const d = draft, q = Math.max(0, d.amount || 0), u = d.units[d.unit];
  if (d.own) return { kcal: Math.round(d.food.kcal * q), p: +(d.food.p * q).toFixed(1), f: +(d.food.f * q).toFixed(1), c: +(d.food.c * q).toFixed(1) };
  const grams = u.grams * q;
  return { ...scaleFood(d.food, grams), grams: Math.round(grams) };
}
function portionLabel() {
  const d = draft, q = +(+d.amount).toFixed(2), u = d.units[d.unit];
  if (u.weight) return `${q} ${u.label}`;
  if (q === 1) return u.label;
  return /^1 /.test(u.label) ? `${q} ${u.label.slice(2)}` : `${q} × ${u.label}`;
}

function updateLive() {
  const n = portionNumbers();
  $('#live').innerHTML = `${fmt(n.kcal)} <small>kcal${S.prefs.macros ? ` · P ${n.p} · C ${n.c} · F ${n.f}` : ''}${n.grams ? ` · ${fmt(n.grams)} g` : ''}</small>`;
}

// Switching unit keeps the same amount of food: 1 cup (200 g) becomes 200 g, or 7.1 oz.
function setUnit(i) {
  const d = draft, from = d.units[d.unit], to = d.units[i], grams = from.grams * (d.amount || 0);
  d.unit = i;
  if (grams) d.amount = to.label === 'g' ? Math.round(grams) : +(grams / to.grams).toFixed(to.weight ? 1 : 2);
  $('#amount').value = d.amount;
  updateLive();
}

const photoPickHtml = (has = '') => `<div class="photo-pick">
  <span id="photoPrev">${has}</span>
  <label class="btn">${has ? 'Change photo' : 'Add a photo'}<input type="file" accept="image/*" capture="environment" id="photo" class="sr"></label>
  <span class="hint">Optional. Stays on this device.</span></div>`;

function openQuick(barcode = '') {
  draft = { mode: 'quick', photo: null, barcode };
  openSheet(`${head(barcode ? 'New product' : 'Quick add', true)}
    <div class="sheet-body">
      ${barcode ? `<p class="hint">Open Food Facts doesn\u2019t have calories for ${esc(barcode)}. Add it once from the label and it\u2019s remembered for next time.</p>` : ''}
      <label class="field">What was it? (optional)<input id="qName" autocomplete="off" placeholder="Lunch"></label>
      <label class="field">Calories<input type="number" inputmode="numeric" min="0" id="qKcal" autofocus placeholder="About how many?"></label>
      ${S.prefs.macros ? `<div class="row"><label class="field">Protein g<input type="number" inputmode="decimal" min="0" id="qP"></label>
        <label class="field">Carbs g<input type="number" inputmode="decimal" min="0" id="qC"></label><label class="field">Fat g<input type="number" inputmode="decimal" min="0" id="qF"></label></div>` : ''}
      ${photoPickHtml()}
      <label class="check"><input type="checkbox" id="saveMine" ${barcode ? 'checked' : ''}> Save to your foods</label>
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
      ${e.source?.startsWith('off:') ? `<p class="hint">From <a href="https://world.openfoodfacts.org/product/${esc(e.source.slice(4))}" target="_blank" rel="noopener">Open Food Facts</a></p>` : ''}
      ${e.portion ? `<p class="hint">${esc(e.portion)}${e.grams ? ` · ${fmt(e.grams)} g` : ''}</p>` : ''}
      ${photoPickHtml(url ? `<img src="${url}" alt="">` : '')}
      <div class="btns"><button class="btn" data-act="logAgain">${S.day === S.today ? 'Log again' : 'Copy to today'}</button>
        <button class="btn" data-act="saveToMine" ${S.mine.some(f => f.name === e.name && f.kcal === e.kcal) ? 'disabled' : ''}>Save to your foods</button></div>
      <div class="btns"><button class="btn danger" data-act="delete">Delete</button><button class="btn primary grow" data-act="saveEdit">Save</button></div>
    </div>`);
}

// ---------- barcode ----------

let stopCam = null;
function stopCamera() { if (stopCam) { stopCam(); stopCam = null; } }

async function openScan() {
  draft = { mode: 'scan' };
  openSheet(`${head('Scan barcode', true)}
    <div class="sheet-body">
      <div class="viewfinder"><video id="cam" playsinline muted></video><i aria-hidden="true"></i></div>
      <p class="hint" id="scanMsg">Point the camera at the barcode.</p>
      <div class="row"><label class="field">Or type the number<input id="code" inputmode="numeric" autocomplete="off" placeholder="e.g. 0123456789012"></label>
        <button class="btn" data-act="lookup" style="flex:none">Look up</button></div>
    </div>`);
  try {
    stopCam = await startScanner($('#cam'), code => { stopCam = null; findBarcode(code); });
    if (draft?.mode !== 'scan') stopCamera();   // the sheet closed while the camera was starting
  } catch (err) {
    const m = $('#scanMsg');
    if (m) m.textContent = err?.name === 'NotAllowedError' ? 'Camera permission was refused. Type the number instead.'
      : err?.name === 'NotFoundError' ? 'No camera found. Type the number instead.' : 'The camera couldn\u2019t start. Type the number instead.';
    $('.viewfinder')?.setAttribute('hidden', '');
  }
}

function lookupTyped() {
  const code = $('#code').value.replace(/\D/g, '');
  if (!validBarcode(code)) { $('#scanMsg').textContent = 'That doesn\u2019t look like a barcode. Check the digits under the bars.'; return; }
  stopCamera();
  findBarcode(code);
}

// Your own food with this barcode first, then what we saw last time, then one request to Open Food Facts.
async function findBarcode(code) {
  const mine = S.mine.find(f => f.barcode === code);
  if (mine) return showFood(mine, true);
  const cached = await S.store.getScan(code);
  const useCached = () => cached.food ? showFood(cached.food, false) : openQuick(code);
  if (scanFresh(cached)) return useCached();
  const msg = $('#scanMsg');
  if (msg) msg.textContent = `Looking up ${code}\u2026`;
  try {
    const food = await lookupBarcode(code);
    await S.store.putScan(code, food);
    if (draft?.mode !== 'scan') return;   // closed while looking up
    food ? showFood(food, false) : openQuick(code);
  } catch (err) {
    if (cached && draft?.mode === 'scan') return useCached();   // a week-old answer beats none
    if (!$('#scanMsg')) return;
    $('#scanMsg').textContent = err.busy ? 'Open Food Facts is busy. Try again in a minute.'
      : navigator.onLine === false ? 'You\u2019re offline. Scanning needs a connection for anything you haven\u2019t scanned this week.' : 'The lookup didn\u2019t work. Try again, or use Quick add.';
    $('#code').value = code;
  }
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
  if (!n.kcal && !(d.amount > 0)) return;
  const e = { id: newId(), day: S.day, at: at(), name: d.food.name, kcal: n.kcal, source: d.food.id };
  Object.assign(e, { p: n.p, f: n.f, c: n.c });   // kept even when macros are hidden, so turning them on later shows them
  if (!d.own) { e.grams = n.grams; e.portion = portionLabel(); }
  else if (d.amount !== 1) e.portion = portionLabel();
  let mine = null;
  if (d.own) mine = d.food;
  else if ($('#saveMine')?.checked) mine = { id: 'mine:' + newId(), name: d.food.name, kcal: n.kcal, p: n.p, f: n.f, c: n.c, serving: e.portion || '1 serving', from: d.food.id, ...(d.food.barcode ? { barcode: d.food.barcode } : {}) };
  if (mine && !d.own) e.source = mine.id;
  await addEntry(e, mine);
}

async function saveQuick() {
  const kcal = numOr('#qKcal', null);
  if (kcal == null) { $('#qKcal').focus(); return; }
  const name = $('#qName').value.trim().slice(0, 120);
  const e = { id: newId(), day: S.day, at: at(), name, kcal: Math.round(kcal), source: 'quick' };
  if (draft.barcode) e.barcode = draft.barcode;
  for (const [k, s] of [['p', '#qP'], ['c', '#qC'], ['f', '#qF']]) { const v = numOr(s, null); if (v != null) e[k] = v; }
  let mine = null;
  if ($('#saveMine').checked) {
    mine = { id: 'mine:' + newId(), name: name || 'My food', kcal: e.kcal, p: e.p || 0, f: e.f || 0, c: e.c || 0, serving: '1 serving' };
    if (draft.barcode) mine.barcode = draft.barcode;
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

// ---------- repeating ----------

// Copies entries to today, each with its own copy of its photo (so clearing old days never takes it away).
async function copyToToday(entries) {
  const base = Date.now(), out = [];
  for (const [i, e] of entries.entries()) {
    const c = copyEntry(e, { day: S.today, at: base + i });
    if (e.photoId) { const blob = await S.store.getPhoto(e.photoId); if (blob) { c.photoId = newId(); await S.store.putPhoto(c.photoId, blob); } }
    await S.store.putEntry(c); out.push(c);
  }
  return out;
}

async function relog(entries, msg) {
  const copies = await copyToToday(entries);
  S.select = null; S.day = S.today;
  closeSheet(); await loadDay(); render();
  toast(msg || `Added ${fmt(dayTotals(copies).kcal)} kcal to today`, async () => { for (const c of copies) await S.store.putEntry({ ...c, deleted: true }); await loadDay(); render(); });
}

async function saveEntryAsFood(e) {
  const f = { id: 'mine:' + newId(), name: e.name || 'My food', kcal: e.kcal, p: e.p || 0, f: e.f || 0, c: e.c || 0,
    serving: e.portion || '1 serving', uses: 1, lastUsed: Date.now(), ...(e.barcode ? { barcode: e.barcode } : {}) };
  await S.store.putFood(f); S.mine.push(f);
  toast(`Saved ${f.name} to your foods`);
}

function openSaveMeal(entries) {
  draft = { mode: 'saveMeal', entries };
  const t = dayTotals(entries);
  openSheet(`${head('Save as meal')}
    <div class="sheet-body">
      <p class="hint">${entries.map(e => esc(e.name || 'Food')).join(', ')} \u00b7 ${fmt(t.kcal)} kcal</p>
      <label class="field">Name it<input id="mealName" autofocus autocomplete="off" value="${esc(mealName(entries[0].at))}"></label>
      <button class="btn primary" data-act="saveMealDef">Save meal</button>
    </div>`);
}

async function saveMealDef() {
  const m = mealFromEntries($('#mealName').value.trim() || 'Meal', draft.entries);
  await S.store.putFood(m); S.mine.push(m);
  S.select = null; closeSheet(); render();
  toast(`Saved ${m.name}. Find it under + \u2192 Your meals.`);
}

async function deleteSelected() {
  const gone = S.entries.filter(e => S.select.has(e.id));
  for (const e of gone) await S.store.putEntry({ ...e, deleted: true });
  S.select = null; await loadDay(); render();
  toast(`Deleted ${gone.length} item${gone.length === 1 ? '' : 's'}`, async () => { for (const e of gone) await S.store.putEntry({ ...e }); await loadDay(); render(); });
}

async function deleteFood(id) {
  const f = S.mine.find(x => x.id === id);
  if (!f) return;
  await S.store.deleteFood(id); S.mine = S.mine.filter(x => x !== f); render();
  toast(`Deleted ${f.name}`, async () => { await S.store.putFood(f); S.mine.push(f); render(); });
}

// ---------- backup ----------

async function exportBackup() {
  const data = { app: 'CalorieGallery', v: 1, exported: new Date().toISOString(),
    entries: await S.store.allEntries(), foods: await S.store.allFoods(), prefs: { target: S.prefs.target, tP: S.prefs.tP, tC: S.prefs.tC, tF: S.prefs.tF, macros: S.prefs.macros } };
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
  const foods = (Array.isArray(data.foods) ? data.foods : []).map(cleanFood).filter(Boolean);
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
  if (b.dataset.edit) {
    if (!S.select) return openEdit(b.dataset.edit);
    S.select.has(b.dataset.edit) ? S.select.delete(b.dataset.edit) : S.select.add(b.dataset.edit);
    return render();
  }
  if (b.dataset.relog) { const e = draft?.recent?.[+b.dataset.relog]; return e && relog([e], `Added ${e.name || 'it'} again`); }
  if (b.dataset.delfood) return deleteFood(b.dataset.delfood);
  if (b.dataset.pick) return pickFood(b.dataset.pick);
  if (b.dataset.day) { S.day = b.dataset.day; S.view = 'today'; await loadDay(); render(); window.scrollTo(0, 0); return; }
  switch (b.dataset.act) {
    case 'prev': S.select = null; S.day = addDays(S.day, -1); await loadDay(); return render();
    case 'next': S.select = null; S.day = addDays(S.day, 1); await loadDay(); return render();
    case 'select': S.select = new Set(); return render();
    case 'selAll': S.select = new Set(S.entries.map(e => e.id)); return render();
    case 'selDone': S.select = null; return render();
    case 'selCopy': return relog(S.entries.filter(e => S.select.has(e.id)));
    case 'selMeal': return openSaveMeal(S.entries.filter(e => S.select.has(e.id)));
    case 'selDelete': return deleteSelected();
    case 'saveMealDef': return saveMealDef();
    case 'saveMeal': return saveMeal();
    case 'logAgain': return relog([draft.entry]);
    case 'saveToMine': { await saveEntryAsFood(draft.entry); b.disabled = true; return; }
    case 'close': return closeSheet();
    case 'back': stopCamera(); return openAdd();
    case 'quick': return openQuick();
    case 'scan': return openScan();
    case 'lookup': return lookupTyped();
    case 'minus': case 'plus': {
      // Portions: whole steps above 1, quarter steps below it (half a banana). Weights: 10 g or half an ounce.
      const u = draft.units[draft.unit], v = draft.amount || 0, up = b.dataset.act === 'plus';
      const step = u.label === 'g' ? 10 : u.weight ? 0.5 : up ? (v >= 1 ? 1 : 0.25) : (v > 1 ? 1 : 0.25);
      draft.amount = +Math.max(step, v + (up ? step : -step)).toFixed(2);
      $('#amount').value = draft.amount; return updateLive();
    }
    case 'savePortion': return savePortion();
    case 'saveQuick': return saveQuick();
    case 'saveEdit': return saveEdit();
    case 'delete': return deleteEntry();
    case 'export': return exportBackup();
  }
});
$('#fab').addEventListener('click', () => openAdd());
document.addEventListener('click', ev => {
  const v = ev.target.closest('[data-variant]');
  if (v && draft?.mode === 'portion' && v.dataset.variant !== draft.food.id) {
    const f = S.usda.find(x => x.id === v.dataset.variant);
    if (f) showFood(f, false);
  }
});

document.addEventListener('input', ev => {
  const t = ev.target;
  if (t.id === 'q') showResults(t.value);
  if (t.id === 'amount') { const v = parseAmount(t.value); draft.amount = Number.isNaN(v) ? 0 : v; updateLive(); }
  if (t.dataset.pref) { const k = t.dataset.pref; S.prefs[k] = Math.max(0, Math.round(+t.value || 0)); S.store.setPref(k, S.prefs[k]); }
});

document.addEventListener('change', async ev => {
  const t = ev.target;
  if (t.id === 'unit') setUnit(+t.value);
  if (t.dataset.item != null && draft?.mode === 'meal') updateMealLive();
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
  else if (ev.target.id === 'code') lookupTyped();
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
    foods: [{ id: 'mine:demo1', kind: 'meal', name: 'Usual breakfast', kcal: 410, p: 13, f: 5, c: 74, serving: '2 items', uses: 12, lastUsed: Date.now(),
      items: [{ name: 'Oatmeal with banana', kcal: 310, p: 9, c: 58, f: 5 }, { name: 'Coffee with milk', kcal: 100, p: 4, c: 16, f: 0 }] }],
  };
}

start();
