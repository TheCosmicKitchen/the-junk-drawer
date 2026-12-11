// The 12 Days of Liftsmas: an invite on the Log tab in December; joining can turn the app festive
// (Iron Claus, snow and lights) and puts the day's gift under what you're following; leaving puts
// your own look back. Only in December, and "Not this year" means it.
import { test, expect } from '@playwright/test';
import { openDemo, tab, LOG_BTN } from './helpers.mjs';

test('December: join from the invite, go festive, and leaving puts your look back', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-05T12:00:00'));
  const errors = await openDemo(page);
  const invite = page.locator('#view .lx-invite');
  await expect(invite).toContainText('The 12 Days');
  await expect(invite.locator('.lx-gift')).toHaveCount(12);
  // It starts as one small line; a tap opens it.
  await expect(invite).toHaveClass(/lx-small/);
  await invite.locator('[data-lx-fold]').click();
  await invite.locator('[data-lx-open]').click();
  await expect(page.locator('#sheet .lx-hoho')).toBeVisible();
  await expect(page.locator('#sheet')).toContainText('Day 12 is December 16');
  await page.locator('#sheet [data-lx-join]').click();

  await expect(page.locator('#sheet')).not.toHaveAttribute('open');
  await expect(page).toHaveTitle('Iron Claus');
  await expect(page.locator('#lxSnowfall .lx-flakes i')).toHaveCount(18);
  await expect(invite).toHaveCount(0);
  const day = page.locator('#view .lx-day');
  await expect(day).toContainText('Day 1 of 12');
  await expect(day.locator('.lx-title')).toHaveText('A Partridge in a Pear Tree');
  await expect(day.locator('.lx-gift.next')).toHaveCount(1);

  // Opened once, it stays open; its page has the switches. Snow off, and it stays off.
  await expect(day).not.toHaveClass(/lx-small/);
  await day.locator('[data-lx-page]').click();
  await expect(page).toHaveURL(/#seasons$/);
  await page.locator('#view [data-lx-toggle="snow"]').click();
  await expect(page.locator('#lxSnowfall')).toHaveCount(0);
  await expect(page.locator('#view [data-lx-toggle="snow"]')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#view [data-lx-toggle="skin"]')).toHaveAttribute('aria-pressed', 'true');

  // Leaving: back to Plain, nothing festive left behind.
  await page.locator('#view [data-pack-leave="liftsmas"]').click();
  await expect(page).toHaveTitle('The Church of Iron');
  const prefs = await page.evaluate(() => JSON.parse(localStorage.getItem('lift.prefs')));
  expect(prefs.festive).toBeUndefined();
  expect(prefs.theme).toBeUndefined();
  expect(errors).toEqual([]);
});

test('unwrapping a day adds it to what you follow, and the log button stays', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-05T12:00:00'));
  const errors = await openDemo(page);
  // Already following a routine of your own.
  await page.locator('#view .card [data-start]').first().click();
  const card = page.locator('#view .card.follow');
  await expect(card).toBeVisible();
  const own = await card.locator('.step-row').count();
  await page.locator('#view .lx-invite [data-lx-fold]').click();
  await page.locator('#view .lx-invite [data-lx-open]').click();
  await page.locator('#sheet [data-lx-join]').click();
  await expect(page.locator('#sheet')).not.toHaveAttribute('open');
  await page.locator('#view .lx-day [data-add-today]').click();
  await expect(page.locator('#toast')).toContainText('Added');
  await expect(card.locator('.step-row')).toHaveCount(own + 2);   // day 1: pull-ups and a plank
  await expect(page.locator(LOG_BTN)).toBeVisible();
  await page.locator(LOG_BTN).first().click();
  await expect(page.locator('#exSearch')).toBeVisible();
  expect(errors).toEqual([]);
});

test('"Not this year" puts the invite away, and it is only there in December', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-05T12:00:00'));
  const errors = await openDemo(page);
  await page.locator('#view .lx-invite [data-lx-fold]').click();
  await page.locator('#view .lx-invite [data-lx-no]').click();
  await expect(page.locator('#view .lx-invite')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('#view .hero')).toBeVisible();
  await expect(page.locator('#view .lx-invite')).toHaveCount(0);
  // It can still be started from Seasons.
  await tab(page, 'seasons').click();
  await page.locator('#view [data-packs-toggle]').click();
  await expect(page.locator('#view .pack-card', { hasText: 'Liftsmas' })).toContainText('Start any day');
  expect(errors).toEqual([]);
});

test('no invite outside December', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-20T12:00:00'));
  const errors = await openDemo(page);
  await expect(page.locator('#view .lx-invite')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('Liftsmas folds back to one line, and stays how you left it', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-05T12:00:00'));
  const errors = await openDemo(page);
  const invite = page.locator('#view .lx-invite');
  await invite.locator('[data-lx-fold]').click();
  await expect(invite.locator('[data-lx-open]')).toBeVisible();
  await invite.locator('.lx-less').click();
  await expect(invite).toHaveClass(/lx-small/);
  await expect(invite.locator('[data-lx-open]')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('#view .lx-invite')).toHaveClass(/lx-small/);
  expect(errors).toEqual([]);
});
