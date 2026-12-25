// The outbox: sets and changes logged offline are kept on the phone and sent later, in order, with
// undo. These pin down how it folds, sends, retries and gives up, with a fake database.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createOutbox } from '../../lift/data/outbox.js';

const memory = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), key: i => [...m.keys()][i], get length() { return m.size; }, m }; };
const row = (id, extra = {}) => ({ id, exercise_id: 'bench', weight: 100, reps: 5, unit: 'lb', ...extra });
const tick = () => new Promise(r => setTimeout(r, 0));

// A fake database: `plan` decides each request's answer (a value, or an Error to throw); `gate`
// holds a request until released, to test what happens while one is on its way.
function rig({ user = 'me', storage = memory(), retryMs = 60000, ...more } = {}) {
  const sent = [], landed = [], refused = [], stalls = [];
  let plan = () => undefined, gate = null;
  const ob = createOutbox({
    storage, key: () => 'lift.outbox', user: () => user, retryMs, ...more,
    send: async e => {
      sent.push(e.kind === 'add' ? 'add:' + e.rows.map(r => r.id).join(',') : e.kind + ':' + e.id);
      if (gate) await gate.promise;
      const out = plan(e);
      if (out instanceof Error) throw out;
      return out ?? (e.kind === 'add' ? e.rows.map(r => ({ ...r })) : e.kind === 'del' ? null : { ...(e.row || {}), id: e.id, ...(e.patch || {}) });
    },
    recover: async e => e.rows.map(r => ({ ...r, recovered: true })),
    onLanded: (e, res) => landed.push([e, res]),
    onRefused: (e, err) => refused.push([e, err]),
    onStall: (s, was) => stalls.push([s, was]),
  });
  const hold = () => { let release; gate = { promise: new Promise(r => { release = r; }) }; return () => { gate = null; release(); }; };
  return { ob, sent, landed, refused, stalls, storage, setPlan: f => { plan = f; }, hold };
}

test('sends changes one at a time, in the order they were made', async () => {
  const t = rig();
  t.ob.add([row('a')]); t.ob.add([row('b'), row('c')]);
  t.ob.drop('z', row('z'));   // a set already in the database
  await t.ob.commit();
  assert.deepEqual(t.sent, ['add:a', 'add:b,c', 'del:z']);
  assert.equal(t.ob.box.length, 0);
  assert.equal(t.landed.length, 3);
});

test('no signal: everything stays, it says so once, and the next try sends it all', async () => {
  const t = rig();
  t.setPlan(() => new Error('Failed to fetch'));
  t.ob.add([row('a')]); t.ob.add([row('b')]);
  await t.ob.commit();
  assert.equal(t.ob.box.length, 2);
  assert.equal(t.ob.stall, 'net');
  assert.equal(t.ob.syncOf('a'), 'waiting');
  await t.ob.flush();   // still nothing: the stall isn't announced again
  assert.deepEqual(t.stalls, [['net', null], ['net', 'net']]);
  t.setPlan(() => undefined);
  await t.ob.flush();
  t.ob.stop();
  assert.equal(t.ob.box.length, 0);
  assert.equal(t.ob.stall, null);
  assert.deepEqual(t.stalls.at(-1), [null, 'net']);
  assert.deepEqual(t.sent, ['add:a', 'add:a', 'add:a', 'add:b']);
});

test('a sign-in problem waits like no signal, as its own kind of stall', async () => {
  const t = rig();
  t.setPlan(() => new Error('JWT expired'));
  t.ob.add([row('a')]);
  await t.ob.commit();
  t.ob.stop();
  assert.equal(t.ob.stall, 'auth');
  assert.equal(t.refused.length, 0);
});

test('editing a set still waiting rewrites it; no separate edit is sent', async () => {
  const t = rig();
  t.setPlan(() => Object.assign(new Error('Failed to fetch'), { notSent: true }));
  t.ob.add([row('a')]);
  await t.ob.commit();
  t.ob.edit('a', { weight: 110 }, row('a'));
  t.ob.stop();
  assert.equal(t.ob.box.length, 1);
  assert.equal(t.ob.box[0].rows[0].weight, 110);
  t.setPlan(() => undefined);
  await t.ob.flush();
  assert.deepEqual(t.sent.at(-1), 'add:a');
  assert.equal(t.landed[0][1][0].weight, 110);
});

