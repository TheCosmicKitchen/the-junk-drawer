// The outbox. Every change to your sets (logging, editing, deleting, undoing a delete) shows on
// screen the moment you tap and goes into one outbox kept on the phone until the database has it.
// It sends in order, one request per change. No signal: the changes stay waiting and the outbox
// keeps trying (on reconnect, on coming back to the app, every 15 s), even after the app is closed
// and opened again. Resending can't double anything up: a new set's id is chosen on the phone and the
// database refuses the same id twice (that counts as saved), and edits, deletes and restores land the
// same however often they're sent.
//
// Nothing is let go of unless the database clearly said no to it (rejected). A busy server, an old
// sign-in or an error nobody has seen before all mean: keep it and try again. What it did say no to
// goes back to the app to undo on screen, with a message.
//
// A change that hasn't been sent yet is folded into the outbox rather than sent separately: editing
// a set that's still waiting rewrites it, deleting it just takes it out, and undoing a delete that
// hasn't gone yet cancels it. A change that has been sent (`tried`) is never touched again, whether
// it's on its way or its answer never came: the database may have it, so what you do next follows it.
//
// Two tabs share one outbox. The copy on the phone is the truth: a tab reads it again before changing
// or sending anything, and only one tab sends at a time (lock). So a change one tab saved, edited or
// took back out is never sent again by the other.
//
// The changes (each kept on the phone as plain data):
//   { kind: 'add',   rows }               new sets, one request for the whole tap
//   { kind: 'edit',  id, patch, before }  before = the old values, to put back if it's refused
//   { kind: 'del',   id, row }            row = the set as it was, to put back or restore
//   { kind: 'undel', id, row }
// and `k`, its own key, the same in every tab.
//
// This module only keeps the queue and sends it. What a change looks like on screen is the app's
// job, through the hooks. Changing the queue (add, edit, drop, undrop) doesn't save or send by
// itself: the app updates the screen first, then calls commit().

export const msgOf = x => String((x && (x.message || x.code)) || x || '');
export const authErr = x => (x && x.status === 401) || /JWT|not authenticated|invalid claim|refresh token|session (has )?expired|401|PGRST30/i.test(msgOf(x));
export const retryable = x => /reach the server|Failed to fetch|NetworkError|Load failed|network|Too many changes|timeout/i.test(msgOf(x));
// A clear no to the change itself, which sending it again won't fix: a broken rule or a bad value (22,
// 23, P0), not allowed (42501), or no such set of yours (PGRST116).
export const rejected = x => !retryable(x) && !authErr(x) && (x && x.status >= 500 ? false
  : x && x.code ? /^(22|23|P0)|^42501$|^PGRST116$/.test(x.code) : !(x && x.status) && /isn.t allowed|violates|invalid input/i.test(msgOf(x)));
export const isDuplicate = x => /duplicate key|23505|already exists/i.test(msgOf(x));

