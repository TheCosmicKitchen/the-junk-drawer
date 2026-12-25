// A fetch that gives up. Without it, one request that never answers (a gym's Wi-Fi, a captive portal,
// a phone half-asleep) would hold everything behind it: the outbox sends one change at a time, so
// every set after it would sit as "waiting to save" until the app was closed. After `ms` the request
// is called off with a "timeout" error, which the outbox treats as no signal and tries again later.
// Trying again is safe: a new set's id is chosen on the phone, so one that did land isn't doubled.
export const TIMEOUT_MSG = 'Request timeout: the server took too long to answer.';

// No request goes out as someone else. Two tabs share one sign-in, so when someone else signs in on the
// other tab, this one would read and write as them. `as()` is whose data this page shows (null before
// that's known, when anything goes).
export function fetchAs(as, base) {
  return async (input, init = {}) => {
    const me = as();
    if (me && String((input && input.url) || input).includes('/rest/v1/')) {
      const sent = new Headers(init.headers || (input && input.headers)).get('authorization') || '';
      let who = null;
      try { who = JSON.parse(atob(sent.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub; } catch (e) { /* no sign-in on it */ }
      if (who !== me) throw new Error(who ? 'Not authenticated as you: someone else signed in on this phone.' : 'Your session expired. Sign in again.');
    }
    return base(input, init);
  };
}

export function fetchWithTimeout(ms, base = (...a) => fetch(...a)) {
  return (input, init = {}) => {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(new Error(TIMEOUT_MSG)), ms);
    // Keep any signal the caller passed: either one stops the request.
    const outer = init.signal;
    if (outer) { if (outer.aborted) ctl.abort(outer.reason); else outer.addEventListener('abort', () => ctl.abort(outer.reason), { once: true }); }
    return base(input, { ...init, signal: ctl.signal })
      .catch(e => { throw ctl.signal.aborted && ctl.signal.reason && ctl.signal.reason.message === TIMEOUT_MSG ? new Error(TIMEOUT_MSG) : e; })
      .finally(() => clearTimeout(timer));
  };
}
