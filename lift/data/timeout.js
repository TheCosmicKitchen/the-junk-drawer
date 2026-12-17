// A fetch that gives up. Without it, one request that never answers (a gym's Wi-Fi, a captive portal,
// a phone half-asleep) would hold everything behind it: the outbox sends one change at a time, so
// every set after it would sit as "waiting to save" until the app was closed. After `ms` the request
// is called off with a "timeout" error, which the outbox treats as no signal and tries again later.
// Trying again is safe: a new set's id is chosen on the phone, so one that did land isn't doubled.
export const TIMEOUT_MSG = 'Request timeout: the server took too long to answer.';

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
