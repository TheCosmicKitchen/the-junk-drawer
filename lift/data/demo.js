// The demo store (?demo): a few weeks of believable lifting, held in memory. Nothing is saved.
// Same methods as SupaStore (store.js).
import { localDate, addDays, setVolume } from '../core/logic.js';
import * as TR from '../core/tracking.js';

// ---------------------------------------------------------------------------
// Demo: a few weeks of believable lifting, held in memory.
// ---------------------------------------------------------------------------
const DEMO_EXERCISES = [
  ['Bench Press', ['bench', 'Barbell Bench Press']], ['Barbell Squat', ['squat', 'Barbell Full Squat']], ['Deadlift', []], ['Lat Pulldown', []],
  ['Shoulder Press', ['ohp']], ['Bicep Curl', ['curl']], ['Dips', []], ['Leg Press', []],
  ['Face Pull', []], ['Hip Thrust', []], ['Seated Cable Row', []], ['Tricep Pushdown', []],
  ['Pull Up', ['pullups', 'pull-ups']], ['Goblet Squat', []], ['Lateral Raise', []], ['RDL', ['romanian deadlift']],
  ['Plank', [], 'time'], ['Farmer\'s Carry', ['farmers walk'], 'distance'],
];
// ?demo&four=6: the lifts of the 400 (core/fourhundred.js) and that many past attempts at it, a week
// or so apart. &four=0: the lifts but no attempts, and no Sit-ups, so the page offers to add them.
const FOUR = (() => { try { const v = new URLSearchParams(location.search).get('four'); return v == null ? null : Math.min(20, Math.max(0, Number(v) || 0)); } catch (e) { return null; } })();
// What some demo lifts work, as the exercemus list has it: [main, secondary, equipment]. The rest have
// none, so the demo shows both kinds (real data, and muscles read from the name).
const DEMO_MUSCLES = {
  'Bench Press': [['chest'], ['shoulders', 'triceps'], ['barbell', 'bench']], 'Barbell Squat': [['quads'], ['calves', 'glutes', 'hamstrings', 'lower back'], ['barbell']],
  Deadlift: [['lower back'], ['forearms', 'glutes', 'hamstrings', 'lats', 'middle back', 'quads', 'traps'], ['barbell']],
  'Lat Pulldown': [['lats'], ['biceps', 'middle back', 'shoulders'], ['cable']], 'Bicep Curl': [['biceps'], ['forearms'], ['dumbbell']],
  'Seated Cable Row': [['middle back'], ['biceps', 'lats', 'shoulders'], ['cable']], 'Tricep Pushdown': [['triceps'], [], ['cable']],
  RDL: [['hamstrings'], ['calves', 'glutes', 'lower back'], ['barbell']],
};
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2));
// ?demo&big=3: a stress test with years of heavy history, 90 extra routines, a full season feed and
// years of weigh-ins. Demo only; nothing leaves the browser.
const BIG = (() => { try { return Math.min(10, Math.max(0, Number(new URLSearchParams(location.search).get('big')) || 0)); } catch (e) { return 0; } })();

const DEMO_CARDIO = ['Walk', 'Run', 'Rowing machine', 'Bike', 'Elliptical', 'Stair climber', 'Swim'];

