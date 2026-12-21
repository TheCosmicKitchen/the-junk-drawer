// When part of the app breaks, the rest keeps working: a card that can't draw is left out with a
// quiet line, a tab that can't draw says so with a way out, and the problem is noted on the phone.
// ?demo&break=<place> breaks one part on purpose.
import { test, expect } from '@playwright/test';
import { openPicker } from './helpers.mjs';

async function open(page, place) {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => { if (!sessionStorage.getItem('seeded')) { localStorage.clear(); localStorage.setItem('lift.prefs', '{"themeHint":1}'); sessionStorage.setItem('seeded', '1'); } });
  await page.goto('/lift/?demo&break=' + encodeURIComponent(place));
  return errors;
}

test('a card that breaks is left out; the rest of Today still works', async ({ page }) => {
  const errors = await open(page, 'Today: plan');
  await expect(page.locator('#view .hero')).toBeVisible();
  await expect(page.locator('#view .broke-line')).toContainText('plan couldn’t draw');
  // Logging still works.
  await openPicker(page);
  await page.locator('#exSearch').fill('bench press');
  await expect(page.locator('#exResults [data-pick]').first()).toContainText('Bench Press');
  await page.locator('#exResults [data-pick]').first().click();
  await page.locator('#wIn').fill('135'); await page.locator('#aIn').fill('5');
  await page.locator('#saveBtn').click();
  await expect(page.locator('#view .ex-card').first()).toContainText('135');
  // Noted on the phone, and shown in Settings.
  const noted = await page.evaluate(() => JSON.parse(localStorage.getItem('lift.errors')));
  expect(noted[0].where).toBe('Today: plan');
  expect(noted[0].count).toBeGreaterThan(1);   // every redraw counts, as one entry
  await page.evaluate(() => { location.hash = '#settings'; });
  await expect(page.locator('#view')).toContainText('noted on this phone');
  await page.locator('[data-clear-errors]').click();
  await expect(page.locator('#view')).not.toContainText('noted on this phone');
  // The only errors are the ones broken on purpose.
  expect(errors.filter(e => !e.includes('Broken on purpose'))).toEqual([]);
});

test('a tab that breaks says so with a way back, and the other tabs still work', async ({ page }) => {
  const errors = await open(page, 'tab: progress');
  await expect(page.locator('#view .hero')).toBeVisible();
  await page.evaluate(() => { location.hash = '#progress'; });
  await expect(page.locator('#view .broke-card')).toContainText('This page couldn’t draw');
  await page.locator('#view .broke-card a[href="#log"]').click();
  await expect(page.locator('#view .hero')).toBeVisible();
  await page.evaluate(() => { location.hash = '#history'; });
  await expect(page.locator('#view .broke-card')).toHaveCount(0);
  expect(errors.filter(e => !e.includes('Broken on purpose'))).toEqual([]);
});
