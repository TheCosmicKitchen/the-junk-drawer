// The phone's shorter tabs: Routines as filters, Progress's long cards folded (and remembered),
// a Calendar without the long day list, and a Library of one-line rows.
import { test, expect } from '@playwright/test';
import { openDemo, tab } from './helpers.mjs';

test.beforeEach(({}, info) => test.skip(info.project.name !== 'phone', 'wider screens keep every section open'));

test('Routines shows one list at a time', async ({ page }) => {
  const errors = await openDemo(page);
  await tab(page, 'routines').click();
  const mine = page.locator('#view .rt-sec[data-sec="mine"]'), blocks = page.locator('#view .rt-sec[data-sec="blocks"] .routine').first();
  await expect(mine.locator('.routine').first()).toBeVisible();
  await expect(blocks).toBeHidden();
  await page.locator('[data-rt-tab="blocks"]').click();
  await expect(blocks).toBeVisible();
  await expect(mine.locator('.routine').first()).toBeHidden();
  expect(errors).toEqual([]);
});

test('Progress folds its long cards and remembers the ones you open', async ({ page }) => {
  const errors = await openDemo(page);
  await tab(page, 'progress').click();
  const cal = page.locator('#view .p-cal');
  await expect(cal.locator('.heatmap, svg').first()).toBeHidden();
  await cal.locator('.pfold-head').click();
  await expect(cal).toHaveClass(/open/);
  await tab(page, 'log').click();
  await tab(page, 'progress').click();
  await expect(page.locator('#view .p-cal')).toHaveClass(/open/);
  await expect(page.locator('#view .kpi .kpi-sub').first()).toBeHidden();
  expect(errors).toEqual([]);
});

test('the Calendar is the month and the day you tap; the Library is one line a lift', async ({ page }) => {
  const errors = await openDemo(page);
  await tab(page, 'history').click();
  await expect(page.locator('#view .cal-sum')).toContainText(/This month: \d+ day/);
  await expect(page.locator('#view .recent-days .card.day').first()).toBeHidden();
  await expect(page.locator('#view .cal-day h3')).toHaveText('Today');
  await expect(page.locator('#view .cal-day .day-row b', { hasText: 'Today' })).toHaveCount(0);
  await tab(page, 'library').click();
  await expect(page.locator('#libList [data-lib-ex]', { hasText: 'Pull Up' })).toContainText('Back');
  expect(errors).toEqual([]);
});