export class DemoStore {
  constructor() {
    this.demo = true;
    this.exercises = DEMO_EXERCISES.map(([name, , logType], i) => ({ id: 'ex' + i, name, supports_bodyweight: /Dips|Pull Up|Plank/.test(name), kind: 'strength', log_type: logType || 'reps',
      muscles: (DEMO_MUSCLES[name] || [[]])[0], muscles_also: (DEMO_MUSCLES[name] || [[], []])[1], equipment: (DEMO_MUSCLES[name] || [[], [], []])[2], deleted_at: null }))
      .concat(DEMO_CARDIO.map((name, i) => ({ id: 'cx' + i, name, supports_bodyweight: false, kind: 'cardio', deleted_at: null })));
    this.cardioRows = [{ id: uid(), exercise_id: 'cx1', performed_on: addDays(localDate(), -2), minutes: 28, distance: 5.2, distance_unit: 'km', created_at: new Date().toISOString() }];
    this.aliases = DEMO_EXERCISES.flatMap(([, al], i) => al.map(alias => ({ exercise_id: 'ex' + i, alias })));
    // Stress test: a catalogue the size of the real one (about 250 lifts), from tools × movements.
    if (BIG) {
      const tools = ['Barbell', 'Dumbbell', 'Cable', 'Machine', 'Kettlebell', 'Band', 'Smith Machine', 'Landmine', 'Single-Arm Dumbbell', 'Incline Dumbbell', 'Seated Cable', 'Standing Cable'];
      const moves = ['Bench Press', 'Row', 'Curl', 'Overhead Press', 'Lateral Raise', 'Fly', 'Squat', 'Lunge', 'Romanian Deadlift', 'Shrug', 'Kickback', 'Pullover', 'Hip Thrust', 'Calf Raise', 'Upright Row', 'Face Pull', 'Good Morning', 'Split Squat', 'Reverse Fly', 'Skull Crusher', 'Step Up'];
      let k = 0;
      for (const m of moves) for (const t of tools) if (k < 234 && !this.exercises.some(e => e.name === t + ' ' + m))
        this.exercises.push({ id: 'big' + k++, name: t + ' ' + m, supports_bodyweight: false, kind: 'strength', deleted_at: null });
    }
    this.sets = [];
    // Push / pull / legs, three or four days a week, slowly getting stronger.
    const plan = [
      [['ex0', 135, 8, 3], ['ex4', 85, 8, 3], ['ex6', 0, 10, 3], ['ex11', 50, 12, 3]],
      [['ex3', 120, 10, 3], ['ex10', 110, 10, 3], ['ex5', 30, 10, 3], ['ex8', 40, 15, 3]],
      [['ex1', 185, 5, 4], ['ex15', 155, 8, 3], ['ex7', 270, 10, 3], ['ex9', 185, 10, 3]],
    ];
    const today = localDate();
    let n = 0;
    for (let back = 52; back >= 1; back--) {
      if ([1, 3, 5].includes((back * 3) % 7) === false && back % 7 !== 2) continue;
      const day = addDays(today, -back), block = plan[n++ % 3], grow = Math.floor((52 - back) / 10);
      let minute = 0;
      block.forEach(([ex, w, r, sets]) => {
        for (let s = 0; s < sets; s++) this.push({
          exercise_id: ex, performed_on: day, logged_at: new Date(new Date(day + 'T18:00:00').getTime() + (minute++) * 150000).toISOString(),
          weight: w ? w + grow * (w >= 100 ? 10 : 5) : 0, reps: Math.max(3, r - (s === sets - 1 ? 1 : 0)), unit: 'lb',
          count_bodyweight: ex === 'ex6', bodyweight: ex === 'ex6' ? 180 : null });
      });
      // Push days end with planks, leg days with carries: sets measured in time and distance.
      const at = () => new Date(new Date(day + 'T18:00:00').getTime() + (minute++) * 150000).toISOString();
      if (block === plan[0]) for (let s = 0; s < 2; s++) this.push({ exercise_id: 'ex16', performed_on: day, logged_at: at(), weight: 0, reps: null, duration_s: 45 + grow * 5, unit: 'lb' });
      if (block === plan[2]) for (let s = 0; s < 2; s++) this.push({ exercise_id: 'ex17', performed_on: day, logged_at: at(), weight: 60 + grow * 5, reps: null, distance_m: 36.58, unit: 'lb' });
    }
    if (BIG) this.bigHistory(today);
    if (FOUR != null) this.fourHistory(today);
  }
  fourHistory(today) {
    ['Push-ups', 'Inverted Row', 'Bodyweight Squat', 'Sit-ups'].slice(0, FOUR ? 4 : 3).forEach((name, i) => this.exercises.push({ id: 'four' + i, name, supports_bodyweight: true, kind: 'strength', log_type: 'reps', muscles: [], muscles_also: [], equipment: [], deleted_at: null }));
    // How each hundred was split, from the first go to the latest: fewer, bigger sets.
    const split = [[20, 15, 15, 10, 10, 10, 10, 10], [25, 20, 15, 15, 15, 10], [30, 25, 20, 15, 10], [35, 25, 20, 20], [40, 30, 30]];
    for (let k = 0; k < FOUR; k++) {
      const back = (FOUR - k) * 8 - 3, day = addDays(today, -back), t0 = new Date(day + 'T07:10:00').getTime();
      const plans = [0, 1, 2, 3].map(m => split[Math.min(4, Math.floor(k / 2) + (m === 2 ? 2 : m === 3 ? 1 : 0))]);
      let clock = 0;
      for (let r = 0; r < 8; r++) for (let m = 0; m < 4; m++) {
        const reps = plans[m][r]; if (!reps) continue;
        const sec = Math.round(reps * [1.5, 2, 1.7, 2.1][m] + 28 - k * 2 + r * 3); clock += sec;
        this.push({ exercise_id: 'four' + m, performed_on: day, logged_at: new Date(t0 + clock * 1000).toISOString(), weight: 0, reps, duration_s: sec, unit: 'lb', notes: '400 · 7:10 AM' });
      }
    }
  }
  // Stress test (?demo&big=3): N years, five days a week, eight lifts of four sets each (about 32 sets a
  // day), over every demo exercise, before the usual last 52 days. Plus big routines, feed and weigh-ins below.
  bigHistory(today) {
    const ids = this.exercises.filter(e => e.kind === 'strength').map(e => e.id);
    for (let back = 53; back <= 53 + BIG * 365; back++) {
      if (back % 7 === 0 || back % 7 === 3) continue;
      const day = addDays(today, -back), t0 = new Date(day + 'T07:00:00').getTime();
      for (let k = 0; k < 8; k++) {
        const ex = ids[(back * 3 + k * 5) % ids.length], w = 45 + ((back * 7 + k * 13) % 40) * 5;
        for (let s = 0; s < 4; s++) this.push({ exercise_id: ex, performed_on: day, logged_at: new Date(t0 + (k * 4 + s) * 120000).toISOString(),
          weight: w, reps: 5 + ((back + s) % 8), unit: 'lb' });
      }
    }
  }
  push(r) {
    const row = { id: uid(), date_only: false, is_warmup: false, notes: null, import_batch_id: null, deleted_at: null,
      count_bodyweight: false, bodyweight: null, duration_s: null, distance_m: null, rpe: null, ...r };
    this.sets.push(row);
    return row;
  }
  live() { return this.sets.filter(s => !s.deleted_at); }
  async session() { return { user: { email: 'demo@example.com' } }; }
  async signIn() {}
  async signOut() { location.search = ''; }
  async aal() { return { currentLevel: 'aal2', nextLevel: 'aal2' }; }
  async updatePassword() {}
  async features() { return null; }   // the demo keeps them on the device only
  async saveFeatures() {}
  async me() { return { display_name: 'Demo lifter', is_admin: true, mfa_required: false, mfa_ok: true }; }
  async catalog() { return { exercises: structuredClone(this.exercises), aliases: structuredClone(this.aliases) }; }
  async setsSince(date) { return this.live().filter(s => s.performed_on >= date).sort(byNewest).map(clone); }
  async fourBefore(date) { return this.live().filter(s => /^400 · /.test(s.notes || '') && s.performed_on < date).sort(byNewest).map(clone); }
  async daySets(date) { return this.live().filter(s => s.performed_on === date).sort((a, b) => a.logged_at.localeCompare(b.logged_at)).map(clone); }
  async lastFor(exerciseId, beforeDate) {
    const rows = this.live().filter(s => s.exercise_id === exerciseId && (!beforeDate || s.performed_on < beforeDate)).sort(byNewest);
    const day = rows[0] && rows[0].performed_on;
    return rows.filter(r => r.performed_on === day).reverse().map(clone);
  }
  async lastDaysBefore(date) {
    const last = new Map();
    for (const s of this.live()) if (s.performed_on < date && (!last.has(s.exercise_id) || s.performed_on > last.get(s.exercise_id))) last.set(s.exercise_id, s.performed_on);
    return this.live().filter(s => last.get(s.exercise_id) === s.performed_on).sort((a, b) => a.logged_at.localeCompare(b.logged_at)).map(clone);
  }
  async days() {
    const m = new Map();
    for (const s of this.live()) {
      if (s.is_warmup === true) continue;
      const d = m.get(s.performed_on) || { performed_on: s.performed_on, sets: 0, ex: new Set(), volume_lb: 0, volume_kg: 0 };
      d.sets++; d.ex.add(s.exercise_id); d['volume_' + s.unit] += setVolume(s);
      m.set(s.performed_on, d);
    }
    return [...m.values()].map(({ ex, ...d }) => ({ ...d, exercises: ex.size })).sort((a, b) => b.performed_on.localeCompare(a.performed_on));
  }
  async bests() {
    const m = new Map();
    for (const s of this.live().sort((a, b) => a.performed_on.localeCompare(b.performed_on))) {
      if (s.is_warmup === true || s.reps == null) continue;   // holds and carries keep their bests in feats()
      const k = s.exercise_id + '|' + s.unit + '|' + s.reps, cur = m.get(k);
      if (!cur || s.weight > cur.heaviest) m.set(k, { exercise_id: s.exercise_id, unit: s.unit, reps: s.reps, heaviest: s.weight, first_lifted_on: s.performed_on });
    }
    return [...m.values()];
  }
  async feats() {   // the same rule as the database: each set's main measure and its load
    const m = new Map();
    for (const s of this.live().sort((a, b) => a.performed_on.localeCompare(b.performed_on))) {
      if (s.is_warmup === true) continue;
      for (const [metric, unit, best] of TR.featsOf(s)) {
        const k = s.exercise_id + '|' + metric + '|' + unit, cur = m.get(k);
        if (!cur || best > cur.best) m.set(k, { exercise_id: s.exercise_id, metric, unit, best, first_on: s.performed_on });
      }
    }
    return [...m.values()];
  }
  async addSet(r) { return clone(this.push({ ...r, logged_at: r.logged_at || new Date().toISOString() })); }
  async addSets(rows) {
    if (rows.some(r => r.id && this.sets.some(x => x.id === r.id))) throw new Error('duplicate key value violates unique constraint "lift_sets_pkey"');
    const out = []; for (const r of rows) out.push(await this.addSet(r)); return out;
  }
  async setsByIds(ids) { return ids.map(id => this.sets.find(x => x.id === id)).filter(Boolean).map(clone); }
  async updateSet(id, patch) {
    const s = this.sets.find(x => x.id === id);
    if (!s) throw new Error('That set is gone.');
    Object.assign(s, patch);
    return clone(s);
  }
  deleteSet(id) { return this.updateSet(id, { deleted_at: new Date().toISOString() }); }
  restoreSet(id) { return this.updateSet(id, { deleted_at: null }); }
  async moveSets(fromId, toId) { let n = 0; for (const s of this.sets) if (s.exercise_id === fromId) { s.exercise_id = toId; n++; } return n; }
  async addExercise(name, fields) {
    const e = { id: uid(), name, supports_bodyweight: false, kind: 'strength', log_type: 'reps', deleted_at: null, ...fields };
    this.exercises.push(e);
    return clone(e);
  }
  async updateExercise(id, patch) {
    const e = this.exercises.find(x => x.id === id);
    Object.assign(e, patch);
    return clone(e);
  }

