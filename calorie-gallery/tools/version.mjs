// The app's version is a fingerprint of every file the service worker keeps for offline use (and of sw.js
// itself). Phones only fetch an update when sw.js changes, so the fingerprint lives in sw.js: change any
// app file and the version changes with it. A unit test fails if it is out of date.
//   node calorie-gallery/tools/version.mjs          stamp sw.js with the current version
//   node calorie-gallery/tools/version.mjs --check  exit 1 if sw.js is out of date
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

export const APP_DIR = join(dirname(fileURLToPath(import.meta.url)), '..');
const VERSION_LINE = /const VERSION = '([^']*)';/;
const TEXT = /\.(html|js|mjs|json|svg|webmanifest|css)$/;

// Line endings don't count, so Windows and Linux checkouts give the same version.
const read = (dir, file) => {
  const b = readFileSync(join(dir, file));
  return TEXT.test(file) ? Buffer.from(b.toString('utf8').replace(/\r\n/g, '\n')) : b;
};

export function shellFiles(sw) {
  const list = sw.match(/const SHELL = \[([^\]]*)\]/);
  if (!list) throw new Error('sw.js has no SHELL list');
  return [...list[1].matchAll(/'([^']+)'/g)].map(m => m[1]).filter(p => p !== './').map(p => p.replace(/^\.\//, ''));
}

export function computeVersion(dir = APP_DIR) {
  const sw = read(dir, 'sw.js').toString('utf8');
  if (!VERSION_LINE.test(sw)) throw new Error("sw.js has no `const VERSION = '…';` line");
  const h = createHash('sha256').update(sw.replace(VERSION_LINE, ''));
  for (const f of shellFiles(sw)) h.update('\0' + f + '\0').update(read(dir, f));
  return h.digest('hex').slice(0, 10);
}

export const stampedVersion = (dir = APP_DIR) => readFileSync(join(dir, 'sw.js'), 'utf8').match(VERSION_LINE)?.[1];

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const want = computeVersion(), have = stampedVersion();
  if (process.argv.includes('--check')) {
    console.log(want === have ? `sw.js is up to date (${have})` : `sw.js says ${have}, files say ${want}: run node calorie-gallery/tools/version.mjs`);
    process.exit(want === have ? 0 : 1);
  }
  const file = join(APP_DIR, 'sw.js');
  writeFileSync(file, readFileSync(file, 'utf8').replace(VERSION_LINE, `const VERSION = '${want}';`));
  console.log(want === have ? `Already ${want}` : `Version ${have} → ${want}`);
}
