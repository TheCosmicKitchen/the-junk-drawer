// The 400: 100 push-ups, 100 inverted rows, 100 squats and 100 sit-ups against the clock, in any
// order and split however you like. A challenge you join (core/features.js).
//
// Every set of it is an ordinary set in your log, so there's nothing extra in the database:
//   reps        what you did
//   duration_s  the clock since the set before it (rest included), so the sets add up to the total
//   notes       "400 · 6:05 PM", when that attempt started: what ties its sets together
//   weight 0, bodyweight not counted: 400 reps of your own bodyweight would be some 70,000 lb, and
//               would drown out everything else in pounds moved, the clubs and season standings.
// Pure functions: app.js keeps the attempt that's running, and draws it.
export const EACH = 100;
// names: the first one your library has is the one it logs to; add: what to call it if there's none.
export const MOVES = [
  { key: 'push', name: 'Push-ups', add: 'Push-ups', names: ['Push-ups', 'Pushups', 'Push Ups'] },
  { key: 'row', name: 'Inverted rows', add: 'Inverted Row', names: ['Inverted Row', 'Inverted rows'] },
  { key: 'squat', name: 'Squats', add: 'Bodyweight Squat', names: ['Bodyweight Squat', 'Air Squat'] },
  { key: 'sit', name: 'Sit-ups', add: 'Sit-ups', names: ['Sit-ups', 'Sit-Up', 'Situps', 'Sit Ups'] },
];
export const TOTAL = EACH * MOVES.length;
export const TAPS = [5, 10, 15, 20, 25];
const IDLE = 3 * 3600e3;   // nothing logged for this long: that attempt is over

export function noteFor(ms) {
  const d = new Date(ms), h = d.getHours();
  return '400 · ' + (h % 12 || 12) + ':' + String(d.getMinutes()).padStart(2, '0') + (h < 12 ? ' AM' : ' PM');
}
export const isFour = s => !!s && s.reps != null && /^400 · \d/.test(s.notes || '');

// Your attempts, newest first. keyOf(exercise id) → which of the four it is.
// { id, day, start, sets: [{ id, key, reps, sec, from, to }], moves: { push: { reps, sec, sets, big } … },
//   reps, sec, done }   from and to are seconds on that attempt's clock
export function attempts(sets, keyOf) {
  const by = new Map();
  for (const s of sets) {
    const key = isFour(s) && !s.deleted_at && s._sync !== 'gone' && keyOf(s.exercise_id);
    if (!key) continue;
    const id = s.performed_on + '|' + s.notes;
    if (!by.has(id)) by.set(id, []);
    by.get(id).push({ id: s.id, key, reps: Number(s.reps), sec: Number(s.duration_s) || 0, at: Date.parse(s.logged_at), row: s });
  }
  return [...by].map(([id, list]) => {
    list.sort((a, b) => a.at - b.at);
    let clock = 0;
    const moves = Object.fromEntries(MOVES.map(m => [m.key, { reps: 0, sec: 0, sets: [], big: 0 }]));
    for (const x of list) {
      x.from = clock; x.to = clock += x.sec;
      const m = moves[x.key];
      m.reps += x.reps; m.sec += x.sec; m.sets.push(x.reps); m.big = Math.max(m.big, x.reps);
    }
    return { id, day: id.split('|')[0], start: list[0].at - list[0].sec * 1000, sets: list, moves, sec: clock,
      reps: list.reduce((n, x) => n + x.reps, 0), done: MOVES.every(m => moves[m.key].reps >= EACH) };
  }).sort((a, b) => b.start - a.start);
}
export const full = list => list.filter(a => a.done);
export const best = list => full(list).reduce((m, a) => (!m || a.sec < m.sec ? a : m), null);
// What an attempt is measured against: your fastest other full one.
export const rival = (a, list) => best(list.filter(x => x.id !== a.id));

// ---------- the attempt that's running: { user, start, day, note, cur } ----------
export const leftOf = (a, key) => Math.max(0, EACH - (a ? a.moves[key].reps : 0));
export const toGo = a => MOVES.reduce((n, m) => n + leftOf(a, m.key), 0);
// Still going? Three hours without a set and it isn't.
export const running = (run, a, now) => !!run && now - Math.max(run.start, a && a.sets.length ? a.sets[a.sets.length - 1].at : 0) < IDLE;
// The clock since the set before: whole seconds that always add up to the clock itself (an undone
// set's time goes to the next one). At least 1, the least a set can hold.
export const secSince = (run, a, now) => Math.max(1, Math.min(86400, Math.round((now - run.start) / 1000) - (a ? a.sec : 0)));
// The next move to have ready: stay on this one until its hundred is done, then the next unfinished.
export function nextMove(a, cur) {
  if (cur && leftOf(a, cur) > 0) return cur;
  const at = MOVES.findIndex(m => m.key === cur);
  for (let i = 1; i <= MOVES.length; i++) { const m = MOVES[(at + i + MOVES.length) % MOVES.length]; if (leftOf(a, m.key) > 0) return m.key; }
  return null;
}
// How many reps to have ready: the same as your last set of it, never more than what's left.
export function readyReps(a, key) {
  const sets = a ? a.moves[key].sets : [];
  return Math.min(leftOf(a, key), sets.length ? sets[sets.length - 1] : 10);
}

// ---------- over time ----------
export const MEASURES = {
  sec: { name: 'Time', of: m => m.sec, low: true },
  sets: { name: 'Sets', of: m => m.sets.length, low: true },
  big: { name: 'Biggest set', of: m => m.big, low: false },
};
// Full attempts only, oldest first: a stopped one isn't slower or faster, it's shorter.
export function trend(list) {
  const f = full(list).slice().reverse();
  return { days: f.map(a => a.day), total: f.map(a => a.sec),
    moves: Object.fromEntries(MOVES.map(m => [m.key, Object.fromEntries(Object.keys(MEASURES).map(k => [k, f.map(a => MEASURES[k].of(a.moves[m.key]))]))])) };
}