  // ----- people: you, and a pretend friend who shares a routine -----
  async userId() { return 'me'; }
  knownUser() { return 'me'; }
  async memberNames() { return [{ user_id: 'me', display_name: 'Demo lifter', avatar: this.avatar || null }, { user_id: 'alex', display_name: 'Alex', avatar: 'bear' }]; }
  async setAvatar(key) { this.avatar = key || null; }

  // ----- routines -----
  seedRoutines() {
    if (this.templates) return;
    const now = new Date().toISOString();
    this.templates = [
      { id: 't-push', name: 'Push day', notes: 'Heavy bench, then accessories.', is_shared: false, kind: 'workout', created_by: 'me', updated_at: now },
      { id: 't-legs', name: 'Alex’s leg day', notes: 'No skipping.', is_shared: true, kind: 'workout', created_by: 'alex', updated_at: now },
      { id: 't-pull', name: 'Alex’s pull day', notes: '', is_shared: true, kind: 'workout', created_by: 'alex', updated_at: now },
      { id: 'b-bench', name: 'Bench & triceps', notes: '', is_shared: true, kind: 'block', created_by: 'me', updated_at: now },
      { id: 'b-arms', name: 'Arms finisher', notes: '', is_shared: false, kind: 'block', created_by: 'me', updated_at: now },
      { id: 'b-calves', name: 'Hips & legs', notes: '', is_shared: true, kind: 'block', created_by: 'alex', updated_at: now },
    ];
    const it = (template_id, exercise_id, position, sets, reps, load_mode, load_value) =>
      ({ id: uid(), template_id, exercise_id, position, sets, reps, load_mode, load_value, unit: 'lb' });
    this.items = [
      it('t-push', 'ex0', 1, 3, 5, 'percent_1rm', 80), it('t-push', 'ex4', 2, 3, 8, 'last', 0), it('t-push', 'ex6', 3, 3, 10, 'last', 0), it('t-push', 'ex11', 4, 3, 12, 'last', 0),
      it('t-legs', 'ex1', 1, 4, 5, 'percent_1rm', 75), it('t-legs', 'ex15', 2, 3, 8, 'last', 0), it('t-legs', 'ex7', 3, 3, 10, 'last', 0),
      it('t-pull', 'ex3', 1, 3, 10, 'last', 0), it('t-pull', 'ex10', 2, 3, 10, 'last', 0), it('t-pull', 'ex5', 3, 3, 10, 'last', 0),
      it('b-bench', 'ex0', 1, 3, 5, 'last', 0), it('b-bench', 'ex11', 2, 3, 10, 'last', 0),
      it('b-arms', 'ex5', 1, 3, 10, 'last', 0), it('b-arms', 'ex11', 2, 3, 12, 'last', 0),
      it('b-calves', 'ex9', 1, 3, 10, 'last', 0), it('b-calves', 'ex7', 2, 3, 12, 'last', 0),
    ];
    this.subs = [{ id: uid(), template_id: 't-legs' }];
    if (BIG) {   // stress test: up to the 100-routine cap, 12 steps each
      const ids = this.exercises.filter(e => e.kind === 'strength').map(e => e.id);
      for (let n = 1; n <= 90; n++) {
        const id = 't-big' + n;
        this.templates.push({ id, name: 'Stress routine ' + n, notes: '', is_shared: n % 3 === 0, kind: n % 5 === 0 ? 'block' : 'workout', created_by: n % 4 === 0 ? 'alex' : 'me', updated_at: now });
        for (let p = 1; p <= 12; p++) this.items.push(it(id, ids[(n + p * 7) % ids.length], p, 4, 8, 'last', 0));
      }
    }
  }
  async routines() {
    this.seedRoutines();
    const visible = this.templates.filter(t => !t.deleted_at && (t.created_by === 'me' || t.is_shared));
    const ids = new Set(visible.map(t => t.id));
    return {
      templates: visible.map(clone),
      items: this.items.filter(i => !i.deleted_at && ids.has(i.template_id)).sort((a, b) => a.position - b.position).map(clone),
      subs: this.subs.filter(s => !s.deleted_at).map(clone),
    };
  }
  async addRoutine(f) { this.seedRoutines(); const t = { id: uid(), notes: '', is_shared: false, kind: 'workout', created_by: 'me', updated_at: new Date().toISOString(), ...f }; this.templates.push(t); return clone(t); }
  async updateRoutine(id, patch) {
    const t = this.templates.find(x => x.id === id);
    if (!t || t.created_by !== 'me') throw new Error('That isn’t allowed for your account.');
    Object.assign(t, patch, { updated_at: new Date().toISOString() });
    return clone(t);
  }
  deleteRoutine(id) { return this.updateRoutine(id, { deleted_at: new Date().toISOString() }); }
  async addItem(f) { const i = { id: uid(), position: 1, sets: 3, reps: 8, load_mode: 'last', load_value: 0, unit: 'lb', rest_s: null, note: null, block_id: null, with_next: false, ...f }; this.items.push(i); return clone(i); }
  async updateItem(id, patch) { const i = this.items.find(x => x.id === id); Object.assign(i, patch); return clone(i); }
  removeItem(id) { return this.updateItem(id, { deleted_at: new Date().toISOString() }); }
  async addItems(rows) { const out = []; for (const r of rows) out.push(await this.addItem(r)); return out; }
  async removeItems(ids) { for (const id of ids) await this.removeItem(id); }
  async subscribe(templateId) { const s = { id: uid(), template_id: templateId }; this.subs.push(s); return clone(s); }
  async unsubscribe(subId) { const s = this.subs.find(x => x.id === subId); if (s) s.deleted_at = new Date().toISOString(); }

