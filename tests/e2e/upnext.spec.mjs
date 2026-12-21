// Up next: the lifts you usually do next, learned from your own recent days, go to the top of the
// picker (marked) and show as one quiet line at the foot of Today's panel once you've logged a set.
import { test, expect } from '@playwright/test';
import { openDemo, openPicker } from './helpers.mjs';

test.beforeEach(async ({ page }) => { await page.clock.setFixedTime(new Date('2026-11-18T12:00:00')); });

test('the picker starts with how you usually open; after a lift, what usually follows it', async ({ page }) => {
  const errors = await openDemo(page);
  await expect(page.locator('#view .lg-next')).toHaveCount(0);   // nothing logged yet
  await openPicker(page);
  await expect(page.locator('#exResults [data-pick]').first()).toContainText('usually first');

  await page.locator('#exSearch').fill('bench press');
  await expect(page.locator('#exResults [data-pick]').first()).toContainText('Bench Press');
  await page.locator('#exResults [data-pick]').first().click();
  await page.locator('#saveBtn').click();
  await expect(page.locator('#sheet')).not.toHaveAttribute('open', '');

  // Today offers the next lift; it never offers the one you just did.
  const chips = page.locator('#view .lg-next [data-next-ex]');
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

test('initials find a lift, and the muscle chips lead with what you likely train next', async ({ page }) => {
  const errors = await openDemo(page);
  await openPicker(page);
  await page.locator('#exSearch').fill('bp');
  await expect(page.locator('#exResults [data-pick]').first()).toContainText('Bench Press');

  await page.locator('#exSearch').fill('');
  // Likely muscles come right after "All", outlined; tapping one lists that muscle's lifts.
  const chips = page.locator('#pkFilters [data-pk-mus]');
  await expect(chips.nth(1)).toHaveClass(/likely/);
  const label = await chips.nth(1).innerText();
  await chips.nth(1).click();
  await expect(chips.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#resTitle')).toContainText(label);
  expect(errors).toEqual([]);
});

test('the picker shows your top set from the last day, not the lighter one you finished on', async ({ page }) => {
  const errors = await openDemo(page);
  for (const [w, reps] of [['185', '5'], ['135', '10']]) {
    await openPicker(page);
    await page.locator('#exSearch').fill('bench press');
    await expect(page.locator('#exResults [data-pick]').first()).toContainText('Bench Press');
    await page.locator('#exResults [data-pick]').first().click();
    await expect(page.locator('#sheetTitle')).toHaveText('Bench Press');
    await page.locator('#wIn').fill(w);
    await page.locator('#aIn').fill(reps);
    await page.locator('#nIn').fill('1');
    await page.locator('#saveBtn').click();
    await expect(page.locator('#sheet')).not.toHaveAttribute('open', '');
  }
  await openPicker(page);
  await page.locator('#exSearch').fill('bench press');
  await expect(page.locator('#exResults [data-pick]').first()).toContainText('Bench Press');
  const line = page.locator('#exResults [data-pick]').first().locator('> small');
  await expect(line).toContainText('185');
  await expect(line).toContainText('today');
  expect(errors).toEqual([]);
});
