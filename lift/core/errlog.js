// Problems on this phone. When something in the app breaks (a card that can't draw, an error nobody
// caught) it's noted here: the last 30, the same problem counted rather than repeated, kept on the
// phone. Each one is also sent to the database once (lift_client_errors), so the admin can see what
// broke without anyone having to describe it. Only what broke and where: never sets, names or notes.
export const KEY = 'lift.errors';
const MAX = 30;

const clip = (s, n) => String(s == null ? '' : s).slice(0, n);
// The stack's file names, without the site's address: enough to find the line.
const tidyStack = s => clip(String(s || '').replace(/https?:\/\/[^\s)]*?\/lift\//g, ''), 800);

export function read(storage) {
  try { const a = JSON.parse(storage.getItem(KEY) || '[]'); return Array.isArray(a) ? a.filter(x => x && typeof x === 'object' && x.msg) : []; }
  catch (e) { return []; }
}
function write(storage, list) { try { storage.setItem(KEY, JSON.stringify(list.slice(-MAX))); } catch (e) { /* storage full: drop it */ } }

// Note a problem. `where` names the part of the app ("Today: week card", "tab: progress", "uncaught").
export function record(storage, err, where, now = new Date().toISOString()) {
  const msg = clip((err && (err.message || err.reason)) || err || 'Unknown error', 300);
  const list = read(storage);
  const same = list.find(x => x.msg === msg && x.where === where);
  if (same) { same.count = (same.count || 1) + 1; same.last = now; same.sent = false; }
  else list.push({ at: now, last: now, where: clip(where, 80), msg, stack: tidyStack(err && err.stack), count: 1, sent: false });
  write(storage, list);
  return list;
}

export const unsent = storage => read(storage).filter(x => !x.sent);
export function markSent(storage, items) {
  const list = read(storage);
  for (const x of list) if (items.some(y => y.at === x.at && y.msg === x.msg && y.where === x.where)) x.sent = true;
  write(storage, list);
}
export function clear(storage) { try { storage.removeItem(KEY); } catch (e) {} }
