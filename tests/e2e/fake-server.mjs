// The signed-in app against a pretend Supabase: every request to the project's address is answered
// here, so nothing leaves the machine and no account is used. `hook` decides an answer first, to
// play a server in trouble; the rest behaves like the real one as far as sets are concerned. `tables`
// answers any other table or function by name, with rows as they are.
import { SUPABASE_URL } from '../../lift/config.js';

const REF = new URL(SUPABASE_URL).hostname.split('.')[0], TOKEN = 'sb-' + REF + '-auth-token';
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
export const ME = '00000000-0000-4000-8000-000000000001', FRIEND = '00000000-0000-4000-8000-000000000002';
export function signIn(id = ME, lasts = 3600) {
  const exp = Math.floor(Date.now() / 1000) + lasts;
  return { access_token: b64({ alg: 'HS256', typ: 'JWT' }) + '.' + b64({ sub: id, exp, aal: 'aal1', role: 'authenticated' }) + '.c2ln', token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'pretend',
    user: { id, email: 'pretend@example.com', aud: 'authenticated', user_metadata: {}, factors: [] } };
}
const lift = (id, name) => ({ id, name, supports_bodyweight: false, kind: 'strength', log_type: 'reps', muscles: ['chest'], muscles_also: [], equipment: ['barbell'], deleted_at: null });
const HEAD = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' };

export function fakeServer() {
  const db = { sets: [], hook: null, signInAs: ME, tables: {} };
  db.live = () => db.sets.filter(s => !s.deleted_at).map(s => Number(s.weight)).sort((a, b) => a - b);
  db.handle = async route => {
    const req = route.request(), url = new URL(req.url()), path = url.pathname, m = req.method();
    if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: HEAD });
    const json = (body, status = 200) => route.fulfill({ status, headers: { ...HEAD, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const token = (req.headers().authorization || '').slice(7), stranger = token.startsWith('sb_');
    const one = (req.headers().accept || '').includes('pgrst.object');
    if (db.hook && (await db.hook({ m, path, json, route }))) return;
    if (path.includes('/auth/v1/token')) return json(signIn(db.signInAs));
    if (path.includes('/auth/v1/user')) return json(signIn(db.signInAs).user);
    if (path.includes('/auth/v1/logout')) return route.fulfill({ status: 204, headers: HEAD });
    if (path.endsWith('/rpc/me')) return json([{ display_name: 'Pretend', is_admin: false, mfa_required: false, mfa_ok: true }]);
    if (path.endsWith('/lift_exercises') && !db.tables.lift_exercises) return json([lift('e1', 'Bench Press'), lift('e2', 'Barbell Squat')]);
    if (path.endsWith('/lift_sets')) {
      if (stranger) return json({ code: '42501', message: 'permission denied for table lift_sets' }, 401);
      const who = JSON.parse(Buffer.from(token.split('.')[1], 'base64url')).sub;
      if (m === 'POST') {
        const rows = [].concat(JSON.parse(req.postData()));
        if (rows.some(r => db.sets.some(s => s.id === r.id))) return json({ code: '23505', message: 'duplicate key value violates unique constraint "lift_sets_pkey"' }, 409);
        const saved = rows.map(r => ({ date_only: false, import_batch_id: null, deleted_at: null, ...r, who }));
        db.sets.push(...saved);
        if (db.loseAnswer) { db.loseAnswer = false; return route.abort('connectionreset'); }
        return json(saved, 201);
      }
      let rows = db.sets.filter(s => s.who === who);
      for (const [k, v] of url.searchParams) {
        if (v === 'is.null') rows = rows.filter(s => s[k] == null);
        else if (v.startsWith('eq.')) rows = rows.filter(s => String(s[k]) === v.slice(3));
        else if (v.startsWith('gte.')) rows = rows.filter(s => s[k] >= v.slice(4));
        else if (v.startsWith('in.')) rows = rows.filter(s => v.includes(s[k]));
      }
      if (m === 'PATCH') {
        for (const s of rows) Object.assign(s, JSON.parse(req.postData()));
        if (db.loseAnswer) { db.loseAnswer = false; return route.abort('connectionreset'); }
      }
      return json(one ? rows[0] : rows);
    }
    const rows = db.tables[path.split('/').pop()] || [];
    return json(one ? rows[0] || {} : rows);
  };
  return db;
}

// A browser of its own, signed in to the pretend server.
export async function openApp(browser, db, { session = signIn() } = {}) {
  const ctx = await browser.newContext({ serviceWorkers: 'block' });
  await ctx.route(SUPABASE_URL + '/**', db.handle);
  await ctx.addInitScript(([key, s]) => {
    if (localStorage.getItem('opened')) return;
    localStorage.setItem('opened', '1'); localStorage.setItem(key, JSON.stringify(s)); localStorage.setItem('lift.prefs', '{"themeHint":1}');
  }, [TOKEN, session]);
  const page = await ctx.newPage();
  await page.goto('/lift/');
  return { ctx, page, loseSignIn: () => page.evaluate(key => localStorage.removeItem(key), TOKEN), expireSignIn: () => page.evaluate(([key, s]) => localStorage.setItem(key, JSON.stringify(s)), [TOKEN, signIn(ME, -60)]) };
}
