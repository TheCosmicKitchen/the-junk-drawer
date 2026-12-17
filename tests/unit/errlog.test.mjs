// Problems on this phone (lift/core/errlog.js): noted, counted, capped, and sent once.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as ERR from '../../lift/core/errlog.js';

const mem = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };

test('the same problem in the same place is counted, not repeated', () => {
  const s = mem();
  ERR.record(s, new Error('x is undefined'), 'Today: week', '2026-12-17T10:00:00Z');
  ERR.record(s, new Error('x is undefined'), 'Today: week', '2026-12-17T10:05:00Z');
  ERR.record(s, new Error('x is undefined'), 'tab: progress');
  const list = ERR.read(s);
  assert.equal(list.length, 2);
  assert.equal(list[0].count, 2);
  assert.equal(list[0].last, '2026-12-17T10:05:00Z');
});
test('only the last 30 are kept, and long messages are cut short', () => {
  const s = mem();
  for (let i = 0; i < 40; i++) ERR.record(s, new Error('e' + i + 'y'.repeat(500)), 'here');
  const list = ERR.read(s);
  assert.equal(list.length, 30);
  assert.ok(list[0].msg.startsWith('e10'));
  assert.ok(list.every(x => x.msg.length <= 300));
});
test('the stack keeps file names and lines, not the site address', () => {
  const s = mem();
  const e = new Error('boom'); e.stack = 'Error: boom\n    at weeklyCard (https://example.github.io/repo/lift/app.js:3401:9)';
  ERR.record(s, e, 'Today: week');
  assert.match(ERR.read(s)[0].stack, /at weeklyCard \(app\.js:3401:9\)/);
});
test('sent problems are marked; one that happens again goes out again', () => {
  const s = mem();
  ERR.record(s, new Error('a'), 'p');
  ERR.record(s, new Error('b'), 'p');
  ERR.markSent(s, ERR.unsent(s));
  assert.equal(ERR.unsent(s).length, 0);
  ERR.record(s, new Error('a'), 'p');
  assert.deepEqual(ERR.unsent(s).map(x => [x.msg, x.count]), [['a', 2]]);
});
test('a broken or missing list reads as empty, and clearing works', () => {
  const s = mem();
  s.setItem(ERR.KEY, '{oops');
  assert.deepEqual(ERR.read(s), []);
  s.setItem(ERR.KEY, '[1, null, {"msg":"ok","where":"p"}]');
  assert.equal(ERR.read(s).length, 1);
  ERR.clear(s);
  assert.deepEqual(ERR.read(s), []);
  ERR.record(s, 'plain text', 'p');
  assert.equal(ERR.read(s)[0].msg, 'plain text');
});
