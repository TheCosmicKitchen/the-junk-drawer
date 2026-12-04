import { SCAN_V } from './logic.js';

// Where everything lives: IndexedDB on this device. Nothing is ever sent anywhere.
// `memoryStore()` has the same shape, for ?demo (nothing saved).

const DB = 'calorie-gallery';
const STORES = ['entries', 'foods', 'photos', 'prefs'];

const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });

function open() {
  const r = indexedDB.open(DB, 2);
  r.onupgradeneeded = ev => {
    const db = r.result;
    if (ev.oldVersion < 1) {
      const entries = db.createObjectStore('entries', { keyPath: 'id' });
      entries.createIndex('day', 'day');
      db.createObjectStore('foods', { keyPath: 'id' });
      db.createObjectStore('photos');
      db.createObjectStore('prefs');
    }
    // v2: what each scanned barcode turned out to be (a food, or `null` for "not found"), so a repeat scan needs no network.
    if (ev.oldVersion < 2) db.createObjectStore('scans');
  };
  return req(r);
}

export async function idbStore() {
  const db = await open();
  const tx = (name, mode = 'readonly') => db.transaction(name, mode).objectStore(name);
  return {
    kind: 'device',
    entriesOn: day => req(tx('entries').index('day').getAll(day)),
    allEntries: () => req(tx('entries').getAll()),
    putEntry: e => req(tx('entries', 'readwrite').put(e)),
    allFoods: () => req(tx('foods').getAll()),
    putFood: f => req(tx('foods', 'readwrite').put(f)),
    deleteFood: id => req(tx('foods', 'readwrite').delete(id)),
    getPhoto: id => req(tx('photos').get(id)),
    putPhoto: (id, blob) => req(tx('photos', 'readwrite').put(blob, id)),
    // Removes every entry (and its photo) from days before `day`. Returns how many went.
    pruneBefore: day => new Promise((ok, no) => {
      const t = db.transaction(['entries', 'photos'], 'readwrite');
      const photos = t.objectStore('photos');
      let n = 0;
      const cur = t.objectStore('entries').index('day').openCursor(IDBKeyRange.upperBound(day, true));
      cur.onsuccess = () => {
        const c = cur.result;
        if (!c) return;
        if (c.value.photoId) photos.delete(c.value.photoId);
        c.delete(); n++; c.continue();
      };
      t.oncomplete = () => ok(n); t.onerror = () => no(t.error);
    }),
    getScan: code => req(tx('scans').get(code)),
    // Removes cached lookups saved before `ms`. Returns how many went.
    pruneScans: ms => new Promise((ok, no) => {
      const t = db.transaction('scans', 'readwrite');
      let n = 0;
      const cur = t.objectStore('scans').openCursor();
      cur.onsuccess = () => { const c = cur.result; if (!c) return; if (!(c.value?.at >= ms)) { c.delete(); n++; } c.continue(); };
      t.oncomplete = () => ok(n); t.onerror = () => no(t.error);
    }),
    putScan: (code, food) => req(tx('scans', 'readwrite').put({ food, at: Date.now(), v: SCAN_V }, code)),
    getPref: async (k, dflt) => (await req(tx('prefs').get(k))) ?? dflt,
    setPref: (k, v) => req(tx('prefs', 'readwrite').put(v, k)),
  };
}

export function memoryStore({ entries = [], foods = [] } = {}) {
  const E = new Map(entries.map(e => [e.id, e])), F = new Map(foods.map(f => [f.id, f]));
  const P = new Map(), PR = new Map(), SC = new Map();
  return {
    kind: 'demo',
    entriesOn: async day => [...E.values()].filter(e => e.day === day),
    allEntries: async () => [...E.values()],
    putEntry: async e => { E.set(e.id, e); },
    allFoods: async () => [...F.values()],
    putFood: async f => { F.set(f.id, f); },
    deleteFood: async id => { F.delete(id); },
    getPhoto: async id => P.get(id),
    putPhoto: async (id, b) => { P.set(id, b); },
    pruneBefore: async day => { let n = 0; for (const [id, e] of E) if (e.day < day) { E.delete(id); P.delete(e.photoId); n++; } return n; },
    getScan: async code => SC.get(code),
    pruneScans: async ms => { let n = 0; for (const [k, v] of SC) if (!(v.at >= ms)) { SC.delete(k); n++; } return n; },
    putScan: async (code, food) => { SC.set(code, { food, at: Date.now(), v: SCAN_V }); },
    getPref: async (k, d) => (PR.has(k) ? PR.get(k) : d),
    setPref: async (k, v) => { PR.set(k, v); },
  };
}

export { STORES };
