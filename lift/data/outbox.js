// The outbox. Every change to your sets (logging, editing, deleting, undoing a delete) shows on
// screen the moment you tap and goes into one outbox kept on the phone until the database has it.
// It sends in order, one request per change. No signal: the changes stay waiting and the outbox
// keeps trying (on reconnect, on coming back to the app, every 15 s), even after the app is closed
// and opened again. Resending can't double anything up: a new set's id is chosen on the phone and the
// database refuses the same id twice (that counts as saved), and edits, deletes and restores land the
// same however often they're sent. Anything the database refuses goes back to the app to undo on
// screen, with a message.
//
// A change that hasn't been sent yet is folded into the outbox rather than sent separately: editing
// a set that's still waiting rewrites it, deleting it just takes it out, and undoing a delete that
// hasn't gone yet cancels it. The one being sent right now (`inflight`) is never changed: a delete
// of a set on its way follows it out.
//
// The changes (each kept on the phone as plain data):
//   { kind: 'add',   rows }               new sets, one request for the whole tap
//   { kind: 'edit',  id, patch, before }  before = the old values, to put back if it's refused
//   { kind: 'del',   id, row }            row = the set as it was, to put back or restore
//   { kind: 'undel', id, row }
//
// This module only keeps the queue and sends it. What a change looks like on screen is the app's
// job, through the hooks. Changing the queue (add, edit, drop, undrop) doesn't save or send by
// itself: the app updates the screen first, then calls commit().

export const msgOf = x => String((x && (x.message || x.code)) || x || '');
export const authErr = x => /JWT|not authenticated|invalid claim|refresh token|session (has )?expired|401|PGRST30/i.test(msgOf(x));
export const retryable = x => /reach the server|Failed to fetch|NetworkError|Load failed|network|Too many changes|timeout/i.test(msgOf(x));
export const isDuplicate = x => /duplicate key|23505|already exists/i.test(msgOf(x));

// send(change) → the database's rows (add) or row (edit, undel); throws on failure.
// recover(change): an add the database already had (duplicate id) → those rows, as saved.
// ready(): false while there's nowhere to send (not signed in yet).
// storage: localStorage or alike; key() and user(): where it's kept and whose it is.
// onLanded(change, result), onRefused(change, error): after each change is done with.
// onStall(stall, was): stall is 'net' (no signal), 'auth' (sign-in needs refreshing) or null (back).
// onChange(): the count waiting may have changed.
export function createOutbox({ send, recover, ready = () => true, storage, key, user,
  onLanded = () => {}, onRefused = () => {}, onStall = () => {}, onChange = () => {}, retryMs = 15000 }) {
  let box = [], busy = false, timer = null, stall = null, inflight = null;

  const remove = e => { const i = box.indexOf(e); if (i >= 0) box.splice(i, 1); };
  const holds = (e, id) => (e.kind === 'add' ? e.rows.some(r => r.id === id) : e.id === id);
  // A change still to send (not the one on its way) that matches.
  const pending = test => box.find(e => e !== inflight && test(e));
  // Every change for a set; `all` includes the one on its way.
  const opsFor = (id, all) => box.filter(e => (all || e !== inflight) && holds(e, id));

  function save() { try { storage.setItem(key(), JSON.stringify({ v: 2, user: user(), box })); } catch (e) {} }
  function load() {
    try {
      const o = JSON.parse(storage.getItem(key()) || 'null');
      box = !o || o.user !== user() || !Array.isArray(o.box) ? []
        : o.box.map(e => (e.kind ? e : { kind: 'add', rows: e.rows || [] }));   // from before edits went in it: just new sets
    } catch (e) { box = []; }
    return box;
  }

  const ob = {
    get box() { return box; },
    get stall() { return stall; },
    get inflight() { return inflight; },
    get busy() { return busy; },
    opsFor,
    // What a set's state should be from what's still waiting for it: 'waiting' (not in the database
    // yet), 'changing' (in it, with a change still to send) or undefined (saved).
    syncOf(id) { const ops = opsFor(id, true); return ops.some(e => e.kind === 'add') ? 'waiting' : ops.length ? 'changing' : undefined; },
    // How many sets or changes are waiting, and whether they're all new sets (for the wording).
    waiting() { return box.reduce((a, e) => a + (e.kind === 'add' ? e.rows.length : 1), 0); },
    onlyAdds() { return box.every(e => e.kind === 'add'); },
    save, load,

    add(rows) { box.push({ kind: 'add', rows }); },
    // A change to a set. `cur` = the set as it is now, for what to put back if it's refused.
    edit(id, patch, cur) {
      const add = pending(e => e.kind === 'add' && holds(e, id));
      const prev = pending(e => e.kind === 'edit' && e.id === id);
      if (add) Object.assign(add.rows.find(r => r.id === id), patch);
      else if (prev) { for (const k in patch) if (!(k in prev.before)) prev.before[k] = cur[k]; Object.assign(prev.patch, patch); }
      else { const before = {}; for (const k in patch) before[k] = cur[k]; box.push({ kind: 'edit', id, patch: { ...patch }, before }); }
    },
    // Delete a set. Returns whether it had reached (or is on its way to) the database: false = it was
    // only waiting here, and is simply taken back out with anything queued for it.
    drop(id, row) {
      const add = pending(e => e.kind === 'add' && holds(e, id));
      if (add) {
        add.rows = add.rows.filter(r => r.id !== id);
        if (!add.rows.length) remove(add);
        for (const o of opsFor(id)) remove(o);
        return false;
      }
      const back = pending(e => e.kind === 'undel' && e.id === id);
      if (back) remove(back); else box.push({ kind: 'del', id, row });
      return true;
    },
    // Undo a delete of a set that had been sent: cancel the delete if it's still waiting, else restore.
    undrop(id, row) {
      const del = pending(e => e.kind === 'del' && e.id === id);
      if (del) remove(del); else box.push({ kind: 'undel', id, row });
    },
    replace(list) { box = list; },
    // Save, tell the app, and start sending.
    commit() { save(); onChange(); return ob.flush(); },
    stop() { clearTimeout(timer); timer = null; },

    async flush() {
      if (busy || !ready()) return;
      busy = true; clearTimeout(timer);
      while (box.length) {
        const e = box[0];
        inflight = e;
        let res = null, err = null;
        try { res = await send(e); } catch (x) {
          err = x;
          if (e.kind === 'add' && isDuplicate(x) && recover) { try { res = await recover(e); err = null; } catch (y) { err = y; } }
        }
        inflight = null;
        if (err && (retryable(err) || authErr(err))) {
          const was = stall;
          stall = authErr(err) ? 'auth' : 'net';
          onStall(stall, was);
          timer = setTimeout(() => ob.flush(), retryMs);
          busy = false;
          return;
        }
        box.shift();
        if (err && e.kind === 'add') for (const r of e.rows) for (const o of opsFor(r.id)) remove(o);   // nothing left for its edits and deletes to change
        save();
        if (err) onRefused(e, err); else onLanded(e, res);
      }
      if (stall) { const was = stall; stall = null; onStall(null, was); }
      busy = false;
      onChange();
    },
  };
  return ob;
}
