// lift/core/ holds the pure logic. The old paths only forward to it (for anything not moved yet),
// and the service worker caches both, so the app still opens offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const lift = new URL('../../lift/', import.meta.url);
const core = readdirSync(new URL('core/', lift)).filter(f => f.endsWith('.js'));

test('core modules import nothing outside core/', () => {
  for (const f of core) {
    const src = readFileSync(new URL('core/' + f, lift), 'utf8');
    for (const [, spec] of src.matchAll(/^import[^'"]*['"]([^'"]+)['"]/gm)) assert.match(spec, /^\.\/[\w-]+\.js$/, `core/${f} imports ${spec}`);
    assert.doesNotMatch(src.replace(/\/\/.*$/gm, ''), /\bdocument\.|\bwindow\.|localStorage/, `core/${f} touches the page`);
  }
});

// Files that started in core/ (like year.js) have no old path to keep.
test('each old path is only a forward to core/, with the same exports', async () => {
  for (const f of core.filter(f => existsSync(new URL(f, lift)))) {
    const shim = readFileSync(new URL(f, lift), 'utf8').split(/\r?\n/).filter(l => l.trim() && !l.startsWith('//'));
    assert.deepEqual(shim, [`export * from './core/${f}';`], `lift/${f} should only forward`);
    const [a, b] = await Promise.all([import(new URL(f, lift)), import(new URL('core/' + f, lift))]);
    assert.deepEqual(Object.keys(a).sort(), Object.keys(b).sort(), `lift/${f} exports differ`);
  }
});

test('the service worker caches every core module', () => {
  const sw = readFileSync(new URL('sw.js', lift), 'utf8');
  for (const f of core) assert.ok(sw.includes(`'core/${f}'`), `sw.js is missing core/${f}`);
});