  // ----- seasons -----
  async seasons() {
    if (!this.seasonRows) {
      const t = localDate();
      this.seasonRows = [
        { id: 's-fall', name: 'Fall block', starts_on: addDays(t, -40), ends_on: addDays(t, 20), is_shared: false, created_by: 'me' },
        // A finished one, so its Wrapped can be seen (and tested).
        { id: 's-oct', name: 'October block', starts_on: addDays(t, -49), ends_on: addDays(t, -9), is_shared: false, created_by: 'me' },
        { id: 's-crew', name: 'Crew winter challenge', starts_on: addDays(t, -30), ends_on: addDays(t, 30), is_shared: true, created_by: 'alex' },
      ];
      this.goalRows = [
        { id: uid(), season_id: 's-fall', name: 'Show up', metric: 'visits', target: 24, unit: null },
        { id: uid(), season_id: 's-fall', name: 'Move a mountain', metric: 'volume', target: 400000, unit: 'lb' },
        { id: uid(), season_id: 's-crew', name: 'Show up 30 times', metric: 'visits', target: 30, unit: null },
      ];
      this.seasonSubs = [];
      this.planRows = [
        { id: uid(), season_id: 's-fall', template_id: 't-push', position: 1, weekdays: 0 },
        { id: uid(), season_id: 's-fall', template_id: 't-pull', position: 2, weekdays: 0 },
        { id: uid(), season_id: 's-fall', template_id: 't-legs', position: 3, weekdays: 0 },
      ];
    }
    return { seasons: this.seasonRows.filter(s => !s.deleted_at).map(clone), goals: this.goalRows.filter(g => !g.deleted_at).map(clone),
      subs: this.seasonSubs.filter(s => !s.deleted_at).map(clone), plan: this.planRows.filter(p => !p.deleted_at).map(clone) };
  }
  async addSeason(f) { await this.seasons(); const s = { id: uid(), is_shared: false, created_by: 'me', ...f }; this.seasonRows.push(s); return clone(s); }
  async updateSeason(id, patch) { const s = this.seasonRows.find(x => x.id === id); Object.assign(s, patch); return clone(s); }
  deleteSeason(id) { return this.updateSeason(id, { deleted_at: new Date().toISOString() }); }
  async addPlan(f) { const p = { id: uid(), position: 1, weekdays: 0, ...f }; this.planRows.push(p); return clone(p); }
  async updatePlan(id, patch) { const p = this.planRows.find(x => x.id === id); Object.assign(p, patch); return clone(p); }
  removePlan(id) { return this.updatePlan(id, { deleted_at: new Date().toISOString() }); }
  async addPlans(rows) { const out = []; for (const r of rows) out.push(await this.addPlan(r)); return out; }
  async joinSeason(seasonId, programId) { const s = { id: uid(), season_id: seasonId, program_id: programId || null }; this.seasonSubs.push(s); return clone(s); }
  async setSeasonProgram(subId, programId) { const s = this.seasonSubs.find(x => x.id === subId); s.program_id = programId || null; return clone(s); }
  async seasonPrograms(seasonId) {
    await this.programs();
    const out = this.seasonSubs.filter(x => !x.deleted_at && x.season_id === seasonId).map(x => {
      const p = this.progRows.find(r => r.id === x.program_id && !r.deleted_at);
      return { user_id: 'me', program_id: p ? p.id : null, program_name: p ? p.name : null, days_a_week: p ? (p.doc.days || []).length : 0 };
    });
    if ((await this.standings(seasonId)).some(p => p.user_id === 'alex')) out.push({ user_id: 'alex', program_id: 'p-ppl', program_name: 'Push / Pull / Legs', days_a_week: 3 });
    return out;
  }
  async seasonWins(sn) { return (await this.wins()).filter(w => w.performed_on >= sn.starts_on && w.performed_on <= sn.ends_on); }
  async leaveSeason(subId) { const s = this.seasonSubs.find(x => x.id === subId); if (s) s.deleted_at = new Date().toISOString(); }
  async standings(seasonId) {
    const s = this.seasonRows.find(x => x.id === seasonId);
    const mine = this.sets.filter(x => !x.deleted_at && !x.is_warmup && x.performed_on >= s.starts_on && x.performed_on <= s.ends_on);
    const vol = u => mine.filter(x => x.unit === u).reduce((a, x) => a + (Number(x.weight) + (x.count_bodyweight ? Number(x.bodyweight) || 0 : 0)) * x.reps, 0);
    const people = [{ user_id: 'me', display_name: 'Demo lifter', visits: new Set(mine.map(x => x.performed_on)).size, sets: mine.length, volume_lb: vol('lb'), volume_kg: vol('kg') }];
    if (s.created_by === 'alex')   // the pretend friend is in their own season (and you, once you join)
      people.push({ user_id: 'alex', display_name: 'Alex', visits: 17, sets: 240, volume_lb: 286400, volume_kg: 0 });
    return people;
  }
  async seasonWorkouts(seasonId) {
    const plan = this.planRows.filter(p => !p.deleted_at && p.season_id === seasonId);
    const people = (await this.standings(seasonId)).map(p => p.user_id);
    return plan.flatMap((p, i) => people.map(u => ({ user_id: u, display_name: u === 'me' ? 'Demo lifter' : 'Alex', template_id: p.template_id, times: u === 'me' ? 4 - i : 3 + i })));
  }
  async seasonBests(seasonId) {
    const s = this.seasonRows.find(x => x.id === seasonId);
    const people = await this.standings(seasonId);
    const best = {};
    for (const x of this.live()) if (!x.is_warmup && x.weight > 0 && x.performed_on >= s.starts_on && x.performed_on <= s.ends_on)
      if (!best[x.exercise_id] || Number(x.weight) > best[x.exercise_id].best_weight) best[x.exercise_id] = { best_weight: Number(x.weight), reps: x.reps, unit: x.unit };
    const ids = Object.keys(best).slice(0, 6);
    return ids.flatMap((e, i) => people.map(p => ({ user_id: p.user_id, display_name: p.display_name, exercise_id: e, ...best[e],
      best_weight: p.user_id === 'me' ? best[e].best_weight : best[e].best_weight + (i % 2 ? 10 : -15) })));
  }
  async seasonPrs(seasonId) { return (await this.standings(seasonId)).map(p => ({ user_id: p.user_id, prs: p.user_id === 'me' ? 4 : 3 })); }
  async crewRecords() {
    const best = new Map();
    for (const x of this.live()) if (!x.is_warmup && x.weight > 0 && x.reps <= 12) {
      const e = x.weight * (1 + x.reps / 30);
      if (!best.has(x.exercise_id) || e > best.get(x.exercise_id).e1rm_lb) best.set(x.exercise_id, { exercise_id: x.exercise_id, user_id: 'me', display_name: 'Demo lifter', weight: x.weight, reps: x.reps, unit: x.unit, e1rm_lb: Math.round(e * 10) / 10, performed_on: x.performed_on, lifters: 2 });
    }
    let i = 0;
    for (const r of best.values()) if (i++ % 2) Object.assign(r, { user_id: 'alex', display_name: 'Alex', weight: r.weight + 10, e1rm_lb: Math.round((r.weight + 10) * (1 + r.reps / 30) * 10) / 10 });
    return [...best.values()];
  }
  async seasonDaily(seasonId) {
    const sn = this.seasonRows.find(x => x.id === seasonId);
    const people = await this.standings(seasonId);
    const mine = new Map();
    for (const x of this.live()) if (!x.is_warmup && x.performed_on >= sn.starts_on && x.performed_on <= sn.ends_on) {
      const d = mine.get(x.performed_on) || { performed_on: x.performed_on, sets: 0, volume_lb: 0, volume_kg: 0 };
      d.sets++; d['volume_' + x.unit] += setVolume(x); mine.set(x.performed_on, d);
    }
    const out = [...mine.values()].map(d => ({ user_id: 'me', display_name: 'Demo lifter', ...d }));
    if (people.some(p => p.user_id === 'alex'))
      for (const d of mine.values()) out.push({ user_id: 'alex', display_name: 'Alex', performed_on: addDays(d.performed_on, 1), sets: d.sets + 2, volume_lb: Math.round(d.volume_lb * 0.95), volume_kg: 0 });
    return out;
  }
  async exerciseHistory(exerciseId) {
    return this.live().filter(s => s.exercise_id === exerciseId).sort((a, b) => a.performed_on.localeCompare(b.performed_on))
      .map(s => ({ performed_on: s.performed_on, weight: s.weight, reps: s.reps, duration_s: s.duration_s, distance_m: s.distance_m, count_bodyweight: s.count_bodyweight, unit: s.unit, is_warmup: s.is_warmup }));
  }
  async wins() {
    if (!this.winRows) {
      const t = localDate(), at = d => new Date(d + 'T18:00:00').toISOString(), xmas = t.slice(5, 7) === '12' ? ['present'] : [];
      this.winRows = [
        { id: uid(), kind: 'pr', performed_on: addDays(t, -1), title: 'Lat Pulldown PR', summary: { weight: 180, reps: 10, unit: 'lb' }, created_by: 'alex', created_at: at(addDays(t, -1)) },
        { id: uid(), kind: 'session', performed_on: addDays(t, -1), title: 'Alex’s pull day', created_by: 'alex', created_at: at(addDays(t, -1)),
          summary: { lb: 15400, sets: 18, minutes: 54, lifts: 5, prs: 1, streak: 6, nth: 3, where: 'Fall block · week 3',
            // In December Alex added a Liftsmas gift too: its lifts (the last two) are presents.
            items: [['Lat Pulldown', 4, 10, 180, 'lb', 0, 1], ['Seated Cable Row', 4, 10, 160, 'lb', 0, 0], ['Face Pull', 4, 15, 45, 'lb', 0, 0],
              ['Bicep Curl', 3, 10, 35, 'lb', 0, 0, ...xmas], ['Pull-up', 3, 8, 0, 'lb', 1, 1, ...xmas]] } },
        { id: uid(), kind: 'quest', performed_on: addDays(t, -1), title: 'Show up three times', summary: {}, created_by: 'alex', created_at: at(addDays(t, -1)) },
        { id: uid(), kind: 'goal', performed_on: addDays(t, -1), title: 'Pull 60K · Fall block', summary: {}, created_by: 'alex', created_at: at(addDays(t, -1)) },
        { id: uid(), kind: 'club', performed_on: addDays(t, -3), title: '250K Club', summary: {}, created_by: 'alex', created_at: at(addDays(t, -3)) },
      ];
    }
    if (BIG && !this.bigWins) {   // stress test: the 300 posts a season's feed loads at most, over its last 60 days
      this.bigWins = true;
      const t = localDate(), kinds = ['pr', 'session', 'pr', 'quest', 'pr'];
      for (let i = 0; i < 300; i++) {
        const d = addDays(t, -1 - Math.floor(i / 5)), who = i % 2 ? 'alex' : 'me', kind = kinds[i % 5];
        this.winRows.push({ id: uid(), kind, performed_on: d, created_by: who, created_at: new Date(new Date(d + 'T18:00:00').getTime() + i * 1000).toISOString(),
          title: kind === 'pr' ? 'Bench Press PR' : kind === 'session' ? 'Push day' : 'Show up three times',
          summary: kind === 'pr' ? { weight: 200 + i, reps: 5, unit: 'lb' } : kind === 'session' ? { lb: 12000 + i * 10, sets: 24, minutes: 60, lifts: 6, prs: 1, items: [['Bench Press', 4, 5, 200, 'lb', 0, 1]] } : {} });
      }
    }
    return this.winRows.filter(w => !w.deleted_at).sort((a, b) => b.created_at.localeCompare(a.created_at)).map(clone);
  }
  async postWin(f) {
    await this.wins();
    const have = this.winRows.find(w => !w.deleted_at && w.created_by === 'me' && w.kind === f.kind && w.performed_on === f.performed_on && w.title === f.title);
    if (have) { have.summary = f.summary; return clone(have); }
    const w = { id: uid(), created_by: 'me', created_at: new Date().toISOString(), ...f }; this.winRows.push(w); return clone(w);
  }
  async updateWin(id, patch) { await this.wins(); const w = this.winRows.find(x => x.id === id); if (!w) throw new Error('That post is gone.'); Object.assign(w, patch); return clone(w); }
  async dayCards(day) { await this.wins(); return this.winRows.filter(w => !w.deleted_at && w.created_by === 'me' && w.kind === 'session' && w.performed_on === day).map(clone); }
  async removeWin(id) { const w = this.winRows.find(x => x.id === id); if (w) w.deleted_at = new Date().toISOString(); }
  async workoutDays(fromDate) {
    if (!this.dayRows) this.dayRows = [{ id: uid(), template_id: 't-push', on_date: addDays(localDate(), 1) }, { id: uid(), template_id: 't-pull', on_date: addDays(localDate(), 3) }];
    return this.dayRows.filter(d => !d.deleted_at && d.on_date >= fromDate).sort((a, b) => a.on_date.localeCompare(b.on_date)).map(clone);
  }
  async addWorkoutDay(f) { await this.workoutDays(''); const d = { id: uid(), ...f }; this.dayRows.push(d); return clone(d); }
  async removeWorkoutDay(id) { const d = this.dayRows.find(x => x.id === id); if (d) d.deleted_at = new Date().toISOString(); }
  async bodyweights() {
    if (!this.bwRows) {
      const t = localDate();
      this.bwRows = Array.from({ length: BIG ? 1000 : 14 }, (_, i) => ({ id: uid(), measured_on: addDays(t, -i * 5 - 1), weight: Math.round((181 + i * 0.35 + Math.sin(i) * 0.8) * 10) / 10, unit: 'lb', created_at: new Date().toISOString() }));
    }
    return this.bwRows.filter(b => !b.deleted_at).sort((a, b) => b.measured_on.localeCompare(a.measured_on) || b.created_at.localeCompare(a.created_at)).map(clone);
  }
  async addBodyweight(f) { await this.bodyweights(); const b = { id: uid(), created_at: new Date().toISOString(), ...f }; this.bwRows.push(b); return clone(b); }
  async removeBodyweight(id) { const b = this.bwRows.find(x => x.id === id); if (b) b.deleted_at = new Date().toISOString(); }
  async cardio() { return this.cardioRows.filter(r => !r.deleted_at).sort((a, b) => b.performed_on.localeCompare(a.performed_on) || b.created_at.localeCompare(a.created_at)).map(clone); }
  async addCardio(f) { const r = { id: uid(), performed_on: localDate(), distance: null, distance_unit: null, created_at: new Date().toISOString(), ...f }; this.cardioRows.push(r); return clone(r); }
  async updateCardio(id, patch) { const r = this.cardioRows.find(x => x.id === id); Object.assign(r, patch); return clone(r); }
  async programs() {
    if (!this.progRows) {
      // One shared program from the demo crew, built from the demo routines.
      this.seedRoutines();
      const w = (key, tid) => ({ key, name: (this.templates.find(t => t.id === tid) || {}).name || key,
        steps: this.items.filter(i => i.template_id === tid && !i.deleted_at).map(i => ({ exercise_id: i.exercise_id, sets: i.sets, reps: i.reps, load_mode: 'last', load_value: 0, unit: 'lb', rest_s: null, note: null })) });
      this.progRows = [{ id: 'p-ppl', name: 'Push / Pull / Legs', is_shared: true, created_by: 'alex', updated_at: new Date().toISOString(),
        doc: { v: 1, kind: 'program', weeks: 8, about: 'Three days a week.', workouts: [w('wpush', 't-push'), w('wpull', 't-pull'), w('wlegs', 't-legs')], days: [[1, 'wpush'], [3, 'wpull'], [5, 'wlegs']] } }];
    }
    return this.progRows.filter(r => !r.deleted_at).map(clone); }
  async addProgram(f) { await this.programs(); const r = { id: uid(), created_by: 'me', is_shared: false, updated_at: new Date().toISOString(), ...f }; this.progRows.unshift(r); return clone(r); }
  async updateProgram(id, patch) { const r = (this.progRows || []).find(x => x.id === id); Object.assign(r, patch, { updated_at: new Date().toISOString() }); return clone(r); }
  async removeProgram(id) { const r = (this.progRows || []).find(x => x.id === id); if (r) r.deleted_at = new Date().toISOString(); }
  async planRuns() { return (this.runRows || []).filter(r => !r.deleted_at).map(clone); }
  async startPlan(programId, startsOn) {
    this.runRows = this.runRows || [];
    if (this.runRows.some(r => !r.deleted_at && !r.ended_on)) throw new Error('duplicate key value violates unique constraint "lift_plan_runs_one_live"');
    const r = { id: uid(), program_id: programId, starts_on: startsOn, ended_on: null };
    this.runRows.unshift(r); return clone(r);
  }
  async updatePlanRun(id, patch) { const r = this.runRows.find(x => x.id === id); Object.assign(r, patch); return clone(r); }
  async seasonRuns() { this.runRows = this.runRows || []; return this.runRows.filter(r => !r.deleted_at).map(clone); }
  async addRun(f) { await this.seasonRuns(); const r = { id: uid(), created_by: 'me', ...f }; this.runRows.push(r); return clone(r); }
  async endRun(id) { const r = (this.runRows || []).find(x => x.id === id); if (r) r.deleted_at = new Date().toISOString(); }
  async stamps() { this.stampRows = this.stampRows || []; return this.stampRows.filter(r => !r.deleted_at).map(clone); }
  async addStamp(f) {
    await this.stamps();
    if (this.stampRows.some(s => s.created_by === 'me' && s.season_key === f.season_key && s.stamp_key === f.stamp_key)) throw new Error('duplicate key value violates unique constraint "lift_stamps_once"');
    const s = { id: uid(), created_by: 'me', ...f }; this.stampRows.push(s); return clone(s);
  }
  async addGoal(f) { const g = { id: uid(), unit: null, exercise_id: null, template_id: null, created_by: 'me', ...f }; this.goalRows.push(g); return clone(g); }
  async addGoals(rows) { const out = []; for (const r of rows) out.push(await this.addGoal(r)); return out; }
  async deleteGoal(id) { const g = this.goalRows.find(x => x.id === id); if (g) g.deleted_at = new Date().toISOString(); }
}
const clone = o => ({ ...o });
const byNewest = (a, b) => (b.performed_on + b.logged_at).localeCompare(a.performed_on + a.logged_at);
