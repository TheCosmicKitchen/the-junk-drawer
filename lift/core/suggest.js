// The weight a routine step suggests. ✓ logs it in one tap, so it has to be one you'd really use.
//
// Weights are per person: a step only says exercise, sets and reps, plus a rule.
//   last         your last working weight for that lift
//   progress     the same, plus N when you hit every rep last time (for 3×5 / 5×5 style programs)
//   percent_1rm  a percent of your best estimated 1-rep max of the last four months
//   fixed        a set weight, for the person who set it (anyone else gets their last)
// A lift you've never logged gets no guess: the weight box starts empty.
//
// What counts as your last:
//   - the last day you did it. If that was for quite different reps, the last day you did about as many
//     (within 2) instead, when it still says how strong you are: Thursday's 3 × 10 says little about
//     Monday's 5 × 3. It doesn't when it's over four weeks older, from before a break, more than a tenth
//     off what you did last, or when last time was a try at this same step that came up short.
//   - not a plan's light week, or next week would start from the light weight.
// A mistyped weight is caught when it's logged (oddSet in logic.js), not guessed at here.
// After a while away (checked against what the crew really lifted on their first day back):
//   - three weeks without this lift, but still training: the same weight, nothing added.
//   - three weeks without any training: a tenth lighter.
//
// Pure functions, no page or storage: app.js hands over the sets and draws the answer.
import { LB_PER_KG, addDays, daysBetween, e1rm, fmtLoad, fmtNum } from './logic.js';

export const AWAY = 21, BACK = 120, NEAR_DAYS = 28, NEAR_REPS = 2, EASE = 0.9;
const small = unit => (unit === 'kg' ? 1.25 : 2.5), big = unit => (unit === 'kg' ? 2.5 : 5);
const to = (n, step, how) => how(n / step + (how === Math.floor ? 1e-9 : 0)) * step;
// Down to a weight you can load; never to nothing.
export const roundDown = (w, unit) => to(w, small(unit), Math.floor) || w;
export const roundNear = (w, unit) => to(w, big(unit), Math.round) || small(unit);
export const convert = (w, from, unit) => (from === unit ? w : from === 'kg' ? w * LB_PER_KG : w / LB_PER_KG);
const weeks = days => Math.floor(days / 7) + ' weeks';
// How strong a set says you are (an estimated 1-rep max). Past 12 reps it says too much, so no more than 12 count.
const strength = s => Number(s.weight) * (s.reps > 1 ? 1 + Math.min(s.reps, 12) / 30 : 1);
const lastDay = sets => sets.reduce((m, s) => (s.performed_on > m ? s.performed_on : m), '');
const heaviest = (sets, field) => sets.reduce((m, s) => ((Number(s.weight) - Number(m.weight) || (s[field] || 0) - (m[field] || 0)) > 0 ? s : m));

// The day your last weight comes from, for this many reps (see the top).
function dayFor(sets, reps, days) {
  const day = lastDay(sets), close = s => s.reps != null && Math.abs(s.reps - reps) <= NEAR_REPS;
  const now = sets.filter(s => s.performed_on === day);
  if (reps == null || now.some(close)) return day;
  const near = sets.filter(s => close(s) && s.performed_on >= addDays(day, -NEAR_DAYS));
  if (!near.length) return day;
  const from = lastDay(near), then = near.filter(s => s.performed_on === from), a = heaviest(now, 'reps'), b = heaviest(then, 'reps');
  if (a.unit !== b.unit || !(b.weight > 0) || longestGap(days, from, day) >= AWAY) return day;
  const ratio = Math.max(...now.map(strength)) / Math.max(...then.map(strength));
  const fellShort = a.reps < reps && Number(a.weight) >= Number(b.weight) && Number(a.weight) <= Number(b.weight) * 1.1;
  return ratio < 0.9 || ratio > 1.1 || fellShort ? day : from;
}
// The longest stretch of days without any training between two days (`days`: every day you trained).
export function longestGap(days, from, to) {
  let prev = from, most = 0;
  for (const d of [...new Set(days)].filter(d => d > from && d < to).sort().concat(to)) { most = Math.max(most, daysBetween(prev, d)); prev = d; }
  return most;
}

