// The storage layer. Two implementations of the same small interface:
//   SupaStore  the real thing (store.js): Supabase, row level security does the guarding
//   DemoStore  in-memory sample data for trying the app (demo.js, ?demo). Nothing is saved.
// connect() picks one. Sets go through the outbox (outbox.js), not straight to a store.
import { SUPABASE_URL, SUPABASE_KEY, SUPABASE_JS } from '../config.js';
import { fetchWithTimeout, fetchAs } from './timeout.js';
import { SupaStore } from './store.js';
import { DemoStore } from './demo.js';

export async function connect(demo) {
  if (demo) {
    // ?demo&slow pretends saving takes 1.5 s, &fail that the database refuses it, and &offline that there's
    // no signal until window.__demoOnline is set (then fire an 'online' event), to try the outbox.
    const st = new DemoStore(), q = new URLSearchParams(location.search);
    if (q.has('offlineload')) { st.catalog = async () => { throw new Error('Can’t reach the server. Check your connection.'); }; }   // &offlineload: loading fails like no signal
    if (q.has('slowload')) { const cat = st.catalog.bind(st); st.catalog = async () => { await new Promise(r => setTimeout(r, 2000)); return cat(); }; }   // &slowload: loading takes 2 s
    if (q.has('slow')) {
      const add = st.addSets.bind(st);
      st.addSets = async rows => {
        await new Promise(r => setTimeout(r, 1500));
        if (q.has('offline') && !window.__demoOnline) throw Object.assign(new Error('Can’t reach the server. Check your connection.'), { notSent: true });
        if (q.has('fail')) throw new Error('That isn’t allowed for your account (pretend).');
        return add(rows);
      };
      // Edits, deletes, a past day and a lift's history are slow too (edits and deletes refused with &fail,
      // and stuck without signal with &offline until window.__demoOnline = true).
      const later = f => async (...a) => { await new Promise(r => setTimeout(r, 1500)); return f(...a); };
      const upd = st.updateSet.bind(st);
      st.updateSet = later(async (...a) => {
        if (q.has('offline') && !window.__demoOnline) throw Object.assign(new Error('Can’t reach the server. Check your connection.'), { notSent: true });
        if (q.has('fail')) throw new Error('That isn’t allowed for your account (pretend).');
        return upd(...a);
      });
      st.daySets = later(st.daySets.bind(st)); st.exerciseHistory = later(st.exerciseHistory.bind(st));
    }
    return st;
  }
  // Arrived from a Supabase email link (magic link, password reset, invite)? The link puts
  // the sign-in in the address after '#'. Note what kind it was before supabase-js reads it.
  const params = new URLSearchParams(location.hash.slice(1));
  const link = params.get('access_token') ? params.get('type') || 'link'
    : params.get('error_description') ? { error: params.get('error_description') } : null;
  const { createClient } = await import(SUPABASE_JS);
  let store = null;
  store = new SupaStore(createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    global: { fetch: fetchAs(() => store && store.as && store.as(), fetchWithTimeout(25000)) },   // no request waits forever, or goes out as someone else (see timeout.js)
  }));
  store.link = link;
  if (link) {
    await store.sb.auth.getSession();   // let supabase-js finish reading the link
    history.replaceState(null, '', location.pathname + location.search + '#log');   // and get the token out of the address bar
  }
  return store;
}

