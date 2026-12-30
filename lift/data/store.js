// The real store: Supabase, with row level security doing the guarding. Same methods as DemoStore
// (demo.js). Errors come back as messages a person can act on.
import { localDate, addDays } from '../core/logic.js';
import { SUPABASE_URL } from '../config.js';

const SET_COLS = 'id,exercise_id,performed_on,logged_at,date_only,weight,reps,duration_s,distance_m,rpe,unit,count_bodyweight,bodyweight,is_warmup,notes,import_batch_id,deleted_at';
const EX_COLS = 'id,name,supports_bodyweight,kind,log_type,muscles,muscles_also,equipment,deleted_at';
const CARDIO = 'id,exercise_id,performed_on,minutes,distance,distance_unit,created_at';

// Turn Supabase/Postgres errors into something a person can act on. The database's code and the
// answer's status stay on it: the outbox decides by them whether to try again.
const friendly = (error, status) => Object.assign(worded(error), { code: error && error.code, status: status || (error && error.status) || 0 });
function worded(error) {
  const msg = (error && (error.message || error.error_description)) || String(error);
  if (/row-level security|permission denied/i.test(msg)) return new Error('That isn’t allowed for your account.');
  if (/Invalid login credentials/i.test(msg)) return new Error('That email and password don’t match.');
  if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) return new Error('Can’t reach the server. Check your connection.');
  if (/JWT expired/i.test(msg)) return new Error('Your session expired. Sign in again.');
  return new Error(msg);
}
function must({ data, error, status }) { if (error) throw friendly(error, status); return data; }

export class SupaStore {
  constructor(sb) { this.sb = sb; this.demo = false; }