// it: the step ({ sets, load_mode, load_value, unit }).
// o.field, o.target   what the step counts (reps, duration_s, distance_m) and how many
// o.sets              your sets of this lift: the last four months, or the last day before that
// o.today, o.unit     today, and the unit for a lift you've never done
// o.days              every day you trained, any lift
// o.own               the step is in a routine of yours
// o.older             you've done this lift, even if its sets aren't on the phone
// o.light(day)        whether that day was in a plan's light week
// o.plan              following a plan: { week, pct, factor, name } (this lift's % and the week's share)
// → { weight, unit, reps, field, target, why, ref }: weight null = no guess; ref = the set it came from.
const MISSING = 'your last time isn’t on this phone: enter a weight';
export function suggest(it, o) {
  const { field, target, today } = o, reps = field === 'reps' ? target : null, plan = o.plan || {};
  const out = (weight, unit, why, ref = null) => ({ weight, unit, reps, field, target, why, ref });
  const ease = (g, f) => (f < 1 && g.weight > 0 ? { ...g, weight: roundDown(g.weight * f, g.unit), why: plan.name + ' week: ' + Math.round(f * 100) + '% of ' + fmtLoad(g.weight) } : g);
  const f = field === 'reps' && plan.factor || 1;

  const all = (o.sets || []).filter(s => s.is_warmup !== true && !s.deleted_at), past = all.filter(s => s.performed_on < today);
  let sets = past.length ? past : all;
  const latest = lastDay(sets);   // the lift's last day, light or not
  const full = o.light ? sets.filter(s => !o.light(s.performed_on)) : sets, onlyLight = sets.length > 0 && !full.length;
  if (!onlyLight) sets = full;

  // The set your last weight comes from: that day's heaviest, for about as many reps if there is one.
  const from = sets.length ? dayFor(sets, reps, o.days || []) : '', then = sets.filter(s => s.performed_on === from);
  const near = reps == null ? [] : then.filter(s => s.reps != null && Math.abs(s.reps - reps) <= NEAR_REPS);
  const ref = then.length ? heaviest(near.length ? near : then, field) : null;
  const unit = ref ? ref.unit : it.unit || o.unit;
  const since = ref ? daysBetween(latest, today) : 0, off = ref ? longestGap(o.days || [], latest, today) : 0;
  const lighter = w => { const x = roundDown(w * EASE, unit); return w > 0 && x >= w * 0.8 ? x : w; };   // no smaller dumbbell to go down to

  // A percent of your best: this week's from the plan, or the step's own.
  let mode = it.load_mode || 'last';
  const pct = plan.pct != null && field === 'reps' ? plan.pct : mode === 'percent_1rm' ? Number(it.load_value) : null;
  if (pct != null) {
    const what = L => (plan.pct != null ? 'week ' + plan.week + ': ' : '') + L;
    const best = Math.max(0, ...sets.filter(s => s.reps != null && s.performed_on >= addDays(latest, -BACK)).map(s => convert(strength(s), s.unit, unit)));
    if (best) {
      const most = best * 1.025 / (reps > 1 ? 1 + reps / 30 : 1), asked = best * pct / 100, tooMuch = reps != null && asked > most, near5 = roundNear(asked, unit);
      let weight = tooMuch ? to(most, big(unit), Math.floor) || roundDown(most, unit) : reps != null && near5 > most ? roundDown(asked, unit) : near5, why = what(tooMuch ? 'about the most for ' + reps + ' reps (' + fmtNum(pct, 1) + '% would be too heavy)' : fmtNum(pct, 1) + '% of your best lately');
      if (off >= AWAY && lighter(weight) < weight) { weight = lighter(weight); why += ', lighter after ' + weeks(off) + ' off'; }
      return plan.pct != null ? out(weight, unit, why, ref) : ease(out(weight, unit, why, ref), f);
    }
    if (plan.pct == null) {
      if (!ref) return out(null, unit, o.older ? MISSING : fmtNum(pct, 1) + '% of your best, once you’ve logged it');
      mode = 'last';   // done without weight so far
    }
  }
  // A set weight is the author's own number: it's for them, and anyone else following uses their last.
  if (mode === 'fixed') {
    if (o.own) return ease(out(Number(it.load_value), it.unit || o.unit, 'the set weight', ref), f);
    mode = 'last';
  }
  if (!ref) return out(null, unit, o.older ? MISSING : 'first time: enter a weight');

  const w0 = Number(ref.weight);
  let weight = w0, why = 'your last';
  if (w0 > 0 && reps != null && ref.reps != null && ref.reps !== reps) {
    weight = roundDown((e1rm(w0, ref.reps) || w0 * (1 + ref.reps / 30)) / (reps === 1 ? 1 : 1 + reps / 30), unit);
    why = 'from your last ' + ref.reps + ' × ' + fmtLoad(w0);
  }
  // Nothing is added in a light week. Nor from a set of far more reps: that's worked out above instead.
  if (mode === 'progress' && w0 > 0 && f === 1 && !(reps != null && ref.reps > reps * 1.5 + 1)) {
    const hit = sets.filter(s => s.performed_on === from && s.unit === unit && Number(s.weight) >= w0 && Number(s[field]) >= target).length >= it.sets;
    if (hit) {
      const add = it.unit === unit ? Number(it.load_value) : Math.max(small(unit), to(convert(Number(it.load_value), it.unit, unit), small(unit), Math.round));
      if (since >= AWAY) { weight = w0; why = 'same as last time, ' + weeks(since) + ' ago'; }
      else { weight = w0 + add; why = '+' + fmtLoad(add) + ': you hit every rep last time'; }
    } else if (Number(ref[field]) >= target) { weight = w0; why = 'same again until you hit every rep'; }
  }
  if (off >= AWAY && weight > 0) {
    const w = lighter(weight);
    if (f < 1) return ease(out(weight, unit, why, ref), Math.min(f, EASE));
    if (w < weight) return out(w, unit, 'lighter after ' + weeks(off) + ' off (last: ' + fmtLoad(w0) + (ref.reps ? ' × ' + ref.reps : '') + ')', ref);
  }
  return ease(out(weight, unit, why, ref), onlyLight ? 1 : f);
}

// Whether a set at this weight counts your bodyweight: your last one did, or there's nothing on the bar
// for a lift you do with your own body.
export const countsBody = (weight, ref, supports) => !!(ref && ref.count_bodyweight) || (!!supports && !(weight > 0));
