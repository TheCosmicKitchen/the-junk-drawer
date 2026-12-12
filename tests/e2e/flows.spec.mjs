// The flows the rebuild moves that nothing else pins down yet (issue #57): following a routine to
// the end, the plan designer, cardio, settings, undo, a season's page, the calendar and the routine
// editor. Each fails if what a person sees or does there changes. A fixed day in November keeps the
// demo the same every run (and out of December's extras).
import { test, expect } from '@playwright/test';
import { openDemo, openPicker, tab } from './helpers.mjs';

test.beforeEach(async ({ page }) => { await page.clock.setFixedTime(new Date('2026-11-18T12:00:00')); });
const sheet = page => page.locator('#sheet');
const toast = page => page.locator('#toast');

test('follow a routine: each ✓ logs a set and moves on, then Finish wraps the session', async ({ page }) => {
  const errors = await openDemo(page);
  await page.locator('#view .card [data-start]').first().click();
  const card = page.locator('#view .card.follow');
  await expect(card).toBeVisible();
  const steps = await card.locator('.step-row').count();
  expect(steps).toBeGreaterThan(1);
  await expect(card.locator('.step.next')).toHaveCount(1);
  // Tick every set of every step that can be logged as planned with one tap.
  for (let guard = 0; guard < 40; guard++) {
    const quick = card.locator('[data-quick-item]:not([disabled])').first();
    if (!(await quick.count())) break;
    const before = await card.locator('.step.done').count();
    await quick.click();
    await expect(toast(page)).toContainText(/Logged|PR|best|ornament|welcome/i);
    // A step's count goes up; a full step turns done and the next one leads.
    if ((await card.locator('.step.done').count()) > before) await expect(card.locator('.step.done')).toHaveCount(before + 1);
  }
  const done = await card.locator('.step.done').count();
  expect(done).toBeGreaterThan(0);
  await expect(card.locator('.muted.num').first()).toHaveText(done + ' / ' + steps);
  // Finish: the recap counts what was logged, and finishing closes it.
  await page.locator('#view [data-recap]').first().click();
  await expect(sheet(page).locator('.recap-grid')).toBeVisible();
  await page.locator('#recapFinish').click();
  await expect(sheet(page)).not.toHaveAttribute('open');
  await expect(toast(page)).toContainText('Session done');
  expect(errors).toEqual([]);
});

test('cardio: log a run and it shows on the Log tab', async ({ page }) => {
  const errors = await openDemo(page);
  await openPicker(page);
  await page.locator('[data-pk-kind="c"]').click();
  await page.locator('#exResults [data-cardio-new]').first().click();
  await expect(page.locator('#cdMin')).toBeVisible();
  await page.locator('#cdMin').fill('25');
  await page.locator('[data-cd-save]').click();
  await expect(sheet(page)).not.toHaveAttribute('open');
  const card = page.locator('#view .ex-card', { has: page.locator('h3', { hasText: 'Cardio' }) });
  await expect(card).toBeVisible();
  await expect(card).toContainText('25');
  expect(errors).toEqual([]);
});

test('settings: in kg, a lift you have never done starts in kg, and the choice sticks', async ({ page }) => {
  const errors = await openDemo(page);
  // A weighted lift with no sets in the demo yet.
  const fresh = await page.evaluate(async () => {
    const ST = await import('./state/index.js');
    await new Promise(r => setTimeout(r, 0));
    const done = new Set(ST.sets.value.map(x => x.exercise_id));
    const ex = ST.catalogue.value.exercises.find(e => !done.has(e.id) && /press|curl|row|squat/i.test(e.name));
    return ex && ex.name;
  });
  expect(fresh).toBeTruthy();
  const openFresh = async () => {
    await openPicker(page);
    await page.locator('#exSearch').fill(fresh);
    await page.waitForTimeout(300);
    await page.locator('#exResults [data-pick]').first().click();
    await expect(page.locator('#wIn')).toBeVisible();
  };
  await openFresh();
  await expect(page.locator('#sheet [data-unit="lb"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#sheet [data-close]').first().click();

  await page.locator('#menuBtn').click();
  await page.locator('#sheet [data-pref-unit="kg"]').click();
  await expect(page.locator('#sheet [data-pref-unit="kg"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#sheet [data-close]').first().click();
  await openFresh();
  await expect(page.locator('#sheet [data-unit="kg"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#sheet [data-close]').first().click();
  await page.reload();
  await expect(page.locator('#view .hero')).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('lift.prefs')).unit)).toBe('kg');
  expect(errors).toEqual([]);
});

test('undo: a deleted set comes back with its weight and reps', async ({ page }) => {
  const errors = await openDemo(page);
  await openPicker(page);
  await page.locator('#exSearch').fill('bench press');
  await page.waitForTimeout(300);
  await page.locator('#exResults [data-pick]').first().click();
  await page.locator('#wIn').fill('123');
  await page.locator('#aIn').fill('4');
  await page.locator('#saveBtn').click();
  const chip = page.locator('#view .ex-card [data-edit]', { hasText: '123' });
  await expect(chip).toHaveCount(1);
  await chip.click();
  await page.locator('#delBtn').click();
  await expect(chip).toHaveCount(0);
  await expect(toast(page)).toContainText('Set deleted');
  await toast(page).getByRole('button', { name: 'Undo' }).click();
  await expect(chip).toHaveCount(1);
  await expect(chip).toContainText('4');
  expect(errors).toEqual([]);
});

