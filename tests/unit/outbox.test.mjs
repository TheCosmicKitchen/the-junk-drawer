// The outbox: sets and changes logged offline are kept on the phone and sent later, in order, with
// undo. These pin down how it folds, sends, retries and gives up, with a fake database.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createOutbox } from '../../lift/data/outbox.js';

const memory = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m }; };
const row = (id, extra = {}) => ({ id, exercise_id: 'bench', weight: 100, reps: 5, unit: 'lb', ...extra });
const tick = () => new Promise(r => setTimeout(r, 0));

// A fake database: `plan` decides each request's answer (a value, or an Error to throw); `gate`
// holds a request until released, to test what happens while one is on its way.
function rig({ user = 'me', storage = memory(), retryMs = 60000 } = {}) {
  const sent = [], landed = [], refused = [], stalls = [];
  let plan = () => undefined, gate = null;
  const ob = createOutbox({
    storage, key: () => 'lift.outbox', user: () => user, retryMs,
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
  t.setPlan(() => new Error('Failed to fetch'));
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
