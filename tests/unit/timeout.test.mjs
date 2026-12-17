// A request that never answers is called off as a timeout, which the outbox treats as no signal.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fetchWithTimeout, TIMEOUT_MSG } from '../../lift/data/timeout.js';
import { retryable } from '../../lift/data/outbox.js';

// A fake network: answers after `ms`, or never; honours the abort signal like fetch does.
const net = ms => (url, { signal } = {}) => new Promise((ok, no) => {
  const t = ms == null ? null : setTimeout(() => ok({ ok: true, url }), ms);
  signal && signal.addEventListener('abort', () => { clearTimeout(t); no(signal.reason || new Error('aborted')); });
});

test('a request that never answers fails as a timeout, and the outbox will try it again', async () => {
  const f = fetchWithTimeout(30, net(null));
  await assert.rejects(f('/x'), e => e.message === TIMEOUT_MSG && retryable(e));
});
test('a request that answers in time comes back as usual', async () => {
  const res = await fetchWithTimeout(200, net(5))('/y');
  assert.equal(res.url, '/y');
});
test('the caller can still call a request off itself', async () => {
  const ctl = new AbortController();
  const p = fetchWithTimeout(1000, net(null))('/z', { signal: ctl.signal });
  ctl.abort(new Error('mine'));
  await assert.rejects(p, e => e.message === 'mine');
});
test('a network error passes through unchanged', async () => {
  const f = fetchWithTimeout(1000, () => Promise.reject(new TypeError('Failed to fetch')));
  await assert.rejects(f('/w'), e => e instanceof TypeError && e.message === 'Failed to fetch');
});