test('two edits of a saved set fold into one, keeping the first "before"', () => {
  const t = rig();
  const saved = row('s', { weight: 100, reps: 5 });
  t.ob.edit('s', { weight: 105 }, saved);
  t.ob.edit('s', { weight: 110, reps: 6 }, { ...saved, weight: 105 });
  assert.equal(t.ob.box.length, 1);
  assert.deepEqual(t.ob.box[0].patch, { weight: 110, reps: 6 });
  assert.deepEqual(t.ob.box[0].before, { weight: 100, reps: 5 });
  assert.equal(t.ob.syncOf('s'), 'changing');
});

test('deleting a set that never left the phone takes it, and its edits, back out', () => {
  const t = rig();
  t.ob.add([row('a'), row('b')]);
  t.ob.edit('b', { reps: 8 }, row('b'));
  assert.equal(t.ob.drop('a', row('a')), false);
  assert.deepEqual(t.ob.box[0].rows.map(r => r.id), ['b']);
  assert.equal(t.ob.drop('b', row('b')), false);
  assert.equal(t.ob.box.length, 0);
  assert.equal(t.ob.syncOf('b'), undefined);
});

test('deleting a set while it is on its way: the delete follows it out', async () => {
  const t = rig();
  const release = t.hold();
  t.ob.add([row('a')]);
  const going = t.ob.commit();
  await tick();
  assert.equal(t.ob.inflight.kind, 'add');
  assert.equal(t.ob.drop('a', row('a')), true);   // not taken out of the add on its way
  assert.deepEqual(t.ob.box.map(e => e.kind), ['add', 'del']);
  release();
  await going;
  assert.deepEqual(t.sent, ['add:a', 'del:a']);
  assert.equal(t.ob.box.length, 0);
});

test('editing a set while it is on its way queues the edit after it', async () => {
  const t = rig();
  const release = t.hold();
  t.ob.add([row('a')]);
  const going = t.ob.commit();
  await tick();
  t.ob.edit('a', { weight: 120 }, row('a'));
  assert.deepEqual(t.ob.box.map(e => e.kind), ['add', 'edit']);
  assert.equal(t.ob.box[0].rows[0].weight, 100);   // what's on its way isn't changed under it
  release();
  await going;
  assert.deepEqual(t.sent, ['add:a', 'edit:a']);
});

test('undo a delete: cancelled if still waiting, a restore if it had gone', async () => {
  const t = rig();
  t.setPlan(() => new Error('Failed to fetch'));
  t.ob.drop('s', row('s'));
  t.ob.undrop('s', row('s'));
  assert.equal(t.ob.box.length, 0);   // never sent anything
  t.setPlan(() => undefined);
  t.ob.drop('s', row('s'));
  await t.ob.commit();
  t.ob.undrop('s', row('s'));
  await t.ob.commit();
  assert.deepEqual(t.sent, ['del:s', 'undel:s']);
  // Deleting again while that restore is still waiting just cancels the restore.
  t.setPlan(() => new Error('Failed to fetch'));
  t.ob.undrop('s', row('s'));
  assert.equal(t.ob.drop('s', row('s')), true);
  assert.equal(t.ob.box.length, 0);
  t.ob.stop();
});

test('a refused new set: the app hears why, and its queued changes go too', async () => {
  const t = rig();
  t.setPlan(e => (e.kind === 'add' && e.rows[0].id === 'a' ? new Error('violates check constraint') : undefined));
  const release = t.hold();
  t.ob.add([row('a')]);
  const going = t.ob.commit();
  await tick();
  t.ob.edit('a', { reps: 9 }, row('a'));
  t.ob.add([row('b')]);
  release();
  await going;
  assert.equal(t.refused.length, 1);
  assert.match(t.refused[0][1].message, /check constraint/);
  assert.deepEqual(t.sent, ['add:a', 'add:b']);   // the edit of 'a' was dropped, 'b' still went
});

