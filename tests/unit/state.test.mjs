// lift/state: publish() copies the old app's S into signals; the worked-out values follow.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as ST from '../../lift/state/index.js';
import { effect } from '../../lift/vendor/index.js';

const S = () => ({
  exercises: [{ id: 'bench', name: 'Bench Press', muscles: ['chest'] }], byId: new Map([['bench', { id: 'bench', name: 'Bench Press', muscles: ['chest'] }]]),
  recent: [
    { id: 'b', exercise_id: 'bench', performed_on: '2026-12-02', logged_at: '2026-12-02T10:05:00Z', weight: 105, reps: 5, unit: 'lb' },
    { id: 'a', exercise_id: 'bench', performed_on: '2026-12-02', logged_at: '2026-12-02T10:00:00Z', weight: 100, reps: 5, unit: 'lb' },
    { id: 'g', exercise_id: 'bench', performed_on: '2026-12-02', logged_at: '2026-12-02T09:00:00Z', weight: 90, reps: 5, unit: 'lb', _sync: 'gone' },
    { id: 'o', exercise_id: 'bench', performed_on: '2026-11-20', logged_at: '2026-11-20T10:00:00Z', weight: 95, reps: 5, unit: 'lb' },
  ],
  days: [{ performed_on: '2026-12-02' }], bestRows: [{ exercise_id: 'bench' }], bests: new Map([['bench|lb|5', 105]]), myId: 'me', names: new Map([['me', 'Me']]),
});

test('today and by-lift leave out deleted sets; today is in the order logged', () => {
  ST.publish(S(), { today: '2026-12-02' });
  assert.deepEqual(ST.todaySets.value.map(x => x.id), ['a', 'b']);
  assert.equal(ST.recentByExercise.value.get('bench').length, 3);
  assert.equal(ST.bestsMap.value.get('bench|lb|5'), 105);
  assert.equal(ST.people.value.myId, 'me');
});

test('publishing a change in place still wakes what reads it, once', () => {
  const s = S();
  ST.publish(s, { today: '2026-12-02' });
  let runs = 0;
  const stop = effect(() => { ST.todaySets.value; runs++; });
  s.recent.unshift({ id: 'c', exercise_id: 'bench', performed_on: '2026-12-02', logged_at: '2026-12-02T10:10:00Z', weight: 110, reps: 5, unit: 'lb' });
  ST.publish(s, { today: '2026-12-02' });   // the old app changes S in place, then publishes
  stop();
  assert.equal(runs, 2);
  assert.deepEqual(ST.todaySets.value.map(x => x.id), ['a', 'b', 'c']);
});
