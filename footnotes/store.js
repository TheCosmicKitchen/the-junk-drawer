// The data layer: the only code that knows where outings are kept. Today that's IndexedDB on this
// device and nothing is ever sent anywhere; a sync backend, if one comes, slots in here with the same
// shape, and the screens don't change. memoryStore() has the same shape, for ?demo (nothing saved).
// The database name is neutral on purpose, not the product's name, so a rename keeps everyone's data.

const DB = 'outings';
const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });

function open() {
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => {
    const db = r.result;
    db.createObjectStore('outings', { keyPath: 'id' }).createIndex('start', 'start');
    db.createObjectStore('prefs');
  };
  return req(r);
}

export async function idbStore() {
  const db = await open();
  const tx = (name, mode = 'readonly') => db.transaction(name, mode).objectStore(name);
  return {
    kind: 'device',
    allOutings: () => req(tx('outings').getAll()),
    getOuting: id => req(tx('outings').get(id)),
    hasOuting: async id => (await req(tx('outings').getKey(id))) !== undefined,
    putOuting: o => req(tx('outings', 'readwrite').put(o)),
    deleteOuting: id => req(tx('outings', 'readwrite').delete(id)),
    getPrefs: async () => (await req(tx('prefs').get('prefs'))) ?? {},
    putPrefs: p => req(tx('prefs', 'readwrite').put(p, 'prefs')),
    clearAll: async () => { await req(tx('outings', 'readwrite').clear()); await req(tx('prefs', 'readwrite').clear()); },
  };
}

export function memoryStore(outings = []) {
  const m = new Map(outings.map(o => [o.id, o]));
  let prefs = {};
  return {
    kind: 'demo',
    allOutings: async () => [...m.values()],
    getOuting: async id => m.get(id),
    hasOuting: async id => m.has(id),
    putOuting: async o => { m.set(o.id, o); },
    deleteOuting: async id => { m.delete(id); },
    getPrefs: async () => prefs,
    putPrefs: async p => { prefs = p; },
    clearAll: async () => { m.clear(); prefs = {}; },
  };
}