test('a season’s page opens from Seasons, and back returns to the list', async ({ page }) => {
  const errors = await openDemo(page);
  await tab(page, 'seasons').click();
  const card = page.locator('#view .sbanner', { has: page.locator('[data-season]') }).first();
  const name = (await card.locator('.band h2').innerText()).trim();
  await card.locator('[data-season]').click();
  await expect(page.locator('#view .band h1')).toBeVisible();
  await expect(page.locator('#view .band')).toContainText(name.slice(0, 12));
  await page.locator('#view [data-season-back]').first().click();
  await expect(page.locator('#view .year-card')).toBeVisible();
  expect(errors).toEqual([]);
});

test('calendar: move between months and open a day with sets', async ({ page }) => {
  const errors = await openDemo(page);
  await tab(page, 'history').click();
  const title = page.locator('#view .cal-card h2');
  await expect(title).toHaveText('November 2026');
  await page.locator('#view [data-cal-move="-1"]').click();
  await expect(title).toHaveText('October 2026');
  await page.locator('#view [data-cal-move="1"]').click();
  await expect(title).toHaveText('November 2026');
  // A day with lifting opens its cards below the month.
  const day = page.locator('#view .cal-grid button.done').first();
  await day.click();
  await expect(day).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#view .cal-day')).toBeVisible();
  await expect(page.locator('#view .cal-day')).toContainText(/set/);
  expect(errors).toEqual([]);
});

test('routine editor: add exercises, superset two, reorder, and it saves', async ({ page }) => {
  const errors = await openDemo(page);
  await tab(page, 'routines').click();
  // Edit is in a routine's ⋯ menu (and on the card itself on a wide screen).
  const edit = async () => { await page.locator('#view .routine [data-use]').first().click(); await page.locator('#sheet [data-design]').click(); };
  await edit();
  const items = page.locator('#rtItems > li.item');
  await expect(items.first()).toBeVisible();
  const n = await items.count();
  // Add two exercises from the picker.
  await page.locator('#rtAdd').click();
  await expect(page.locator('#exResults li').first()).toBeVisible();
  const picks = page.locator('#exResults [data-pick]');
  await picks.nth(0).click();
  await picks.nth(1).click();
  await page.locator('[data-add-selected]').click();
  await expect(items).toHaveCount(n + 2);
  // Superset the first with the second.
  await items.first().locator('.item-head').click();
  await items.first().locator('[data-pair]').click();
  await expect(items.first().locator('[data-pair]')).toHaveAttribute('aria-pressed', 'true');
  await expect(items.first()).toHaveClass(/ss/);
  // Move the last one up a place (the handle drags; arrow keys do the same).
  const lastName = (await items.last().locator('.item-sum b').first().innerText()).trim();
  await items.last().locator('[data-handle]').focus();
  await page.keyboard.press('ArrowUp');
  await expect(items.nth(n).locator('.item-sum b').first()).toHaveText(lastName);
  // Close and reopen: it kept all of it.
  await page.locator('#sheet [data-close]').first().click();
  await edit();
  await expect(items).toHaveCount(n + 2);
  await expect(items.nth(n).locator('.item-sum b').first()).toHaveText(lastName);
  await expect(items.first()).toHaveClass(/ss/);
  expect(errors).toEqual([]);
});

test('plan designer (desktop): lay out a plan, save, start it, and the Log tab shows its week', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'plans are designed on a wide screen');
  const errors = await openDemo(page);
  await tab(page, 'routines').click();
  // Stop any plan the demo is on, so this one can start.
  const stop = page.locator('#view [data-plan-stop]');
  if (await stop.count()) { page.once('dialog', d => d.accept()); await stop.first().click(); }
  await page.locator('#view [data-prog-new]').first().click();
  await expect(page.locator('#plName')).toBeVisible();
  await page.locator('#plName').fill('Test block');
  await page.locator('[data-pl-add]').click();
  await expect(page.locator('.pl-w[data-pl-brush]').first()).toBeVisible();
  // Put the workout on every weekday of week 1.
  for (const d of [0, 1, 2, 3, 4, 5, 6]) await page.locator('[data-pl-cell="1|' + d + '"]').click();
  await expect(page.locator('.pl-cell.on')).not.toHaveCount(0);
  await page.locator('[data-pl-save]').click();
  await expect(page.locator('[data-pl-save]')).toHaveText('Saved');
  await page.locator('[data-pl-start-me]').click();
  await tab(page, 'log').click();
  await expect(page.locator('#view')).toContainText('Test block');
  await expect(page.locator('#view')).toContainText(/week 1 of \d+/i);
  expect(errors).toEqual([]);
});