test('a set the database already has (sent twice) counts as saved', async () => {
  const t = rig();
  t.setPlan(e => (e.kind === 'add' ? new Error('duplicate key value violates unique constraint') : undefined));
  t.ob.add([row('a')]);
  await t.ob.commit();
  assert.equal(t.refused.length, 0);
  assert.equal(t.landed[0][1][0].recovered, true);
});

test('kept on the phone per person, and old outboxes still load', () => {
  const storage = memory();
  const a = rig({ storage, user: 'me' });
  a.ob.add([row('a')]); a.ob.save();
  assert.equal(rig({ storage, user: 'me' }).ob.load().length, 1);
  assert.equal(rig({ storage, user: 'someone else' }).ob.load().length, 0);
  storage.setItem('lift.outbox', JSON.stringify({ user: 'me', box: [{ rows: [row('old')] }] }));
  const old = rig({ storage, user: 'me' }).ob.load();
  assert.deepEqual(old.map(e => e.kind), ['add']);
  storage.setItem('lift.outbox', '{not json');
  assert.deepEqual(rig({ storage, user: 'me' }).ob.load(), []);
});

test('waiting counts sets for new ones and changes for the rest', () => {
  const t = rig();
  t.ob.add([row('a'), row('b')]);
  assert.equal(t.ob.waiting(), 2); assert.equal(t.ob.onlyAdds(), true);
  t.ob.edit('s', { reps: 1 }, row('s'));
  assert.equal(t.ob.waiting(), 3); assert.equal(t.ob.onlyAdds(), false);
});

// ----- nothing is lost -----
const answer = (status, message, code) => Object.assign(new Error(message), { status, code });

test('only a clear no from the database drops a change; anything else is kept and tried again', async () => {
  const keep = [answer(503, 'Service Unavailable'), answer(502, '<html>Bad gateway</html>'), answer(429, 'Rate limit'), answer(504, 'Timed out acquiring connection from connection pool.', 'PGRST003'),
    answer(500, 'canceling statement due to statement timeout', '57014'), answer(400, 'Too many changes in a minute. Wait a moment and try again.', 'P0001'),
    answer(400, 'column "rpe" does not exist', '42703'), answer(403, '<html>Blocked</html>'), answer(0, 'Unexpected token < in JSON'), new Error('who knows'), undefined];
  for (const err of keep) {
    const t = rig();
    t.setPlan(() => { throw err; });
    t.ob.add([row('a')]);
    await t.ob.commit(); t.ob.stop();
    assert.equal(t.ob.box.length, 1, 'kept: ' + (err && err.message)); assert.equal(t.refused.length, 0); assert.ok(t.ob.stall);
    t.setPlan(() => undefined);
    await t.ob.flush();
    assert.equal(t.landed.length, 1); assert.equal(t.ob.box.length, 0);
  }
  for (const err of [answer(400, 'violates check constraint', '23514'), answer(400, 'invalid input syntax', '22P02'), answer(403, 'That isn’t allowed for your account.', '42501'), answer(406, 'no rows', 'PGRST116')]) {
    const t = rig();
    t.setPlan(() => err);
    t.ob.add([row('a')]);
    await t.ob.commit();
    assert.equal(t.refused.length, 1, err.message); assert.equal(t.ob.box.length, 0);
  }
});

test('sent as a stranger because the sign-in ran out: kept until you sign in', async () => {
  const t = rig();
  t.setPlan(() => answer(401, 'That isn’t allowed for your account.', '42501'));
  t.ob.add([row('a')]);
  await t.ob.commit(); t.ob.stop();
  assert.equal(t.ob.stall, 'auth'); assert.equal(t.ob.box.length, 1); assert.equal(t.refused.length, 0);
});

