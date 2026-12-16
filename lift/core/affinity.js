// Which lift you tend to do next, learned from your own recent training days.
//
// Every past day is read in the order you started each lift. Two things are counted, weighted so
// recent days count more (a day's weight halves every HALF_LIFE days):
//   next      A was followed straight by B
//   together  A and B were both done that day (in either order)
//   first     what you opened a day with (and on which weekday)
// suggestNext() turns those into a short list of likely next lifts. A pair has to have happened on
// at least MIN_DAYS days to count, so one odd day doesn't start suggesting things.
// Pure: no DOM, no storage. Today's sets are left out of the learning.

export const HALF_LIFE = 45;
export const MIN_DAYS = 2;

const dayNum = d => Math.floor(Date.parse(d + 'T00:00:00Z') / 864e5);
const bump = (m, a, b, w) => {
  let inner = m.get(a); if (!inner) m.set(a, inner = new Map());
  const c = inner.get(b) || { w: 0, days: 0 };
  c.w += w; c.days += 1; inner.set(b, c);
};

// sets: [{ exercise_id, performed_on 'YYYY-MM-DD', logged_at, is_warmup }], any order.
export function buildAffinity(sets, today) {
  const days = new Map();
  for (const s of sets || []) {
    if (!s || !s.exercise_id || !s.performed_on || s.performed_on >= today || s._sync === 'gone') continue;
    let d = days.get(s.performed_on); if (!d) days.set(s.performed_on, d = new Map());
    const at = String(s.logged_at || '');
    if (!d.has(s.exercise_id) || at < d.get(s.exercise_id)) d.set(s.exercise_id, at);
  }
  const next = new Map(), together = new Map(), first = new Map(), t = dayNum(today);
  for (const [day, starts] of days) {
    const w = Math.pow(0.5, (t - dayNum(day)) / HALF_LIFE);
    const order = [...starts].sort((a, b) => a[1].localeCompare(b[1])).map(x => x[0]);
    const dow = new Date(day + 'T00:00:00Z').getUTCDay();
    bump(first, 'any', order[0], w);
    bump(first, dow, order[0], w);
    for (let i = 0; i < order.length; i++) {
      if (i + 1 < order.length) bump(next, order[i], order[i + 1], w);
      for (let j = 0; j < order.length; j++) if (j !== i) bump(together, order[i], order[j], w);
    }
  }
  return { next, together, first };
}

// done: today's lifts in the order you started them. Returns up to `limit` exercise ids, best first.
// opts.today ('YYYY-MM-DD') picks the weekday for a day with nothing done yet; opts.skip drops ids.
export function suggestNext(aff, done, opts = {}) {
  const limit = opts.limit ?? 3, skip = new Set([...(done || []), ...(opts.skip || [])]);
  const score = new Map();
  const add = (m, key, k) => {
    const inner = m.get(key); if (!inner) return;
    for (const [b, c] of inner) if (c.days >= MIN_DAYS && !skip.has(b)) score.set(b, (score.get(b) || 0) + c.w * k);
  };
  if (!aff) return [];
  if (done && done.length) {
    // What usually follows the lift you just did counts most; what goes with the rest of today helps.
    add(aff.next, done[done.length - 1], 3);
    for (const id of done) add(aff.together, id, 1 / done.length);
  } else {
    add(aff.first, 'any', 1);
    if (opts.today) add(aff.first, new Date(opts.today + 'T00:00:00Z').getUTCDay(), 2);
  }
  return [...score].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0]))).slice(0, limit).map(x => x[0]);
}