// send(change) → the database's rows (add) or row (edit, undel); throws on failure (with notSent when
// it certainly never left the phone).
// recover(change): an add the database already had (duplicate id) → those rows, as saved.
// ready(): false while there's nowhere to send (not signed in yet).
// storage: localStorage or alike; key() and user(): where it's kept and whose it is. oldKey(): where
// it used to be kept, moved over on load if it's this person's.
// makeRoom(): the storage is full: throw something less important out. onFull(): that didn't help.
// lock(name, run): run it while no other tab does the same.
// onElsewhere(gone): another tab changed the outbox; gone = it saved something or took it out.
// onLanded(change, result), onRefused(change, error): after each change is done with.
// onStall(stall, was, clean): stall is 'net' (no signal), 'busy' (the server has a problem), 'auth'
// (sign-in needs refreshing) or null (back; clean = everything was saved).
// onChange(): the count waiting may have changed.
export function createOutbox({ send, recover, ready = () => true, storage, key, user, oldKey = () => null,
  lock = (name, run) => run(), onElsewhere = () => {}, makeRoom = () => {}, onFull = () => {}, onLanded = () => {}, onRefused = () => {}, onStall = () => {}, onChange = () => {}, retryMs = 15000 }) {
  let box = [], busy = false, timer = null, stall = null, inflight = null, full = false, visit = 0;   // visit: goes up with each sign-in and sign-out
  let known = new Set();   // the key of every change that is or was in this box
  let written = new Set();   // those that have been on the phone: gone from there means another tab dealt with it
  let dirty = false;   // changed here and not on the phone yet

  const put = e => { e.k = Math.random().toString(36).slice(2) + Date.now().toString(36); known.add(e.k); box.push(e); };
  // The app's part of the work: a mistake there is reported, and never stops the sending.
  const tell = (f, ...a) => { try { f(...a); } catch (x) { (globalThis.reportError || console.error)(x); } };

  const remove = e => { const i = box.indexOf(e); if (i >= 0) box.splice(i, 1); };
  const holds = (e, id) => (e.kind === 'add' ? e.rows.some(r => r.id === id) : e.id === id);
  // A change still to send that matches, and that certainly hasn't reached the database.
  const pending = test => box.find(e => !e.tried && test(e));
  // Every change for a set; `all` includes the one on its way.
  const opsFor = (id, all) => box.filter(e => (all || e !== inflight) && holds(e, id));

  // What's kept on the phone for this person; null when there's nothing of theirs to read.
  function stored(at) {
    try {
      const o = at && JSON.parse(storage.getItem(at) || 'null');
      return !o || o.user !== user() || !Array.isArray(o.box) ? null
        : o.box.map(e => (e.kind ? e : { kind: 'add', rows: e.rows || [] }));   // from before edits went in it: just new sets
    } catch (e) { return null; }
  }
  // Bring the box up to date with the phone: what other tabs added, changed or finished with. What was
  // changed here and isn't kept yet (dirty) stays as it is.
  function sync() {
    const there = user() == null ? null : stored(key());
    if (!there) return;
    const mine = new Map(box.map(e => [e.k, e])), on = new Set(), out = [];
    let news = false, gone = false;
    const what = e => JSON.stringify({ ...e, tried: 0 });
    for (const x of there) {
      if (!x.k) continue;
      on.add(x.k);
      const e = mine.get(x.k);
      if (e) {
        if (!dirty) { if (what(e) !== what(x)) news = true; delete e.tried; Object.assign(e, x); }
        out.push(e);
      } else if (!known.has(x.k)) { known.add(x.k); written.add(x.k); out.push(x); news = true; }
    }
    for (const e of box) if (!on.has(e.k)) { if (written.has(e.k)) gone = true; else out.push(e); }
    box = out;
    if (news || gone) setTimeout(() => tell(onElsewhere, gone));   // not in the middle of what you're doing here
    if (news && !busy && !timer) timer = setTimeout(() => ob.flush(), retryMs);   // the other tab may be closed by then
  }
  // Before changing anything here.
  function touch() { if (!dirty) { sync(); dirty = true; } }
  // Keep the box on the phone. Returns whether it worked.
  function save() {
    if (user() == null) return false;
    sync();
    const write = () => { try { storage.setItem(key(), JSON.stringify({ v: 2, user: user(), box })); return true; } catch (e) { return false; } };
    const was = full;
    full = !write();
    if (full) { tell(makeRoom); full = !write(); }
    if (full) dirty = true; else { dirty = false; for (const e of box) written.add(e.k); }
    if (full && !was) tell(onFull);
    return !full;
  }
  function load() {
    const old = oldKey(), moved = stored(old) || [], mine = stored(key()) || [];
    visit++; box = []; known = new Set(); written = new Set(); dirty = false;
    for (const e of mine) if (e.k) written.add(e.k);
    for (const e of moved.concat(mine)) if (e.k) { known.add(e.k); box.push(e); } else { dirty = true; put(e); }
    if ((moved.length || dirty) && save() && moved.length) storage.removeItem(old);
    return box;
  }
  // Send what's waiting, first to last. Returns true if someone signed in or out meanwhile.
  async function run(now) {
    let clean = true;
    for (;;) {
      if (visit !== now) return true;
      sync();
      const e = box[0];
      if (!e) break;
      const again = !!e.tried;
      if (!again) { touch(); e.tried = true; save(); }   // from here on, it may have arrived
      inflight = e;
      let res = null, err = null;
      try { res = await send(e); } catch (x) {
        err = x || new Error('no reason given');
        if (e.kind === 'add' && isDuplicate(err) && recover) { try { res = await recover(e); err = null; } catch (y) { err = y; } }
      }
      inflight = null;
      if (visit !== now) return true;   // it's kept, and sent again next time in case it didn't arrive
      touch();
      if (err && !rejected(err)) {
        if (err.notSent && !again) delete e.tried;
        save();
        const was = stall;
        stall = authErr(err) ? 'auth' : err.status ? 'busy' : 'net';
        clearTimeout(timer); timer = setTimeout(() => ob.flush(), retryMs);
        tell(onStall, stall, was);
        return false;
      }
      remove(e);
      if (err && e.kind === 'add') for (const r of e.rows) for (const o of opsFor(r.id)) remove(o);   // nothing left for its edits and deletes to change
      save();
      if (err) { clean = false; tell(onRefused, e, err); } else tell(onLanded, e, res);
    }
    if (stall) { const was = stall; stall = null; tell(onStall, null, was, clean); }
    tell(onChange);
    return false;
  }

  const ob = {
    get box() { return box; },
    get stall() { return stall; },
    get inflight() { return inflight; },
    get busy() { return busy; },
    get full() { return full; },   // the phone had no room to keep it: only as safe as this open page
    opsFor,
    // What a set's state should be from what's still waiting for it: 'waiting' (not in the database
    // yet), 'changing' (in it, with a change still to send) or undefined (saved).
    syncOf(id) { const ops = opsFor(id, true); return ops.some(e => e.kind === 'add') ? 'waiting' : ops.length ? 'changing' : undefined; },
    // How many sets or changes are waiting, and whether they're all new sets (for the wording).
    waiting() { return box.reduce((a, e) => a + (e.kind === 'add' ? e.rows.length : 1), 0); },
    onlyAdds() { return box.every(e => e.kind === 'add'); },
    save, load, sync,

    add(rows) { touch(); put({ kind: 'add', rows }); },
    // A change to a set. `cur` = the set as it is now, for what to put back if it's refused.
    edit(id, patch, cur) {
      touch();
      const add = pending(e => e.kind === 'add' && holds(e, id));
      const prev = pending(e => e.kind === 'edit' && e.id === id);
      if (add) Object.assign(add.rows.find(r => r.id === id), patch);
      else if (prev) { for (const k in patch) if (!(k in prev.before)) prev.before[k] = cur[k]; Object.assign(prev.patch, patch); }
      else { const before = {}; for (const k in patch) before[k] = cur[k]; put({ kind: 'edit', id, patch: { ...patch }, before }); }
    },
    // Delete a set. Returns whether it had reached (or is on its way to) the database: false = it was
    // only waiting here, and is simply taken back out with anything queued for it.
    drop(id, row) {
      touch();
      const add = pending(e => e.kind === 'add' && holds(e, id));
      if (add) {
        add.rows = add.rows.filter(r => r.id !== id);
        if (!add.rows.length) remove(add);
        for (const o of opsFor(id)) remove(o);
        return false;
      }
      const back = pending(e => e.kind === 'undel' && e.id === id);
      if (back) remove(back); else put({ kind: 'del', id, row });
      return true;
    },
    // Undo a delete of a set that had been sent: cancel the delete if it's still waiting, else restore.
    undrop(id, row) {
      touch();
      const del = pending(e => e.kind === 'del' && e.id === id);
      if (del) remove(del); else put({ kind: 'undel', id, row });
    },
    // Save, tell the app, and start sending.
    commit() { save(); tell(onChange); return ob.flush(); },
    stop() { clearTimeout(timer); timer = null; },
    // Signing out: empty here, and still kept on the phone for when this person signs in again.
    forget() { ob.stop(); visit++; box = []; known = new Set(); written = new Set(); dirty = false; stall = null; },

    async flush() {
      if (busy || !ready()) return;
      busy = true; ob.stop();
      const now = visit;
      let again = false;
      try { again = await lock(key(), () => run(now)); } finally { busy = false; }
      if (again || (box.length && !stall)) return ob.flush();   // signed in again, or something new came as it finished
    },
  };
  return ob;
}