test('saved, but the answer never came: a later edit or delete still counts, even after a reload', async () => {
  for (const reload of [false, true]) {
    const t = rig();
    t.setPlan(() => new Error('Failed to fetch'));
    t.ob.add([row('a')]); t.ob.add([row('b')]);
    await t.ob.commit(); t.ob.stop();
    let u = t;
    if (reload) { u = rig({ storage: t.storage }); u.ob.load(); }
    u.sent.length = 0;
    u.ob.edit('a', { weight: 110 }, row('a'));
    assert.equal(u.ob.drop('a', row('a', { weight: 110 })), true, 'it may be in the database, so the delete has to be sent');
    u.setPlan(e => (e.kind === 'add' && e.rows[0].id === 'a' ? new Error('duplicate key value') : undefined));
    await u.ob.commit();
    assert.deepEqual(u.sent, ['add:a', 'add:b', 'edit:a', 'del:a']);
    assert.equal(u.ob.box.length, 0);
  }
});

test('signing out keeps what is waiting for that person, whoever signs in next', async () => {
  const storage = memory();
  let who = 'me';
  const sent = [], make = () => createOutbox({ storage, key: () => 'lift.outbox.' + who, oldKey: () => 'lift.outbox', user: () => who, ready: () => !!who, retryMs: 60000,
    send: async e => { sent.push(who + ':' + e.rows[0].id); if (who === 'me' && sent.length === 1) throw new Error('Failed to fetch'); return e.rows; } });
  const ob = make();
  ob.add([row('a')]); await ob.commit();
  ob.forget(); who = null;
  await ob.flush();
  assert.deepEqual(sent, ['me:a'], 'nothing goes out while nobody is signed in');
  who = 'friend'; ob.load(); ob.add([row('f')]); await ob.commit();
  who = 'me'; assert.deepEqual(ob.load().map(e => e.rows[0].id), ['a']);
  await ob.flush();
  assert.deepEqual(sent, ['me:a', 'friend:f', 'me:a']);
});

test('signed out and in again while one was on its way: it goes again, and nothing else is taken for it', async () => {
  const t = rig(), release = t.hold();
  t.ob.add([row('a')]); t.ob.add([row('b')]);
  const going = t.ob.commit();
  await tick();
  t.ob.forget(); t.ob.load();
  release(); await going;
  assert.deepEqual(t.sent, ['add:a', 'add:a', 'add:b']);
  assert.equal(t.ob.box.length, 0);
});

test('two tabs with no signal: both keep their sets, and whichever is back first sends them all, once', async () => {
  const storage = memory(), a = rig({ storage }), b = rig({ storage });
  for (const t of [a, b]) { t.ob.load(); t.setPlan(() => new Error('Failed to fetch')); }
  a.ob.add([row('a')]); await a.ob.commit(); a.ob.stop();
  b.ob.add([row('b')]); await b.ob.commit(); b.ob.stop();
  const kept = () => rig({ storage }).ob.load().map(e => e.rows[0].id).sort();
  assert.deepEqual(kept(), ['a', 'b']);
  a.setPlan(() => undefined); b.setPlan(() => undefined); a.sent.length = b.sent.length = 0;
  await a.ob.flush(); await b.ob.flush();
  assert.deepEqual(a.sent, ['add:a', 'add:b']); assert.deepEqual(b.sent, []);
  assert.deepEqual(kept(), []); assert.equal(b.ob.box.length, 0); assert.equal(b.ob.stall, null);
});

// Two tabs that both hold the same waiting set.
async function pair(err, before = () => {}) {
  const storage = memory(), a = rig({ storage });
  before(a); a.setPlan(() => err); await a.ob.commit(); a.ob.stop();
  const b = rig({ storage }); b.ob.load(); b.setPlan(() => undefined);
  a.sent.length = 0;
  return [a, b];
}
test('two tabs holding the same set: what one does to it is what gets saved, whoever sends', async () => {
  const unsent = Object.assign(new Error('Failed to fetch'), { notSent: true });
  let [a, b] = await pair(unsent, t => t.ob.add([row('a')]));
  assert.equal(a.ob.drop('a', row('a')), false); await a.ob.commit();
  await b.ob.flush();
  assert.deepEqual(b.sent, [], 'deleted in the other tab: never sent');
  [a, b] = await pair(unsent, t => t.ob.add([row('a')]));
  a.ob.edit('a', { weight: 110 }, row('a')); await a.ob.commit(); a.ob.stop();
  await b.ob.flush();
  assert.equal(b.landed[0][1][0].weight, 110);
});

