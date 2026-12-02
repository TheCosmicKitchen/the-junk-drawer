// The app's state as signals: one per slice of data, plus values worked out from them. New screens
// (Preact components) read these and redraw by themselves when they change; nothing new reads `S`.
//
// For now the old app.js still owns the data: it keeps `S` up to date as it always has, and calls
// publish(S, ...) after it loads data and after every change, which copies each slice into its
// signal. Slices are copied (a new array or Map each time) because the old code changes `S` in
// place, and a signal only notices a new value. As screens move to Preact, they'll change these
// signals through actions instead, and publish() goes away.
import { signal, computed, batch } from '../vendor/index.js';
import * as L from '../core/logic.js';
import * as LIB from '../core/library.js';

// ----- slices -----
export const catalogue = signal({ exercises: [], activities: [], aliases: new Map(), byId: new Map() });
export const sets = signal([]);          // your sets from the last 120 days, newest first (with _sync: waiting/changing/gone)
export const days = signal([]);          // one row per day you've ever lifted (totals)
export const bests = signal({ rows: [], map: new Map(), on: new Map() });   // heaviest per lift, unit and reps; when first lifted
export const feats = signal(new Map());  // longest, farthest and heaviest for sets without reps
export const routines = signal({ templates: [], items: [], subs: [] });
export const seasons = signal({ seasons: [], goals: [], subs: [], plan: [] });
export const wins = signal(null);        // the feed (null until it's loaded)
export const plans = signal({ programs: [], runs: [], planRuns: [] });
export const people = signal({ myId: null, names: new Map() });
export const prefs = signal({});         // this phone's settings (unit, theme, ...)
export const ui = signal({ tab: null, sheet: null });
export const today = signal(L.localDate());
// Worked out by the old app (from its routines and plans code) until those screens move.
export const following = signal(null);   // the routine(s) you're following today, or null
export const planToday = signal(null);   // today's workout from the plan you're on, or null

// ----- worked out from the slices -----
const live = s => s._sync !== 'gone';
const byLogged = (a, b) => String(a.logged_at).localeCompare(String(b.logged_at));
export const todaySets = computed(() => { const t = today.value; return sets.value.filter(x => live(x) && x.performed_on === t).sort(byLogged); });
export const recentByExercise = computed(() => {
  const m = new Map();
  for (const x of sets.value) if (live(x)) { const l = m.get(x.exercise_id); if (l) l.push(x); else m.set(x.exercise_id, [x]); }
  return m;
});
export const bestsMap = computed(() => bests.value.map);
const mondayOf = d => L.addDays(d, -((L.parseDate(d).getDay() + 6) % 7));
// This week's working sets by muscle group (same counting as the Progress tab).
export const weeklyCoverage = computed(() => {
  const start = mondayOf(today.value), end = L.addDays(start, 6);
  const week = sets.value.filter(x => live(x) && x.performed_on >= start && x.performed_on <= end);
  return LIB.coverage(week, catalogue.value.byId);
});

// Copy the old app's state into the signals, all at once (computed values update once).
export function publish(S, extra = {}) {
  batch(() => {
    catalogue.value = { exercises: (S.exercises || []).slice(), activities: (S.activities || []).slice(), aliases: new Map(S.aliases || []), byId: new Map(S.byId || []) };
    sets.value = (S.recent || []).slice();
    days.value = (S.days || []).slice();
    bests.value = { rows: (S.bestRows || []).slice(), map: new Map(S.bests || []), on: new Map(S.bestOn || []) };
    feats.value = new Map(S.feats || []);
    routines.value = { templates: (S.templates || []).slice(), items: (S.items || []).slice(), subs: (S.subs || []).slice() };
    seasons.value = { seasons: (S.seasons || []).slice(), goals: (S.goals || []).slice(), subs: (S.seasonSubs || []).slice(), plan: (S.plan || []).slice() };
    wins.value = S.wins ? S.wins.slice() : null;
    plans.value = { programs: (S.programs || []).slice(), runs: (S.runs || []).slice(), planRuns: (S.planRuns || []).slice() };
    people.value = { myId: S.myId || null, names: new Map(S.names || []) };
    if ('prefs' in extra) prefs.value = { ...extra.prefs };
    if ('ui' in extra) ui.value = { ...ui.value, ...extra.ui };
    if ('following' in extra) following.value = extra.following;
    if ('planToday' in extra) planToday.value = extra.planToday;
    today.value = extra.today || L.localDate();
  });
}
