// Unfinished Business: a short list of lifts to go back for, one a day from December 24 to 31, worked
// out from your own log. Four ways onto the list:
//   again  a lift you did and dropped: the same sets and reps, at any weight
//   near   a weight you lifted once and backed away from: for a few reps, at your strength now
//   more   the same reps every time: one more
//   hold   your longest hold: a few seconds more
// Pure functions: app.js keeps the list once you join, and draws it.
//
// Targets stay close to what you've done in the last month (a set at most 4% harder than your best
// one), so a number from another season, or a slipped digit, never becomes something to chase.
import { e1rm, addDays, daysBetween, parseDate, fmtDate, fmtLoad } from './logic.js';
import { fmtTime } from './tracking.js';

export const DAYS = 8, FROM = '12-24', TEASE = '12-23', LAST = '12-31', UNTIL = '01-31', FEWEST = 3;
const REACH = 1.04, BACK = 120, MONTH = 28;
// Goes up when the way targets are worked out changes: a list saved before that is fitted again (refit).
export const VERSION = 2;

// The year a day belongs to: the list is on from December 24, and what's left on it stays through
// January. Null the rest of the year.
export function yearOf(day) {
  const y = Number(day.slice(0, 4)), md = day.slice(5);
  return md >= FROM ? y : md <= UNTIL ? y - 1 : null;
}
export const fromOf = year => year + '-' + FROM;
// The day each name comes up: one a day, or spread out when the list is shorter. The last is always New Year's Eve.
export const dueOf = (year, i, n = DAYS) => addDays(fromOf(year), Math.round(i * (DAYS - 1) / Math.max(1, n - 1)));

// Big lifts make better names on a list than the small stuff around them.
const BIG = /squat|deadlift|\brdl\b|bench|chest press|shoulder press|overhead press|military|leg press|\brow\b|pull-?ups?|chin-?ups?|pulldown|\bdips?\b|lunge|hip thrust|dead hang|push-?ups?|\bclean\b|step-?ups?/i;
const MID = /curl|extension|raise|push-?down|fly|face pull|swing|carry|plank|calf|shrug|leg|glute/i;
// Help makes a bigger number mean an easier set, so those can't be measured this way. Nor the warm-up drills.
const SKIP = /assist|\bband(ed)?\b|stretch|march|halo|around the world|side bend|woodchop|scapula/i;
const tier = name => (BIG.test(name) ? 2 : MID.test(name) ? 1 : 0);
const REGION = { chest: 'push', shoulders: 'push', triceps: 'push', back: 'pull', biceps: 'pull', legs: 'legs', posterior: 'legs', calves: 'legs' };

const on = d => fmtDate(parseDate(d), { month: 'long', day: 'numeric' });
const short = d => fmtDate(parseDate(d), { month: 'short', day: 'numeric' });
const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
export const numWord = n => NUM[n] || String(n);
const e1 = s => (Number(s.weight) > 0 ? e1rm(Number(s.weight), s.reps) || 0 : 0);
const step = unit => (unit === 'kg' ? 2.5 : 5);
const down = (w, unit) => Math.floor(w / step(unit) + 1e-9) * step(unit);
const tag = unit => (unit === 'kg' ? ' kg' : '');
const setIs = s => (s.reps == null ? fmtTime(s.duration_s) : Number(s.weight) > 0 ? fmtLoad(Number(s.weight)) + tag(s.unit) + ' × ' + s.reps : s.reps + (s.reps === 1 ? ' rep' : ' reps'));
const topOf = list => list.reduce((a, s) => (e1(s) - e1(a) || Number(s.weight) - Number(a.weight) || (s.reps || 0) - (a.reps || 0) || (s.duration_s || 0) - (a.duration_s || 0)) > 0 ? s : a);

// Warm-ups on the way to a weight: about 60% and 85% of it.
function ramp(w, reps, unit) {
  const a = down(w * 0.6, unit), b = down(w * 0.85, unit), u = tag(unit), out = [];
  if (a > 0) out.push(fmtLoad(a) + u + ' × 8');
  if (b > a) out.push(fmtLoad(b) + u + ' × 3');
  return out.concat(fmtLoad(w) + u + ' × ' + reps);
}

// A day more than half again as strong as any other is a slipped digit, not a day to chase.
function believable(days) {
  if (days.length < 3) return days;
  const best = days.map(([, l]) => Math.max(...l.map(e1))), [top, next] = best.slice().sort((a, b) => b - a);
  return next > 0 && top > next * 1.5 ? days.filter((_, i) => best[i] !== top) : days;
}

