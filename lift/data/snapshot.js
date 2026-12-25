// The snapshot: what you last saw, kept on this phone so the app opens instantly. Your own and the
// crew's lifting data, the same things the app already holds in memory. Written after a refresh
// and whenever the app goes to the background; wiped when you sign out.
//
// Sets still waiting in the outbox aren't part of it (they come back from the outbox itself), so
// they're taken out of the sets and out of their day's totals.
import { setVolume } from '../core/logic.js';

export const SNAP_KEY = 'lift.snap';

// What to keep, from the app's state `S` (and `me`, your account row).
export function snapshotOf(S, me) {
  const waitingSets = S.recent.filter(x => x._sync === 'waiting');
  const days = S.days.map(d => ({ ...d }));
  for (const x of waitingSets) {
    const d = days.find(y => y.performed_on === x.performed_on);
    if (d && x.is_warmup !== true) { d.sets = Number(d.sets) - 1; d['volume_' + x.unit] = Number(d['volume_' + x.unit]) - setVolume(x); }
  }
  const data = {
    cat: { exercises: S.exercises.concat(S.activities || []), aliases: [...S.aliases].flatMap(([exercise_id, list]) => list.map(alias => ({ exercise_id, alias }))) },
    recent: S.recent.filter(x => x._sync !== 'waiting').map(x => { const { _sync, ...rest } = x; return rest; }), days: days.filter(d => d.sets > 0), bests: S.bestRows,
    routines: { templates: S.templates, items: S.items, subs: S.subs },
    seasons: { seasons: S.seasons, goals: S.goals, subs: S.seasonSubs, plan: S.plan },
    names: [...S.names].map(([user_id, display_name]) => ({ user_id, display_name, avatar: (S.avatars && S.avatars.get(user_id)) || null })), myId: S.myId, wdays: S.wdays, bw: S.bw, runs: S.runs, stamps: S.stampRows, programs: S.programs, cardio: S.cardio,
  };
  return { v: 1, user: S.myId, at: Date.now(), me, data, wins: S.wins, records: S.records, lastOld: [...S.lastOld], standings: S.standings };
}

// The snapshot for this person, or null (none, someone else's, an old format, or unreadable).
export function readSnap(storage, userId) {
  if (!userId) return null;
  try { const o = JSON.parse(storage.getItem(SNAP_KEY) || 'null'); return o && o.v === 1 && o.user === userId && o.data ? o : null; } catch (e) { return null; }
}
// Whose snapshot is on this phone, or null.
export function whose(storage) { try { return JSON.parse(storage.getItem(SNAP_KEY)).user || null; } catch (e) { return null; } }
export function clearSnap(storage) { try { storage.removeItem(SNAP_KEY); } catch (e) {} }
export function writeSnap(storage, snap) {
  try { storage.setItem(SNAP_KEY, JSON.stringify(snap)); }
  catch (e) { clearSnap(storage); }   // full: better none than a half-written one
}
