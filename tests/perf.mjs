// Performance baseline of the lift demo on three years of history (?demo&big=3, ~250 lifts): the
// numbers the rebuild has to beat (issue #55). `npm run perf` prints a table of medians. Options:
//   npm run perf -- --runs=7          more runs per number (default 5)
//   npm run perf -- --json=out.json   also write the numbers as JSON
//   PORT=8830 npm run perf            its own server port (it starts tests/serve.mjs unless one answers)
// Two setups: a desktop at full speed, and a "phone" (375 px, touch, CPU slowed 4× through DevTools).
// Each number is time to the next frame after the action (the handler, then style, layout and paint
// get a chance), measured in the page with performance.now(), so the network and Playwright's own
// round trips aren't in it. JS shipped: our own scripts the page loads, gzipped (the database client
// from the CDN isn't loaded in the demo and isn't counted).
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { resolve, join } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const PORT = Number(process.env.PORT || 8799);
const BASE = 'http://127.0.0.1:' + PORT;
const arg = k => (process.argv.find(a => a.startsWith('--' + k + '=')) || '').split('=')[1];
const RUNS = Number(arg('runs') || 5);
const SETUPS = [
  { name: 'desktop', ctx: { viewport: { width: 1440, height: 900 } }, throttle: 1 },
  { name: 'phone (4× slower CPU)', ctx: { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, throttle: 4 },
];
const TABS = ['routines', 'library', 'history', 'seasons', 'progress', 'log'];

async function serverUp() { try { return (await fetch(BASE + '/lift/')).ok; } catch { return false; } }
async function startServer() {
  if (await serverUp()) return null;
  const child = spawn(process.execPath, [join(ROOT, 'tests', 'serve.mjs')], { stdio: 'ignore', env: { ...process.env, PORT: String(PORT) } });
  for (let i = 0; i < 50 && !(await serverUp()); i++) await new Promise(r => setTimeout(r, 100));
  return child;
}

// In the page: when the Log tab's hero first appears, and a helper that times an action to the frame after it.
const PROBE = () => {
  window.__heroAt = null;
  new MutationObserver((_, o) => { if (!window.__heroAt && document.querySelector('#view .hero')) { window.__heroAt = performance.now(); o.disconnect(); } })
    .observe(document, { childList: true, subtree: true });
  window.__frame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
  // act() runs, then wait until done() is true (checked on every DOM change), then the next frame.
  window.__time = async (act, done) => {
    const t0 = performance.now();
    await new Promise(res => {
      const check = () => { if (done()) { o.disconnect(); res(); return true; } };
      const o = new MutationObserver(check);
      o.observe(document.body, { childList: true, subtree: true, attributes: true, characterData: true });
      act();
      check();
    });
    await window.__frame();
    return performance.now() - t0;
  };
};

async function oneRun(browser, setup) {
  const ctx = await browser.newContext({ ...setup.ctx, serviceWorkers: 'block', timezoneId: 'America/Los_Angeles', reducedMotion: 'reduce' });
  await ctx.addInitScript(() => { try { if (!sessionStorage.getItem('seeded')) { localStorage.clear(); localStorage.setItem('lift.prefs', '{"themeHint":1}'); sessionStorage.setItem('seeded', '1'); } } catch (e) {} });
  await ctx.addInitScript(PROBE);
  const page = await ctx.newPage();
  if (setup.throttle > 1) { const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: setup.throttle }); }
  const out = {};
  const url = BASE + '/lift/?demo&big=3&snap';

  // Opening cold (no snapshot yet): navigation start to the Log tab on screen.
  await page.goto(url);
  await page.waitForFunction(() => window.__heroAt);
  out['open, first time (no snapshot)'] = await page.evaluate(() => window.__heroAt);
  // Opening again: drawn from the snapshot the first visit left.
  await page.waitForFunction(() => !!localStorage.getItem('lift.snap'), null, { timeout: 15000 });
  await page.reload();
  await page.waitForFunction(() => window.__heroAt);
  out['open again (from the snapshot)'] = await page.evaluate(() => window.__heroAt);
  await page.waitForTimeout(500);   // let the background refresh land

  const logBtn = (await page.locator('#fab').isVisible()) ? '#fab' : '#navLog';
  out['picker opens'] = await page.evaluate(sel => window.__time(() => document.querySelector(sel).click(), () => document.querySelector('#exResults [data-pick]')), logBtn);
  await page.locator('#exSearch').fill('bench press');
  await page.waitForTimeout(300);
  out['a lift opens'] = await page.evaluate(() => window.__time(() => document.querySelector('#exResults [data-pick]').click(), () => document.querySelector('#lastLine')));
  await page.locator('#wIn').fill('201');
  await page.locator('#aIn').fill('3');
  out['log a set → its card shows it'] = await page.evaluate(() => {
    const before = document.querySelectorAll('#view .ex-card [data-edit]').length;
    return window.__time(() => document.querySelector('#saveBtn').click(), () => !document.querySelector('#sheet[open]') && document.querySelectorAll('#view .ex-card [data-edit]').length > before);
  });
  for (const t of TABS) {
    out['tab: ' + t] = await page.evaluate(n => window.__time(() => { location.hash = '#' + n; }, () => document.querySelector('.tabs a[href="#' + n + '"][aria-current="page"]') && document.querySelector('#view').children.length), t);
  }
  // Our own JS that loaded.
  const files = await page.evaluate(() => performance.getEntriesByType('resource').map(e => e.name).filter(n => n.startsWith(location.origin) && /\.m?js(\?|$)/.test(n)).map(n => new URL(n).pathname));
  await ctx.close();
  return { out, files: [...new Set(files)] };
}

const median = xs => { const s = [...xs].sort((a, b) => a - b); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
const server = await startServer();
const channel = process.env.PW_CHANNEL === 'chromium' ? undefined : process.env.PW_CHANNEL || (process.env.CI ? undefined : 'msedge');
const browser = await chromium.launch({ channel });
const result = { date: new Date().toISOString().slice(0, 10), runs: RUNS, setups: {} };
let files = [];
try {
  for (const setup of SETUPS) {
    const all = [];
    for (let i = 0; i < RUNS; i++) { const r = await oneRun(browser, setup); all.push(r.out); files = r.files; }
    result.setups[setup.name] = Object.fromEntries(Object.keys(all[0]).map(k => [k, Math.round(median(all.map(o => o[k])))]));
  }
} finally { await browser.close(); if (server) server.kill(); }

let raw = 0, gz = 0;
for (const f of files) { const b = readFileSync(join(ROOT, decodeURIComponent(f))); raw += b.length; gz += gzipSync(b, { level: 9 }).length; }
result.js = { files: files.length, kb: Math.round(raw / 1024), gzipKb: Math.round(gz / 1024) };

const names = Object.keys(result.setups);
const keys = Object.keys(result.setups[names[0]]);
console.log('\n| ms (median of ' + RUNS + ') | ' + names.join(' | ') + ' |\n|---|' + names.map(() => '---:').join('|') + '|');
for (const k of keys) console.log('| ' + k + ' | ' + names.map(n => result.setups[n][k]).join(' | ') + ' |');
console.log('\nOur JS loaded: ' + result.js.files + ' files, ' + result.js.kb + ' KB, ' + result.js.gzipKb + ' KB gzipped.');
if (arg('json')) writeFileSync(arg('json'), JSON.stringify(result, null, 2));
