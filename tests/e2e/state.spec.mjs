// The signals in lift/state/ follow the old app: filled when the demo loads, and updated when you
// log a set. New Preact screens will read these, so they must never lag behind what's on screen.
import { test, expect } from '@playwright/test';
import { openDemo, openPicker } from './helpers.mjs';

// Every signal, as plain numbers and names the test can compare.
const read = page => page.evaluate(async () => {
  const ST = await import('./state/index.js');
  await new Promise(r => setTimeout(r, 0));   // the app shares once per tick
  const bench = ST.catalogue.value.exercises.find(e => e.name === 'Bench Press');
  return {
    exercises: ST.catalogue.value.exercises.length, byId: ST.catalogue.value.byId.size,
    sets: ST.sets.value.length, days: ST.days.value.length,
    bests: ST.bests.value.rows.length, bestsMap: ST.bestsMap.value.size, feats: ST.feats.value instanceof Map,
    templates: ST.routines.value.templates.length, seasons: Array.isArray(ST.seasons.value.seasons),
    plans: Array.isArray(ST.plans.value.programs), myId: ST.people.value.myId, names: ST.people.value.names.size,
    unit: ST.prefs.value.unit, tab: ST.ui.value.tab, today: ST.today.value,
    todaySets: ST.todaySets.value.length,
    benchToday: ST.todaySets.value.filter(x => bench && x.exercise_id === bench.id).map(x => x.weight + 'x' + x.reps),
    benchRecent: bench ? (ST.recentByExercise.value.get(bench.id) || []).length : -1,
    coverage: Array.isArray(ST.weeklyCoverage.value) ? ST.weeklyCoverage.value.length : Object.keys(ST.weeklyCoverage.value || {}).length,
    following: ST.following.value === null || typeof ST.following.value === 'object',
  };
});

test('the signals hold the demo once it loads, and follow a logged set', async ({ page }) => {
  const errors = await openDemo(page);
  const a = await read(page);
  expect(a.exercises).toBeGreaterThan(10);
  expect(a.byId).toBe(a.exercises);
  expect(a.sets).toBeGreaterThan(0);
  expect(a.days).toBeGreaterThan(0);
  expect(a.bests).toBeGreaterThan(0);
  expect(a.bestsMap).toBeGreaterThan(0);
  expect(a.feats).toBe(true);
  expect(a.templates).toBeGreaterThan(0);
  expect(a.seasons && a.plans && a.following).toBe(true);
  expect(a.myId).toBeTruthy();
  expect(a.names).toBeGreaterThan(0);
  expect(a.unit).toMatch(/lb|kg/);
  expect(a.tab).toBe('log');
  expect(a.today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(a.coverage).toBeGreaterThan(0);

  await openPicker(page);
  await page.locator('#exSearch').fill('bench press');
  await page.waitForTimeout(250);
  await page.locator('#exResults [data-pick]').first().click();
  await page.locator('#wIn').fill('200');
  await page.locator('#aIn').fill('3');
  await page.locator('#saveBtn').click();
  await expect(page.locator('#view .ex-card', { hasText: 'Bench Press' })).toBeVisible();

  const b = await read(page);
  expect(b.sets).toBe(a.sets + 1);
  expect(b.todaySets).toBe(a.todaySets + 1);
  expect(b.benchToday).toContain('200x3');
  expect(b.benchRecent).toBe(a.benchRecent + 1);
  expect(errors).toEqual([]);
});

test('a signal changes when its slice does, so components can redraw', async ({ page }) => {
  const errors = await openDemo(page);
  const seen = await page.evaluate(async () => {
    const ST = await import('./state/index.js');
    const { effect } = await import('./vendor/index.js');
    let n = 0;
    const stop = effect(() => { ST.todaySets.value; n++; });
    window.__stopProbe = stop;
    window.__probe = () => n;
    return n;
  });
  expect(seen).toBe(1);
  await openPicker(page);
  await page.locator('#exSearch').fill('bench press');
  await page.waitForTimeout(250);
  await page.locator('#exResults [data-pick]').first().click();
  await page.locator('#wIn').fill('200');
  await page.locator('#aIn').fill('3');
  await page.locator('#saveBtn').click();
  await expect.poll(() => page.evaluate(() => window.__probe())).toBeGreaterThan(1);
  await page.evaluate(() => window.__stopProbe());
  expect(errors).toEqual([]);
});
