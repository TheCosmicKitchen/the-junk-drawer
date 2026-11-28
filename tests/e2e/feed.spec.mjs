// The feed in the browser: auto-finishing earlier workouts runs without errors, and stays off when
// wins are private. Which days finish is unit-tested (tests/unit/autofinish.test.mjs).
import { test, expect } from '@playwright/test';
import { openDemo, openPicker, tab } from './helpers.mjs';

test('auto-finishing the demo’s unfinished days runs cleanly', async ({ page }) => {
  const errors = await openDemo(page);
  await page.waitForTimeout(500);   // the feed loads, then earlier days finish themselves
  await tab(page, 'seasons').click();
  await tab(page, 'log').click();
  await expect(page.locator('#view .hero')).toBeVisible();
  expect(errors).toEqual([]);
});

// Log one set of a lift from the Log tab.
async function logOne(page, lift, weight, reps) {
  await openPicker(page);
  await page.locator('#exSearch').fill(lift);
  await page.waitForTimeout(250);
  await page.locator('#exResults [data-pick]', { hasText: lift }).first().click();
  await page.locator('#wIn').fill(String(weight));
  await page.locator('#aIn').fill(String(reps));
  await page.locator('#saveBtn').click();
  await expect(page.locator('#saveBtn')).toBeHidden();
}
async function finish(page) {
  await page.locator('#view [data-recap]').first().click();
  await page.locator('#recapFinish').click();
  await expect(page.locator('#view [data-recap]')).toHaveCount(0);
}

test('two workouts in a day are two cards, each with its own sets, and the calendar shows both', async ({ page }) => {
  const d = new Date(); d.setHours(8, 0, 0, 0);
  await page.clock.install({ time: d });
  const errors = await openDemo(page);
  await logOne(page, 'Lateral Raise', 20, 12);
  await logOne(page, 'Lateral Raise', 20, 12);
  await finish(page);

  // Ten minutes later, one more set: the same workout carrying on, so its card updates.
  await page.clock.fastForward('00:10:00');
  await logOne(page, 'Lateral Raise', 20, 12);
  await expect(page.locator('#view [data-recap]').first()).toBeVisible();
  await page.locator('#view [data-recap]').first().click();
  await expect(page.locator('#recapFinish')).toHaveText(/update/i);
  await page.locator('#recapFinish').click();

  // Back in the evening for something else: a new workout, its own card.
  await page.clock.fastForward('09:00:00');
  await logOne(page, 'Goblet Squat', 50, 10);
  await page.locator('#view [data-recap]').first().click();
  await expect(page.locator('#sheet')).toContainText('2nd workout');
  await expect(page.locator('#sheet .recap-grid')).toContainText('1set');
  await page.locator('#recapFinish').click();

  await tab(page, 'history').click();
  const cards = page.locator('.cal-cards .ws-card');
  await expect(cards).toHaveCount(2);
  await expect(cards.nth(0)).toContainText('Lateral Raise');
  await expect(cards.nth(0)).toContainText('3 sets');
  await expect(cards.nth(1)).toContainText('Goblet Squat');
  await expect(cards.nth(1)).toContainText('1 set');
  await expect(cards.nth(1)).not.toContainText('Lateral Raise');
  expect(errors).toEqual([]);
});