  // ----- auth -----
  async session() { return must(await this.sb.auth.getSession()).session; }
  // Who is signed in on this phone, without asking the server (an old sign-in can't be renewed with no signal).
  knownUser() {
    try { return JSON.parse(localStorage.getItem('sb-' + new URL(SUPABASE_URL).hostname.split('.')[0] + '-auth-token')).user.id || null; } catch (e) { return null; }
  }
  // When the sign-in is renewed. (Later, because supabase-js waits for whatever runs in its callback.)
  onRenewed(f) { this.sb.auth.onAuthStateChange(what => { if (what === 'TOKEN_REFRESHED') setTimeout(f); }); }
  // Problems noted on this phone (core/errlog.js): what broke and where, never your data.
  async reportErrors(items) {
    must(await this.sb.from('lift_client_errors').insert(items.slice(0, 20).map(x => ({
      happened_at: x.last || x.at, place: x.where, message: x.msg, stack: x.stack || null, times: x.count || 1,
      agent: String(navigator.userAgent || '').slice(0, 200) }))));
  }
  async signIn(email, password) { must(await this.sb.auth.signInWithPassword({ email, password })); }
  async signOut() { await this.sb.auth.signOut(); }
  async aal() { return must(await this.sb.auth.mfa.getAuthenticatorAssuranceLevel()); }
  async totpFactors() { return must(await this.sb.auth.mfa.listFactors()).totp || []; }
  async enrollTotp() {
    // Clear out any half-finished setup first, so a reload doesn't pile them up.
    const all = must(await this.sb.auth.mfa.listFactors()).all || [];
    for (const f of all) if (f.factor_type === 'totp' && f.status !== 'verified') await this.sb.auth.mfa.unenroll({ factorId: f.id });
    return must(await this.sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Lift log' }));
  }
  async verifyTotp(factorId, code) { must(await this.sb.auth.mfa.challengeAndVerify({ factorId, code })); }
  async me() { return must(await this.sb.rpc('me'))[0] || null; }
  async updatePassword(password) { must(await this.sb.auth.updateUser({ password })); }
  // Which extras are switched off (core/features.js), kept on the account itself: null when never set.
  async features() { const u = must(await this.sb.auth.getUser()).user; return (u && u.user_metadata && u.user_metadata.lift_features) || null; }
  async saveFeatures(f) { must(await this.sb.auth.updateUser({ data: { lift_features: f } })); }

  // ----- reads -----
  async all(build) {   // PostgREST returns at most 1000 rows per request
    const out = [];
    for (let from = 0; ; from += 1000) {
      const rows = must(await build().range(from, from + 999));
      out.push(...rows);
      if (rows.length < 1000) return out;
    }
  }
  async catalog() {
    // Muscles and equipment arrived with migration 38; until it's applied, the older columns.
    const exs = cols => this.all(() => this.sb.from('lift_exercises').select(cols).order('name'));
    const [exercises, aliases] = await Promise.all([
      exs(EX_COLS).catch(() => exs(EX_COLS.replace(',muscles,muscles_also,equipment', ''))),
      this.all(() => this.sb.from('lift_exercise_aliases').select('exercise_id,alias')),
    ]);
    return { exercises, aliases };
  }
  setsSince(date) {
    return this.all(() => this.sb.from('lift_sets').select(SET_COLS).is('deleted_at', null)
      .gte('performed_on', date).order('performed_on', { ascending: false }).order('logged_at', { ascending: false }));
  }
  // Sets of the 400 (core/fourhundred.js) from before the days the app already holds.
  fourBefore(date) {
    return this.all(() => this.sb.from('lift_sets').select(SET_COLS).is('deleted_at', null).like('notes', '400 · %')
      .lt('performed_on', date).order('performed_on', { ascending: false }).order('logged_at', { ascending: false }));
  }
  async daySets(date) {
    return must(await this.sb.from('lift_sets').select(SET_COLS).is('deleted_at', null)
      .eq('performed_on', date).order('logged_at'));
  }
  async lastFor(exerciseId, beforeDate) {   // every set from the most recent day before `beforeDate`
    let q = this.sb.from('lift_sets').select(SET_COLS).is('deleted_at', null).eq('exercise_id', exerciseId);
    if (beforeDate) q = q.lt('performed_on', beforeDate);
    const rows = must(await q.order('performed_on', { ascending: false }).order('logged_at').limit(40));
    const day = rows[0] && rows[0].performed_on;
    return rows.filter(r => r.performed_on === day);
  }
  // Each lift's most recent day before `date` (the phone's 120 days start there), in one request.
  async lastDaysBefore(date) { return must(await this.sb.rpc('last_days_before', { p_before: date }).select(SET_COLS)); }
  days() { return this.all(() => this.sb.from('lift_days').select('*').order('performed_on', { ascending: false })); }
  bests() { return this.all(() => this.sb.from('lift_bests').select('*')); }
  feats() { return this.all(() => this.sb.from('lift_feats').select('*')); }   // bests of holds and carries

  // ----- writes -----
  async addSet(row) { return must(await this.sb.from('lift_sets').insert(row).select(SET_COLS).single()); }
  async setsByIds(ids) { const out = must(await this.sb.from('lift_sets').select(SET_COLS).in('id', ids)); return ids.map(id => out.find(o => o.id === id)).filter(Boolean); }
  async addSets(rows) {   // several sets in one request, returned in the same order
    const out = must(await this.sb.from('lift_sets').insert(rows).select(SET_COLS));
    const t = x => new Date(x).getTime();
    return rows.map((r, i) => out.find(o => t(o.logged_at) === t(r.logged_at) && o.exercise_id === r.exercise_id) || out[i]);
  }
  async updateSet(id, patch) { return must(await this.sb.from('lift_sets').update(patch).eq('id', id).select(SET_COLS).single()); }
  // Merge a duplicate: every one of your sets on one exercise moves to another (deleted ones too, so
  // an undo brings them back in the right place). The bests trigger works each moved best out again.
  async moveSets(fromId, toId) {
    const me = await this.userId();
    return must(await this.sb.from('lift_sets').update({ exercise_id: toId }).eq('created_by', me).eq('exercise_id', fromId).select('id')).length;
  }
  deleteSet(id) { return this.updateSet(id, { deleted_at: new Date().toISOString() }); }
  restoreSet(id) { return this.updateSet(id, { deleted_at: null }); }
  async addExercise(name, fields) {
    return must(await this.sb.from('lift_exercises').insert({ name, ...fields }).select(EX_COLS).single());
  }
  async updateExercise(id, patch) {   // admins only (the database says so)
    return must(await this.sb.from('lift_exercises').update(patch).eq('id', id).select(EX_COLS).single());
  }

  // ----- people -----
  async userId() { const s = await this.session(); return s && s.user.id; }
  async memberNames() { return must(await this.sb.rpc('member_names')); }
  async setAvatar(key) { must(await this.sb.rpc('set_avatar', { key: key || '' })); }   // one of core/avatars.js, or none

  // ----- routines (lift_templates) -----
  // Returns your own routines plus everything the other person shares (the rules decide),
  // their exercises, and which shared ones you've subscribed to.
  async routines() {
    const [templates, subs] = await Promise.all([
      this.all(() => this.sb.from('lift_templates').select(TPL).is('deleted_at', null).order('name')),
      this.all(() => this.sb.from('lift_routine_subscriptions').select('id,template_id').is('deleted_at', null)),
    ]);
    const ids = templates.map(t => t.id);
    const items = ids.length ? await this.all(() => this.sb.from('lift_template_items')
      .select(ITEM_COLS).is('deleted_at', null)
      .in('template_id', ids).order('position')) : [];
    return { templates, items, subs };
  }
  async addRoutine(fields) { return must(await this.sb.from('lift_templates').insert(fields).select(TPL).single()); }
  async updateRoutine(id, patch) { return must(await this.sb.from('lift_templates').update(patch).eq('id', id).select(TPL).single()); }
  deleteRoutine(id) { return this.updateRoutine(id, { deleted_at: new Date().toISOString() }); }
  async addItem(fields) { return must(await this.sb.from('lift_template_items').insert(fields).select(ITEM_COLS).single()); }
  async updateItem(id, patch) { return must(await this.sb.from('lift_template_items').update(patch).eq('id', id).select(ITEM_COLS).single()); }
  removeItem(id) { return this.updateItem(id, { deleted_at: new Date().toISOString() }); }
  // Several steps in one request (a whole workout at once), returned in position order.
  async addItems(rows) { if (!rows.length) return []; return must(await this.sb.from('lift_template_items').insert(rows).select(ITEM_COLS)).sort((a, b) => a.template_id.localeCompare(b.template_id) || a.position - b.position); }
  async removeItems(ids) { if (ids.length) must(await this.sb.from('lift_template_items').update({ deleted_at: new Date().toISOString() }).in('id', ids)); }
  async subscribe(templateId) { return must(await this.sb.from('lift_routine_subscriptions').insert({ template_id: templateId }).select('id,template_id').single()); }
  async unsubscribe(subId) { must(await this.sb.from('lift_routine_subscriptions').update({ deleted_at: new Date().toISOString() }).eq('id', subId)); }

  // ----- seasons -----
  async seasons() {
    const [seasons, goals, subs, plan] = await Promise.all([
      this.all(() => this.sb.from('lift_seasons').select(SEASON).is('deleted_at', null).order('starts_on', { ascending: false })),
      this.all(() => this.sb.from('lift_season_goals').select('id,season_id,name,metric,target,unit,exercise_id,template_id,created_by').is('deleted_at', null)),
      this.all(() => this.sb.from('lift_season_subscriptions').select('id,season_id,program_id').is('deleted_at', null)),
      this.all(() => this.sb.from('lift_season_plan').select(PLAN).is('deleted_at', null)),
    ]);
    return { seasons, goals, subs, plan };
  }
  async addSeason(f) { return must(await this.sb.from('lift_seasons').insert(f).select(SEASON).single()); }
  async updateSeason(id, patch) { return must(await this.sb.from('lift_seasons').update(patch).eq('id', id).select(SEASON).single()); }
  deleteSeason(id) { return this.updateSeason(id, { deleted_at: new Date().toISOString() }); }
  async addPlan(f) { return must(await this.sb.from('lift_season_plan').insert(f).select(PLAN).single()); }
  async updatePlan(id, patch) { return must(await this.sb.from('lift_season_plan').update(patch).eq('id', id).select(PLAN).single()); }
  removePlan(id) { return this.updatePlan(id, { deleted_at: new Date().toISOString() }); }
  async addPlans(rows) { if (!rows.length) return []; return must(await this.sb.from('lift_season_plan').insert(rows).select(PLAN)).sort((a, b) => a.position - b.position); }
  async joinSeason(seasonId, programId) { return must(await this.sb.from('lift_season_subscriptions').insert({ season_id: seasonId, program_id: programId || null }).select('id,season_id,program_id').single()); }
  async setSeasonProgram(subId, programId) { return must(await this.sb.from('lift_season_subscriptions').update({ program_id: programId || null }).eq('id', subId).select('id,season_id,program_id').single()); }
  // Who's on which program in a season (someone's private program shows as "their own program").
  async seasonPrograms(seasonId) { return must(await this.sb.rpc('season_programs', { p_season: seasonId })); }
  async leaveSeason(subId) { must(await this.sb.from('lift_season_subscriptions').update({ deleted_at: new Date().toISOString() }).eq('id', subId)); }
  // Everyone in a shared season, totals only (the database never hands over the other person's sets).
  async standings(seasonId) { return must(await this.sb.rpc('season_standings', { p_season: seasonId })); }
  async seasonWorkouts(seasonId) { return must(await this.sb.rpc('season_workouts', { p_season: seasonId })); }
  async seasonBests(seasonId) { return must(await this.sb.rpc('season_bests', { p_season: seasonId })); }
  async seasonPrs(seasonId) { return must(await this.sb.rpc('season_prs', { p_season: seasonId })); }
  async crewRecords() { return must(await this.sb.rpc('crew_records')); }
  async seasonDaily(seasonId) { return must(await this.sb.rpc('season_daily', { p_season: seasonId })); }

  // ----- the stream of wins: PRs, clubs, goals, finished sessions (no reactions, no comments) -----
  async wins() {
    return must(await this.sb.from('lift_posts').select(POST).is('deleted_at', null)
      .gte('performed_on', addDays(localDate(), -21)).order('created_at', { ascending: false }).limit(60));
  }
  // A season's feed: every win posted between its dates (the caller keeps the season's people).
  async seasonWins(sn) {
    return must(await this.sb.from('lift_posts').select(POST).is('deleted_at', null)
      .gte('performed_on', sn.starts_on).lte('performed_on', sn.ends_on).order('created_at', { ascending: false }).limit(300));
  }
  // One line per person, kind, day and title: a second PR on the same lift today updates its line.
  async postWin(f) {
    const me = await this.userId();
    const have = must(await this.sb.from('lift_posts').select('id').eq('created_by', me).eq('kind', f.kind).eq('performed_on', f.performed_on).eq('title', f.title).is('deleted_at', null).limit(1));
    if (have.length) return must(await this.sb.from('lift_posts').update({ summary: f.summary }).eq('id', have[0].id).select(POST).single());
    return must(await this.sb.from('lift_posts').insert(f).select(POST).single());
  }
  async updateWin(id, patch) { return must(await this.sb.from('lift_posts').update(patch).eq('id', id).select(POST).single()); }
  // Your session cards on one day (the calendar shows them; older than the feed's three weeks too).
  async dayCards(day) {
    const me = await this.userId();
    return must(await this.sb.from('lift_posts').select(POST).eq('created_by', me).eq('kind', 'session').eq('performed_on', day).is('deleted_at', null).order('created_at'));
  }
  async removeWin(id) { must(await this.sb.from('lift_posts').update({ deleted_at: new Date().toISOString() }).eq('id', id)); }
  // Every working set you've logged for one exercise, oldest first (for its trend chart).
  async exerciseHistory(exerciseId) {
    return this.all(() => this.sb.from('lift_sets').select('performed_on,weight,reps,duration_s,distance_m,count_bodyweight,unit,is_warmup').is('deleted_at', null)
      .eq('exercise_id', exerciseId).order('performed_on'));
  }

  // ----- workout days: a workout put on a date -----
  async workoutDays(fromDate) {
    return this.all(() => this.sb.from('lift_workout_days').select('id,template_id,on_date').is('deleted_at', null).gte('on_date', fromDate).order('on_date'));
  }
  async addWorkoutDay(f) { return must(await this.sb.from('lift_workout_days').insert(f).select('id,template_id,on_date').single()); }
  async removeWorkoutDay(id) { must(await this.sb.from('lift_workout_days').update({ deleted_at: new Date().toISOString() }).eq('id', id)); }

  // ----- bodyweight -----
  async bodyweights() {
    return must(await this.sb.from('lift_bodyweight').select('id,measured_on,weight,unit,created_at').is('deleted_at', null)
      .order('measured_on', { ascending: false }).order('created_at', { ascending: false }).limit(400));
  }
  async addBodyweight(f) { return must(await this.sb.from('lift_bodyweight').insert(f).select('id,measured_on,weight,unit,created_at').single()); }
  async removeBodyweight(id) { must(await this.sb.from('lift_bodyweight').update({ deleted_at: new Date().toISOString() }).eq('id', id)); }

  // ----- programs people design: one document each; yours, plus the crew's shared ones -----
  // ----- cardio: one row per session (activity, day, minutes, optional distance); your own only -----
  async cardio() {
    return this.all(() => this.sb.from('lift_cardio').select(CARDIO).is('deleted_at', null)
      .gte('performed_on', addDays(localDate(), -120)).order('performed_on', { ascending: false }).order('created_at', { ascending: false }));
  }
  async addCardio(f) { return must(await this.sb.from('lift_cardio').insert(f).select(CARDIO).single()); }
  async updateCardio(id, patch) { return must(await this.sb.from('lift_cardio').update(patch).eq('id', id).select(CARDIO).single()); }
  async programs() { return must(await this.sb.from('lift_programs').select('id,name,doc,is_shared,created_by,updated_at').is('deleted_at', null).order('updated_at', { ascending: false })); }
  async addProgram(f) { return must(await this.sb.from('lift_programs').insert(f).select('id,name,doc,is_shared,created_by,updated_at').single()); }
  async updateProgram(id, patch) { return must(await this.sb.from('lift_programs').update(patch).eq('id', id).select('id,name,doc,is_shared,created_by,updated_at').single()); }
  async removeProgram(id) { must(await this.sb.from('lift_programs').update({ deleted_at: new Date().toISOString() }).eq('id', id)); }
  // Following a plan: which plan, since when. One live run at a time (the database says so).
  async planRuns() { return must(await this.sb.from('lift_plan_runs').select(RUN_COLS).is('deleted_at', null).order('starts_on', { ascending: false }).limit(20)); }
  async startPlan(programId, startsOn) { return must(await this.sb.from('lift_plan_runs').insert({ program_id: programId, starts_on: startsOn }).select(RUN_COLS).single()); }
  async updatePlanRun(id, patch) { return must(await this.sb.from('lift_plan_runs').update(patch).eq('id', id).select(RUN_COLS).single()); }

  // ----- season packs: who joined which pack (a run), and the stamps earned (everyone's, for the crew) -----
  async seasonRuns() { return must(await this.sb.from('lift_season_runs').select('id,season_key,starts_on,created_by').is('deleted_at', null).order('starts_on')); }
  async addRun(f) { return must(await this.sb.from('lift_season_runs').insert(f).select('id,season_key,starts_on,created_by').single()); }
  async endRun(id) { must(await this.sb.from('lift_season_runs').update({ deleted_at: new Date().toISOString() }).eq('id', id)); }
  async stamps() { return must(await this.sb.from('lift_stamps').select('id,season_key,stamp_key,earned_on,created_by').is('deleted_at', null).order('earned_on')); }
  async addStamp(f) { return must(await this.sb.from('lift_stamps').insert(f).select('id,season_key,stamp_key,earned_on,created_by').single()); }
  async addGoal(f) { return must(await this.sb.from('lift_season_goals').insert(f).select('id,season_id,name,metric,target,unit,exercise_id,template_id,created_by').single()); }
  async addGoals(rows) { if (!rows.length) return []; return must(await this.sb.from('lift_season_goals').insert(rows).select('id,season_id,name,metric,target,unit,exercise_id,template_id,created_by')); }
  async deleteGoal(id) { must(await this.sb.from('lift_season_goals').update({ deleted_at: new Date().toISOString() }).eq('id', id)); }
}

const SEASON = 'id,name,starts_on,ends_on,is_shared,created_by,points';
const TPL = 'id,name,notes,is_shared,kind,created_by,updated_at';
const RUN_COLS = 'id,program_id,starts_on,ended_on';
const ITEM_COLS = 'id,template_id,exercise_id,block_id,position,sets,reps,duration_s,distance_m,load_mode,load_value,unit,rest_s,note,with_next';
const PLAN = 'id,season_id,template_id,position,weekdays';
const POST = 'id,kind,performed_on,title,summary,created_by,created_at';