// Everything one lift could be on the list for. days: [[date, sets]], oldest first.
function reasons(ex, days, cutoff, h) {
  const out = [], [firstDay, firstSets] = days[0], [lastDay, lastSets] = days[days.length - 1];
  const big = tier(ex.name) * 3, first = topOf(firstSets), last = topOf(lastSets), unit = last.unit;
  const gone = daysBetween(lastDay, cutoff);
  const recent = days.filter(([d]) => d >= addDays(cutoff, -BACK));
  const base = { ex: ex.id, unit, bw: !!last.count_bodyweight, w: 0, reps: null, sec: null, sets: 1 };

  if (gone >= 21 && last.reps != null && last.reps <= 25 && lastSets.length >= 2) {
    const sets = Math.min(3, lastSets.length), reps = last.reps, w = Number(last.weight), since = h.days.filter(d => d > lastDay && d < cutoff).length;
    out.push({ ...base, kind: 'again', w, reps, sets, due: sets + ' × ' + reps + (w > 0 ? ', any weight' : ''),
      why: 'Last seen ' + on(lastDay) + (lastDay === h.firstDay ? ', the day you started' : '') + '. Time to go back.',
      steps: ['1 light set of ' + reps, sets + ' × ' + reps + (w > 0 ? ', lighter than last time (' + fmtLoad(w) + tag(unit) + ')' : '')],
      line: [[short(lastDay), setIs(last) + (lastDay === h.firstDay ? ', on day one' : ', the last time')]].concat(since > 1 ? [['Since', numWord(since)[0].toUpperCase() + numWord(since).slice(1) + ' gym days without it']] : []),
      score: 5 + big + Math.min(days.length, 5) + Math.min(gone / 14, 4) });
  }
  if (gone >= 21) return out;   // three weeks off it: going back is enough, a new best can wait
  const lately = d => d >= addDays(cutoff, -MONTH);

  if (last.reps == null) {   // holds
    const held = recent.flatMap(([d, l]) => l.filter(s => s.duration_s > 0 && !(Number(s.weight) > 0)).map(s => [d, s]));
    if (new Set(held.map(([d]) => d)).size < 2) return out;
    const now = held.filter(([d]) => lately(d));
    if (!now.length) return out;
    const best = Math.max(...now.map(([, s]) => s.duration_s)), older = held.some(([, s]) => s.duration_s > best), sec = Math.floor(best / 5) * 5 + (best >= 90 ? 10 : 5), day = now.find(([, s]) => s.duration_s === best)[0];
    out.push({ ...base, kind: 'hold', sec, due: fmtTime(sec), why: 'Your longest ' + (older ? 'lately ' : '') + 'is ' + fmtTime(best) + ', on ' + on(day) + '. ' + (sec - best === 1 ? 'One more second' : numWord(sec - best)[0].toUpperCase() + numWord(sec - best).slice(1) + ' more seconds') + ' to go.',
      steps: ['2 easy ones of ' + fmtTime(Math.max(5, Math.floor(best / 10) * 5)), 'One long one: ' + fmtTime(sec)],
      line: [[short(held[0][0]), fmtTime(held[0][1].duration_s) + ', the first time']].concat(day !== held[0][0] ? [[short(day), fmtTime(best)]] : []), score: 7 + big + Math.min(recent.length, 3) });
    return out;
  }

  const same = recent.map(([d, l]) => [d, l.filter(s => s.unit === unit && s.reps != null && Number(s.weight) >= 0)]).filter(([, l]) => l.length);
  if (!same.length) return out;
  const began = [short(firstDay), setIs(first) + (firstDay === h.firstDay ? ', on day one' : ', the first time')];

  if (same.every(([, l]) => l.every(s => Number(s.weight) === 0))) {   // your own body: the most reps in a set
    const now = same.filter(([d]) => lately(d)), best = Math.max(...now.flatMap(([, l]) => l.map(s => s.reps)));
    const older = same.some(([, l]) => l.some(s => s.reps > best)), hit = (older ? now : same).filter(([, l]) => l.some(s => s.reps === best)), day = hit[0][0];
    if (best <= 12 && hit.length >= 2) out.push({ ...base, kind: 'more', reps: best + 1, due: 'a set of ' + (best + 1),
      why: older ? 'Your best set lately is ' + best + '. One more to go.' : 'Never more than ' + best + ' in a set since ' + on(day) + '. One more to go.',
      steps: [best <= 5 ? '2 singles to warm up' : '1 easy set of ' + Math.floor(best / 2), 'Rest 3 minutes', 'One set of ' + (best + 1)],
      line: (firstDay !== day ? [began] : []).concat([[short(day), older ? 'A set of ' + best : 'Your first set of ' + best]]), score: 9 + big + Math.min(hit.length, 4) * 1.5 + (best <= 5 ? 8 : 0) });
    return out;
  }

  // How strong you are on it now: your best set of the last month.
  const cur = Math.max(...same.filter(([d]) => lately(d)).flatMap(([, l]) => l.map(e1)));
  if (!(cur > 0)) return out;
  const fits = (w, reps) => (e1rm(w, reps) || Infinity) <= cur * REACH;

  // A weight you went up to and backed away from: at least 5% over anything since.
  const top = Math.max(...same.flatMap(([, l]) => l.map(s => Number(s.weight)))), at = same.filter(([, l]) => l.some(s => Number(s.weight) === top)).pop()[0];
  const after = same.filter(([d]) => d > at).flatMap(([, l]) => l.map(s => Number(s.weight))), since = after.length ? Math.max(...after) : top;
  if (since > 0 && since < top * 0.95) {
    let w = down(Math.min(top, cur * REACH / 1.1), unit), reps = 3;
    while (reps < 5 && fits(w, reps + 1)) reps++;
    if (w > since) out.push({ ...base, kind: 'near', w, reps, due: fmtLoad(w) + tag(unit) + ' × ' + reps,
      why: 'You did ' + fmtLoad(top) + tag(unit) + ' on ' + on(at) + ', and nothing over ' + fmtLoad(since) + ' since. The strength is still there.',
      steps: ramp(w, reps, unit), line: [began].concat(at !== firstDay ? [[short(at), setIs(topOf(same.find(([d]) => d === at)[1].filter(s => Number(s.weight) === top)))]] : []), score: 11 + big + Math.min((top / since - 1) * 20, 4) });
  }
  // One more rep than you've ever done at a weight (or anything heavier): the heaviest one in reach.
  const all = same.flatMap(([d, l]) => l.map(s => ({ d, w: Number(s.weight), r: s.reps })));
  const cand = all.filter(s => s.w > 0 && s.r >= 2 && s.r <= 11 && s.w >= since * 0.9 && fits(s.w, s.r + 1) && !all.some(o => o.w >= s.w && o.r > s.r))
    .sort((a, b) => b.w - a.w || a.d.localeCompare(b.d))[0];
  if (cand) {
    const times = new Set(all.filter(s => s.w === cand.w && s.r === cand.r).map(s => s.d)).size, is = fmtLoad(cand.w) + tag(unit) + ' × ' + cand.r;
    out.push({ ...base, kind: 'more', w: cand.w, reps: cand.r + 1, due: fmtLoad(cand.w) + tag(unit) + ' × ' + (cand.r + 1),
      why: times > 2 ? is + ' on ' + numWord(times) + ' different days. One more rep to go.' : 'You got ' + is + ' on ' + on(cand.d) + '. One more rep to go.',
      steps: ramp(cand.w, cand.r + 1, unit), line: (firstDay !== cand.d ? [began] : []).concat([[short(cand.d), is]]), score: 7 + big + Math.min(times, 5) * 1.3 });
  }
  return out;
}

