// The 400: a challenge you join on the Seasons tab (on from the start for Brandon). The clock runs
// while you tap in sets; closing the app doesn't stop it; a full one shows its time and split, and
// past ones make the trends. ?demo&four=6 has six past attempts.
import { test, expect } from '@playwright/test';
import { openDemo, tab } from './helpers.mjs';
import { fakeServer, openApp } from './fake-server.mjs';

const four = (page, a, more = '') => page.locator('[data-four="' + a + '"]' + more);
const sheet = page => page.locator('#sheet');
const JOINED = { themeHint: 1, features: { four: true } };
// Log n of whatever's picked, waiting out the moment the buttons rest.
const log = (page, n) => four(page, 'log', '[data-n="' + n + '"]').click();
async function hundred(page, key) { await four(page, 'pick', '[data-k="' + key + '"]').click(); for (let i = 0; i < 4; i++) await log(page, 25); }

test('off until you join, from the Seasons tab; leaving puts it away, with an undo', async ({ page }) => {
  const errors = await openDemo(page, { query: 'four=2' });
  await expect(page.locator('#view .four-card')).toHaveCount(0);
  await tab(page, 'seasons').click();
  await expect(four(page, 'join')).toBeInViewport();   // right at the top: nobody should have to hunt for it
  await four(page, 'join').click();
  await expect(sheet(page).locator('#sheetTitle')).toHaveText('The 400');
  await sheet(page).locator('[data-close]').click();
  await expect(sheet(page)).not.toHaveAttribute('open');
  await tab(page, 'log').click();
  await expect(page.locator('#view .four-card')).toContainText('Best');
  await page.reload();
  await page.locator('#view .four-card button').click();
  await four(page, 'leave').click();
  await expect(page.locator('#view .four-card')).toHaveCount(0);
  await page.locator('#toast button').click();
  await expect(page.locator('#view .four-card')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('a whole one: tap in sets in any order, and get the time and the split', async ({ page }) => {
  const errors = await openDemo(page, { query: 'four=6', prefs: JOINED });
  await page.locator('#view .four-card button').click();
  await four(page, 'start').click();
  await expect(page.locator('#fourToGo')).toHaveText('400');
  // One tap, the number box, and never more than what's left.
  await log(page, 25);
  await expect(page.locator('#fourToGo')).toHaveText('375');
  await expect(page.locator('#fourLog')).toHaveText('Log 25 push-ups');
  await page.locator('#fourN').fill('70');
  await page.locator('#fourLog').click();
  await expect(four(page, 'pick', '[data-k="push"]')).toContainText('25 / 70');
  await expect(page.locator('#fourLog')).toHaveText('Log 5 push-ups');
  await expect(four(page, 'log', '[data-n="10"]')).toBeDisabled();
  await log(page, 5);
  // That hundred is done: on to the next lift by itself.
  await expect(four(page, 'pick', '[data-k="push"]')).toBeDisabled();
  await expect(four(page, 'pick', '[data-k="row"]')).toHaveAttribute('aria-pressed', 'true');
  await hundred(page, 'sit'); await hundred(page, 'squat'); await hundred(page, 'row');
  const r = page.locator('#sheet .four-result');
  await expect(r).toContainText('faster than your');
  await expect(r.locator('.four-each > div').first()).toContainText('25 / 70 / 5');
  await expect(r.locator('.four-each > div').first()).toContainText('3 sets · biggest 70');
  await expect(r.locator('svg.lanes .lane')).toHaveCount(15);
  // Undo the last tap: the clock picks up where it was.
  await page.locator('#toast button').click();
  await expect(page.locator('#fourToGo')).toHaveText('25');
  await log(page, 25);
  await four(page, 'home').first().click();
  await expect(page.locator('#sheet .four-list li')).toHaveCount(7);
  await expect(page.locator('#sheet .four-list li').first()).toContainText('Best');
  // Its sets are ordinary sets: in today's log, and out of pounds moved.
  await sheet(page).locator('[data-close]').click();
  await expect(page.locator('#view .ledger')).toContainText('BW × 70');
  await expect(page.locator('#view .hero-line')).toContainText('15 sets · 0 lb today');
  expect(errors).toEqual([]);
});

test('the clock keeps running with the app closed; undo and stop', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-30T12:00:00'));
  const errors = await openDemo(page, { query: 'four=2', prefs: JOINED });
  await page.locator('#view .four-card button').click();
  await four(page, 'start').click();
  await page.clock.setFixedTime(new Date('2026-12-30T12:00:40'));
  await log(page, 20);
  await expect(four(page, 'pick', '[data-k="push"]')).toContainText('20');
  await page.clock.setFixedTime(new Date('2026-12-30T12:02:00'));
  await expect(page.locator('.four-clock')).toHaveText('2:00');
  await expect(page.locator('.four-top')).toContainText('1:20 since your last set');
  await log(page, 15);
  await expect(page.locator('#fourToGo')).toHaveText('365');
  await four(page, 'undo').click();
  await expect(page.locator('#fourToGo')).toHaveText('380');
  await sheet(page).locator('[data-close]').click();
  await page.clock.setFixedTime(new Date('2026-12-30T12:05:00'));
  await expect(page.locator('#view .four-live')).toContainText('5:00 · 380 to go');
  await page.locator('#view .four-live button').click();
  await four(page, 'stop').click();
  await expect(page.locator('#sheet .four-result')).toContainText('Stopped at 20 of 400');
  await expect(page.locator('#sheet .four-time')).toContainText('0:40');
  await page.locator('#toast button').click();
  await expect(page.locator('#fourToGo')).toHaveText('380');
  // Left alone for hours, it's over, and what was done is kept.
  await sheet(page).locator('[data-close]').click();
  await page.clock.setFixedTime(new Date('2026-12-30T17:00:00'));
  await page.evaluate(() => { location.hash = '#library'; }); await page.evaluate(() => { location.hash = '#log'; });
  await expect(page.locator('#view .four-live')).toHaveCount(0);
  await expect(page.locator('#view .four-card')).toContainText('Best');
  expect(errors).toEqual([]);
});

test('over time: the total, and each lift by time, sets and biggest set; one can be deleted', async ({ page }) => {
  const errors = await openDemo(page, { query: 'four=6', prefs: JOINED });
  await page.locator('#view .four-card button').click();
  await expect(page.locator('#sheet .four-stats')).toContainText('times done');
  await expect(page.locator('#sheet svg.chart')).toHaveCount(5);
  await four(page, 'measure', '[data-k="big"]').click();
  await expect(four(page, 'measure', '[data-k="big"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#sheet .four-grid svg').first()).toHaveAttribute('aria-label', /biggest set/);
  await four(page, 'see').last().click();
  await four(page, 'del').click();
  await expect(page.locator('#sheet .four-list li')).toHaveCount(5);
  await page.locator('#toast button').click();
  await expect(page.locator('#sheet .four-list li')).toHaveCount(6);
  expect(errors).toEqual([]);
});

test('a lift the library lacks: an admin adds it once, then the clock can start', async ({ page }) => {
  const errors = await openDemo(page, { query: 'four=0', prefs: JOINED });
  await page.locator('#view .four-card button').click();
  await expect(four(page, 'start')).toBeDisabled();
  await four(page, 'add').click();
  await expect(four(page, 'start')).toBeEnabled();
  await expect(four(page, 'add')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('editing a set of it keeps its time', async ({ page }) => {
  const errors = await openDemo(page, { query: 'four=1', prefs: JOINED });
  await page.locator('#view .four-card button').click();
  await four(page, 'start').click();
  await log(page, 20);
  await sheet(page).locator('[data-close]').click();
  const chip = page.locator('#view .ledger [data-edit]').first();
  await expect(chip).toContainText('BW × 20 · 0:0');
  await chip.click();
  await page.locator('#aIn').fill('18'); await page.locator('#saveBtn').click();
  await expect(chip).toContainText('BW × 18 · 0:0');
  await page.locator('#view .four-live button').click();
  await expect(page.locator('#fourToGo')).toHaveText('382');
  expect(errors).toEqual([]);
});

// The clock's page fits a small phone without scrolling, whatever the theme's fonts.
for (const theme of ['plain', 'king', 'arcade', 'patisserie']) test('the clock fits a small phone: ' + theme, async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'phone only');
  await page.setViewportSize({ width: 360, height: 640 });
  const errors = await openDemo(page, { query: 'four=1', prefs: { ...JOINED, theme } });
  await page.locator('#view .four-card button').click();
  await four(page, 'start').click();
  for (const n of [25, 20, 15, 10, 5, 5, 5]) await log(page, n);
  const m = await page.evaluate(() => { const b = document.querySelector('.four-run'), f = document.querySelector('.four-foot').getBoundingClientRect();
    return { over: b.scrollHeight - b.clientHeight, foot: f.bottom - innerHeight, small: [...document.querySelectorAll('.four-move, .four-taps button, .four-log button')].filter(x => x.getBoundingClientRect().height < 44).length }; });
  expect(m.over).toBeLessThanOrEqual(1); expect(m.foot).toBeLessThanOrEqual(1); expect(m.small).toBe(0);
  expect(errors).toEqual([]);
});

// Signed in, against a pretend server.
const lift = (id, name) => ({ id, name, supports_bodyweight: true, kind: 'strength', log_type: 'reps', muscles: [], muscles_also: [], equipment: [], deleted_at: null });
const LIFTS = [lift('p', 'Push-ups'), lift('r', 'Inverted Row'), lift('s', 'Bodyweight Squat'), lift('t', 'Sit-ups')];
const as = name => ({ path, json }) => path.endsWith('/rpc/me') && (json([{ display_name: name, is_admin: false, mfa_required: false, mfa_ok: true }]), true);

test('on from the start for Brandon, and the sets he saves carry the time and the attempt', async ({ browser }) => {
  const db = fakeServer(); db.tables.lift_exercises = LIFTS; db.hook = as('Brandon');
  const { ctx, page } = await openApp(browser, db);
  await page.locator('#view .four-card button').click();
  await four(page, 'start').click();
  await log(page, 25); await log(page, 10);
  await expect.poll(() => db.sets.length).toBe(2);
  expect(db.sets[0]).toMatchObject({ exercise_id: 'p', reps: 25, weight: 0, count_bodyweight: false });
  expect(db.sets[0].notes).toMatch(/^400 · \d+:\d\d [AP]M$/);
  expect(db.sets[0].duration_s).toBeGreaterThanOrEqual(1);
  expect(db.sets[1].notes).toBe(db.sets[0].notes);
  await ctx.close();
});

test('nobody else has it until they join; without Sit-ups in the library, a member is told who can add it', async ({ browser }) => {
  const db = fakeServer(); db.tables.lift_exercises = LIFTS.slice(0, 3); db.hook = as('Pretend');
  const { ctx, page } = await openApp(browser, db);
  await expect(page.locator('#view .hero')).toBeVisible();
  await expect(page.locator('#view .four-card')).toHaveCount(0);
  await page.evaluate(() => { location.hash = '#seasons'; });
  await four(page, 'join').click();
  await expect(page.locator('#sheet .four-need')).toContainText('doesn’t have Sit-ups yet');
  await expect(four(page, 'add')).toHaveCount(0);
  await expect(four(page, 'start')).toBeDisabled();
  await ctx.close();
});
