// Up next: the lifts you usually do next, learned from your own recent days, go to the top of the
// picker (marked) and show as a quick-pick row on Today once you've logged a set.
import { test, expect } from '@playwright/test';
import { openDemo, openPicker } from './helpers.mjs';

test.beforeEach(async ({ page }) => { await page.clock.setFixedTime(new Date('2026-11-18T12:00:00')); });

test('the picker starts with how you usually open; after a lift, what usually follows it', async ({ page }) => {
  const errors = await openDemo(page);
  await expect(page.locator('#view .next-card')).toHaveCount(0);   // nothing logged yet
  await openPicker(page);
  await expect(page.locator('#exResults [data-pick]').first()).toContainText('usually first');

  await page.locator('#exSearch').fill('bench press');
  await expect(page.locator('#exResults [data-pick]').first()).toContainText('Bench Press');
  await page.locator('#exResults [data-pick]').first().click();
  await page.locator('#saveBtn').click();
  await expect(page.locator('#sheet')).not.toHaveAttribute('open', '');

  // Today offers the next lift; it never offers the one you just did.
  const chips = page.locator('#view .next-card [data-next-ex]');
  await expect(chips.first()).toBeVisible();
  await expect(chips).not.toContainText(['Bench Press']);
  const name = await chips.first().innerText();
  await chips.first().click();
  await expect(page.locator('#sheetTitle')).toHaveText(name);

  await page.locator('[data-close]').first().click();
  await openPicker(page);
  await expect(page.locator('#exResults [data-pick]').first()).toContainText('usually next');
  expect(errors).toEqual([]);
});