test('two tabs holding the same edit: one that was saved by the other is not sent again over a newer one', async () => {
  const [a, b] = await pair(answer(503, 'Service Unavailable'), t => t.ob.edit('s', { weight: 110 }, row('s')));
  a.setPlan(() => undefined);
  await a.ob.flush();
  a.ob.edit('s', { weight: 120 }, row('s', { weight: 110 })); await a.ob.commit();
  await b.ob.flush();
  assert.deepEqual(a.sent, ['edit:s', 'edit:s']); assert.deepEqual(b.sent, []);
  assert.equal(b.ob.box.length, 0);
});

test('only one tab sends at a time, and the other then has nothing left to send', async () => {
  const storage = memory(); let last = Promise.resolve();
  const lock = (name, run) => (last = last.then(run));
  const a = rig({ storage, lock }), b = rig({ storage, lock }), release = a.hold();
  a.ob.load(); a.ob.add([row('a')]); const one = a.ob.commit();
  b.ob.load(); const two = b.ob.flush();
  await tick();
  release(); await one; await two;
  assert.deepEqual(a.sent, ['add:a']); assert.deepEqual(b.sent, []);
  b.ob.add([row('b')]); await b.ob.commit();
  assert.deepEqual(b.sent, ['add:b']);
});

test('the other tab hears about it when something was saved, changed or added', async () => {
  const storage = memory(), heard = [], a = rig({ storage }), b = rig({ storage, onElsewhere: gone => heard.push(gone) });
  a.setPlan(() => Object.assign(new Error('Failed to fetch'), { notSent: true })); a.ob.load(); b.ob.load();
  a.ob.add([row('a')]); await a.ob.commit(); a.ob.stop();
  b.ob.sync(); b.ob.sync(); await tick();
  assert.deepEqual(heard, [false]); assert.equal(b.ob.syncOf('a'), 'waiting');
  a.setPlan(() => undefined); await a.ob.flush();
  b.ob.sync(); await tick(); b.ob.stop();
  assert.deepEqual(heard, [false, true]); assert.equal(b.ob.syncOf('a'), undefined);
});

test('a restore, a delete or an edit whose answer never came is followed, never taken back or rewritten', async () => {
  const lost = () => new Error('Failed to fetch');
  const after = async (first, then) => {
    const t = rig(); first(t.ob); t.setPlan(lost); await t.ob.commit(); t.ob.stop();
    then(t.ob); t.setPlan(() => undefined); t.sent.length = 0; await t.ob.flush();
    return t.sent;
  };
  assert.deepEqual(await after(o => o.undrop('s', row('s')), o => o.drop('s', row('s'))), ['undel:s', 'del:s']);
  assert.deepEqual(await after(o => o.drop('s', row('s')), o => o.undrop('s', row('s'))), ['del:s', 'undel:s']);
  assert.deepEqual(await after(o => o.edit('s', { reps: 6 }, row('s')), o => o.edit('s', { reps: 7 }, row('s', { reps: 6 }))), ['edit:s', 'edit:s']);
});