// Every lift that could be on the list, best first: { ...item, name, muscle, score }. sets and h as in build.
function poolOf(sets, year, h) {
  const cutoff = fromOf(year), byEx = new Map();
  for (const s of sets) {
    if (s.is_warmup === true || !(s.performed_on < cutoff) || (s.reps == null && !(s.duration_s > 0)) || s.distance_m != null) continue;
    if (!byEx.has(s.exercise_id)) byEx.set(s.exercise_id, new Map());
    const m = byEx.get(s.exercise_id);
    if (!m.has(s.performed_on)) m.set(s.performed_on, []);
    m.get(s.performed_on).push(s);
  }
  const pool = [];
  for (const [id, m] of byEx) {
    const ex = h.ex(id);
    if (!ex || SKIP.test(ex.name)) continue;
    const days = believable([...m].sort((a, b) => a[0].localeCompare(b[0]))), rs = reasons(ex, days, cutoff, h).sort((a, b) => b.score - a.score);
    if (rs[0]) pool.push({ ...rs[0], name: ex.name, muscle: h.muscle(ex) || '' });
  }
  return pool.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
}
const clean = ({ name, muscle, score, ...x }) => x;

// Your list. sets: your working sets (the last 120 days, and each older lift's last day); h: { ex(id)
// -> { id, name }, muscle(ex) -> key, days: every gym day, firstDay }. Returns { list, spares }: up to
// eight for the week, the biggest last, and more to swap in. Too little to go on gives an empty list.
export function build(sets, year, h) {
  const pool = poolOf(sets, year, h);
  // The best eight, spread over the body and over the ways onto the list.
  const picked = [];
  while (pool.length && picked.length < DAYS + 6) {
    const week = picked.slice(0, DAYS), n = (k, v) => week.filter(p => p[k] === v).length;
    const worth = p => p.score - 4 * n('muscle', p.muscle) - 2 * Math.max(0, n('kind', p.kind) - 1);
    const best = picked.length < DAYS ? pool.reduce((a, p) => (worth(p) > worth(a) ? p : a)) : pool[0];
    picked.push(...pool.splice(pool.indexOf(best), 1));
  }
  // Christmas Day is easier with something you can do at home: make room for one if you have one.
  if (picked.length > DAYS && !picked.slice(0, DAYS).some(atHome)) {
    const all = picked.slice(DAYS).concat(pool), home = all.find(atHome);
    if (home) { const out = picked[DAYS - 1], at = picked.indexOf(home); picked[DAYS - 1] = home; if (at >= 0) picked[at] = out; }
  }
  if (picked.length < FEWEST) return { list: [], spares: [] };
  return { list: inOrder(picked.slice(0, DAYS)).map(clean), spares: picked.slice(DAYS).map(clean) };
}
// A list saved under older rules, worked out again: the same lifts on the same days, with today's targets.
// What you've got stays as it was. A lift that has nothing to ask for any more makes way for another.
export function refit(old, sets, year, h) {
  const pool = poolOf(sets, year, h), kept = p => !!progress(p, sets, year).on;
  const used = new Set(old.list.filter(p => kept(p) || pool.some(q => q.ex === p.ex)).map(p => p.ex)), extra = pool.filter(q => !used.has(q.ex));
  const list = old.list.map(p => (kept(p) ? p : pool.find(q => q.ex === p.ex) || extra.shift())).filter(Boolean).map(clean);
  return { list, spares: extra.slice(0, old.spares.length).map(clean) };
}
// The week's order: the best strength one last, an easy return first, and no two days running on the
// same part of the body (least of all just before the last). Christmas Day gets one you can do at home, if there is one.
const atHome = p => !p.w && /push-?ups?|squat|lunge|plank|sit-?ups?|crunch|glute bridge/i.test(p.name);
function inOrder(week) {
  const strong = week.filter(p => p.kind === 'near' || p.kind === 'more'), last = strong[0] || week[0];
  const rest = week.filter(p => p !== last), region = p => REGION[p.muscle] || p.muscle;
  let best = null, cost = Infinity;
  const go = (done, left) => {
    if (!left.length) {
      const all = done.concat(last);
      const c = (all.length === DAYS && !atHome(all[1]) ? 4 : 0) + all.reduce((s, p, i) => s + (i && region(p) === region(all[i - 1]) ? (i === all.length - 1 ? 5 : 2) : 0), all[0].kind === 'again' ? 0 : 1);
      if (c < cost) { cost = c; best = all; }
      return;
    }
    left.forEach((p, i) => go(done.concat(p), left.filter((_, j) => j !== i)));
  };
  go([], rest);
  return best;
}

// How far along a name is, from your sets since December 24: { on: the day you got it (or null),
// have, of } (have: the most sets done in one day).
export function progress(item, sets, year) {
  const from = fromOf(year), byDay = new Map();
  for (const s of sets) if (s.exercise_id === item.ex && s.is_warmup !== true && s.performed_on >= from && counts(item, s)) byDay.set(s.performed_on, (byDay.get(s.performed_on) || 0) + 1);
  const days = [...byDay.keys()].sort();
  return { on: days.find(d => byDay.get(d) >= item.sets) || null, have: Math.min(item.sets, Math.max(0, ...byDay.values())), of: item.sets };
}
const LB = 2.20462;
function counts(item, s) {
  if (item.kind === 'again') return s.reps != null;
  if (item.kind === 'hold') return Number(s.duration_s) >= item.sec;
  const w = Number(s.weight) * (s.unit === item.unit ? 1 : s.unit === 'kg' ? LB : 1 / LB);
  return s.reps >= item.reps && w >= item.w - 0.01;
}
