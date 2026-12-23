// Do a friend's workout from the feed: their lifts, sets and reps on Today, at your own weights,
// for today only (it never joins your saved routines).
import { test, expect } from '@playwright/test';
import { openDemo, tab } from './helpers.mjs';

test('a friend’s workout goes on Today with their sets and reps and your weights', async ({ page }) => {
  const errors = await openDemo(page, { prefs: { themeHint: 1, feed: 'full' } });
  const saved = async () => { await tab(page, 'routines').click(); return page.locator('#view button', { hasText: /^(Mine|Crew|Blocks|Plans) \d/ }).allInnerTexts(); };
  const before = await saved();
  expect(before.length).toBe(4);
  await tab(page, 'friends').click();
  const card = page.locator('.win-session', { hasText: 'Alex’s pull day' }).first();
  await expect(card).toContainText('4 × 10 @ 180 lb');
  await card.locator('[data-do-win]').click();

  const follow = page.locator('#view .follow');
  await expect(follow.locator('h2')).toHaveText('Alex’s pull day');
  await expect(follow.locator('.step-row')).toHaveCount(4);   // the demo library has no Pull-up
  await expect(page.locator('#toast, .toast').first()).toContainText('Not in the library: Pull-up');
  const first = follow.locator('.step-row').first();
  await expect(first).toContainText('Lat Pulldown');
  await expect(first).toContainText('4 × 10');
  await expect(first).not.toContainText('180');

  // A step logs like any routine's, and it's still there after a reload.
  await first.locator('.step').click();
  await expect(page.locator('#sheetTitle')).toHaveText('Lat Pulldown');
  await expect(page.locator('#aIn')).toHaveValue('10');
  await page.locator('#wIn').fill('100');
  await page.locator('#saveBtn').click();
  await expect(first.locator('.count')).toHaveText('1/4');
  await tab(page, 'friends').click();
  await expect(page.locator('[data-do-win]').first()).toHaveText('On today: open it');
  await tab(page, 'log').click();
  await page.reload();
  await expect(page.locator('#view .follow h2')).toHaveText('Alex’s pull day');

  expect(await saved()).toEqual(before);
  await tab(page, 'log').click();
  await page.locator('[data-stop-follow]').click();
  await expect(page.locator('#view .follow')).toHaveCount(0);
  expect(errors).toEqual([]);
});
