// The plate loader: on its own from the Library, and in the logger for barbell lifts.
import { test, expect } from '@playwright/test';
import { openDemo, openPicker, tab } from './helpers.mjs';

test('Library → Plates shows what goes on each side, for any weight, bar and unit', async ({ page }) => {
  const errors = await openDemo(page);
  await tab(page, 'library').click();
  await page.locator('[data-open-plates]').click();
  const words = page.locator('.plate-words'), plates = page.locator('#sheet .plate-pic text');
  await expect(words).toHaveText('2 × 45 each side');
  await expect(plates).toHaveText(['45', '45']);
  await page.locator('#ptW').fill('185');
  await expect(words).toHaveText('45 + 25 each side');
  await page.locator('[data-pt="1"]').click();
  await expect(page.locator('#ptW')).toHaveValue('190');
  await expect(words).toHaveText('45 + 25 + 2.5 each side');
  await page.locator('#ptW').fill('30');
  await expect(words).toHaveText('Lighter than the bar');
  await page.locator('[data-bar="15"]').click();
  await expect(words).toHaveText('5 + 2.5 each side');
  await page.locator('[data-pt-unit="kg"]').click();
  await expect(words).toHaveText('25 + 15 each side');
  expect(errors).toEqual([]);
});

test('the logger shows plates for a barbell lift, not a cable, and remembers if you want the picture', async ({ page }) => {
  const errors = await openDemo(page);
  const open = async name => { await openPicker(page); await page.locator('#exSearch').fill(name); await page.locator('#exResults [data-pick]', { hasText: name }).first().click(); await expect(page.locator('#sheetTitle')).toHaveText(name); };
  await open('Bench Press');
  await page.locator('#wIn').fill('185');
  await expect(page.locator('[data-plates]')).toContainText('45 + 25 each side');
  await expect(page.locator('#plates .plate-pic')).toHaveCount(0);
  await page.locator('[data-plates]').click();
  await expect(page.locator('#plates .plate-pic text')).toHaveText(['45', '25']);
  await expect(page.locator('#wIn')).toHaveValue('185');
  await page.locator('[data-close]').first().click();
  await open('Lat Pulldown');
  await page.locator('#wIn').fill('185');
  await expect(page.locator('#plates')).toBeEmpty();
  await page.locator('[data-close]').first().click();
  await open('Bench Press');
  await page.locator('#wIn').fill('225');
  await expect(page.locator('#plates .plate-pic text')).toHaveText(['45', '45']);
  expect(errors).toEqual([]);
});
