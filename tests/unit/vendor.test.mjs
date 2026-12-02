// The vendored UI stack loads as plain ES modules from the repo (no network, no import map) and
// its pieces work together: htm builds Preact elements, signals feed computed values.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { html, h, signal, computed, effect, batch } from '../../lift/vendor/index.js';

const dir = new URL('../../lift/vendor/', import.meta.url);

test('every vendored file imports only its neighbours', () => {
  for (const f of readdirSync(dir).filter(f => f.endsWith('.js'))) {
    const src = readFileSync(new URL(f, dir), 'utf8').split('\n').filter(l => !l.trim().startsWith('//')).join('\n');
    for (const [, spec] of src.matchAll(/from\s*["']([^"']+)["']/g)) assert.match(spec, /^\.\//, `${f} imports ${spec}`);
    assert.doesNotMatch(src, /sourceMappingURL/, `${f} points at a source map`);
  }
});

test('htm makes Preact elements', () => {
  const v = html`<p class="x">${'hi'}</p>`;
  assert.equal(v.type, 'p');
  assert.equal(v.props.class, 'x');
  assert.equal(v.props.children, 'hi');
  assert.equal(h('b', null).type, 'b');
});

test('signals: computed follows, effect runs once per batch', () => {
  const a = signal(2), b = signal(3);
  const sum = computed(() => a.value + b.value);
  const seen = [];
  const stop = effect(() => seen.push(sum.value));
  batch(() => { a.value = 10; b.value = 20; });
  stop();
  assert.deepEqual(seen, [5, 30]);
});

test('the service worker caches every vendored file', () => {
  const sw = readFileSync(new URL('../../lift/sw.js', import.meta.url), 'utf8');
  for (const f of readdirSync(dir).filter(f => f.endsWith('.js'))) assert.ok(sw.includes(`'vendor/${f}'`), `sw.js is missing vendor/${f}`);
});