test('two tabs writing at the same moment, neither seeing the other yet: both sets are kept', async () => {
  // Each tab has its own view of the phone's storage, and sees the other's writes a moment later.
  const views = [memory(), memory()], late = [];
  views.forEach((v, i) => { const other = views[1 - i], { setItem, removeItem } = v;
    v.setItem = (k, x) => { setItem(k, x); late.push(() => other.m.set(k, String(x))); };
    v.removeItem = k => { removeItem(k); late.push(() => other.m.delete(k)); }; });
  const arrive = () => { while (late.length) late.shift()(); };
  const lost = () => Object.assign(new Error('Failed to fetch'), { notSent: true });
  const [a, b] = views.map(storage => rig({ storage }));
  for (const t of [a, b]) { t.ob.load(); t.setPlan(lost); }
  a.ob.add([row('a')]); a.ob.save(); b.ob.add([row('b')]); b.ob.save();
  arrive(); a.ob.sync(); b.ob.sync();
  for (const t of [a, b]) assert.deepEqual(t.ob.box.map(e => e.rows[0].id).sort(), ['a', 'b']);
  // One starts sending a set just as it's edited, or taken out, in the other.
  const c = rig({ storage: views[1], settle: async () => { arrive(); } }); c.ob.load();
  a.ob.edit('a', { weight: 110 }, row('a')); a.ob.drop('b', row('b')); a.ob.save();
  await c.ob.flush();
  assert.deepEqual(c.sent, ['add:a']); assert.equal(c.landed[0][1][0].weight, 110);
  arrive(); a.ob.sync();
  assert.equal(a.ob.box.length, 0); assert.deepEqual([...views[0].m.keys()], ['lift.outbox'], 'nothing left behind');
  a.ob.stop(); b.ob.stop();
});

test('the phone’s storage is cleared while sets are waiting: they are written again', async () => {
  const t = rig();
  t.setPlan(() => new Error('Failed to fetch')); t.ob.add([row('a')]); await t.ob.commit(); t.ob.stop();
  t.storage.m.clear();
  t.ob.sync(); t.ob.add([row('b')]); t.ob.save();
  assert.deepEqual(rig({ storage: t.storage }).ob.load().map(e => e.rows[0].id), ['a', 'b']);
  assert.equal(t.ob.drop('a', row('a')), true, 'and still known to have been sent');
});

test('sent once with no answer, then no signal at all: it still may have arrived', async () => {
  const t = rig();
  t.setPlan(() => new Error('Failed to fetch')); t.ob.add([row('a')]); await t.ob.commit();
  t.setPlan(() => Object.assign(new Error('Failed to fetch'), { notSent: true })); await t.ob.flush(); t.ob.stop();
  assert.equal(t.ob.drop('a', row('a')), true);
});

test('sets waiting from before the outbox was per person are moved over, once, and only their own', () => {
  const storage = memory(), make = who => createOutbox({ storage, key: () => 'lift.outbox.' + who, oldKey: () => 'lift.outbox', user: () => who, send: async () => [] });
  storage.setItem('lift.outbox', JSON.stringify({ v: 2, user: 'me', box: [{ kind: 'add', rows: [row('old')] }] }));
  assert.equal(make('friend').load().length, 0);
  assert.equal(make('me').load().length, 1);
  assert.equal(storage.getItem('lift.outbox'), null);
  assert.equal(make('me').load().length, 1);
});

test('no room on the phone: something else makes way, and if that is not enough it says so', () => {
  const storage = memory(), set = storage.setItem; let room = false, full = 0;
  storage.setItem = (k, v) => { if (!room) throw new Error('QuotaExceededError'); set(k, v); };
  const make = makeRoom => createOutbox({ storage, key: () => 'k', user: () => 'me', send: async () => [], makeRoom, onFull: () => { full++; } });
  const a = make(() => {});
  a.add([row('a')]); assert.equal(a.save(), false); a.save();
  assert.equal(a.full, true); assert.equal(full, 1, 'said once');
  const b = make(() => { room = true; });
  b.add([row('b')]); assert.equal(b.save(), true); assert.equal(b.full, false); assert.equal(full, 1);
});

test('a mistake on the screen side never stops the sending', async () => {
  const sent = [], said = console.error; console.error = () => {};
  const ob = createOutbox({ storage: memory(), key: () => 'k', user: () => 'me', send: async e => { sent.push(e.rows[0].id); return e.rows; }, onLanded: () => { throw new Error('drawing went wrong'); } });
  ob.add([row('a')]); ob.add([row('b')]);
  await ob.commit();
  console.error = said;
  assert.deepEqual(sent, ['a', 'b']); assert.equal(ob.busy, false);
});
