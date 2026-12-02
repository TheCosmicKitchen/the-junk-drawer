// The snapshot: what the app keeps on the phone to open instantly. Sets still waiting in the outbox
// stay out of it (and out of their day's totals); it's per person and survives a full phone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { snapshotOf, readSnap, writeSnap, clearSnap, SNAP_KEY } from '../../lift/data/snapshot.js';

const memory = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), m }; };
const state = () => ({
  myId: 'me', exercises: [{ id: 'bench', name: 'Bench Press' }], activities: [{ id: 'run', name: 'Run' }], aliases: new Map([['bench', ['BP']]]),
  recent: [
    { id: 'a', exercise_id: 'bench', performed_on: '2026-12-01', weight: 100, reps: 5, unit: 'lb', is_warmup: false, _sync: 'waiting' },
    { id: 'b', exercise_id: 'bench', performed_on: '2026-12-01', weight: 100, reps: 5, unit: 'lb', is_warmup: false },
    { id: 'c', exercise_id: 'bench', performed_on: '2026-11-30', weight: 90, reps: 5, unit: 'lb', is_warmup: false, _sync: 'changing' },
  ],
  days: [{ performed_on: '2026-12-01', sets: 2, volume_lb: 1000, volume_kg: 0 }, { performed_on: '2026-11-29', sets: 0, volume_lb: 0, volume_kg: 0 }],
  bestRows: [], templates: [], items: [], subs: [], seasons: [], goals: [], seasonSubs: [], plan: [],
  names: new Map([['me', 'Me']]), wdays: [], bw: [], runs: [], stampRows: [], programs: [], cardio: [],
  wins: [], records: null, lastOld: new Map([['bench', 1]]), standings: {},
});

test('sets waiting in the outbox stay out, and out of their day', () => {
  const s = snapshotOf(state(), { id: 'me' });
  assert.deepEqual(s.data.recent.map(x => x.id), ['b', 'c']);
  assert.equal('_sync' in s.data.recent[1], false);   // on-screen flags aren't kept
  assert.deepEqual(s.data.days, [{ performed_on: '2026-12-01', sets: 1, volume_lb: 500, volume_kg: 0 }]);   // empty days dropped
  assert.equal(s.user, 'me');
  assert.deepEqual(s.data.cat.exercises.map(e => e.id), ['bench', 'run']);
  assert.deepEqual(s.data.cat.aliases, [{ exercise_id: 'bench', alias: 'BP' }]);
  assert.deepEqual(s.lastOld, [['bench', 1]]);
});

test('the app state it was made from is left alone', () => {
  const S = state();
  snapshotOf(S, {});
  assert.equal(S.days[0].sets, 2);
  assert.equal(S.recent[0]._sync, 'waiting');
});

test('read back only by the same person, and only in the current format', () => {
  const st = memory();
  writeSnap(st, snapshotOf(state(), {}));
  assert.equal(readSnap(st, 'me').user, 'me');
  assert.equal(readSnap(st, 'someone else'), null);
  assert.equal(readSnap(st, null), null);
  st.setItem(SNAP_KEY, JSON.stringify({ v: 0, user: 'me', data: {} }));
  assert.equal(readSnap(st, 'me'), null);
  st.setItem(SNAP_KEY, '{broken');
  assert.equal(readSnap(st, 'me'), null);
  clearSnap(st);
  assert.equal(st.getItem(SNAP_KEY), null);
});

test('a full phone leaves no half-written snapshot', () => {
  const st = memory();
  st.setItem(SNAP_KEY, 'old');
  st.setItem = () => { throw new Error('QuotaExceededError'); };
  writeSnap(st, snapshotOf(state(), {}));
  assert.equal(st.getItem(SNAP_KEY), null);
});
