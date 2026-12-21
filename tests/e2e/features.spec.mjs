// Settings → What you see: "Just logging" hides the extras everywhere, "The fun stuff" brings them back,
// and the choice is kept through a reload.
import { test, expect } from '@playwright/test';
import { openDemo } from './helpers.mjs';

test.beforeEach(async ({ page }) => { await page.clock.setFixedTime(new Date('2026-11-18T12:00:00')); });

test('Just logging hides Friends, the challenges and Seasons; The fun stuff brings them back', async ({ page }) => {
  const errors = await openDemo(page, { prefs: { themeHint: 1 } });
  const seasonsTab = page.locator('.tabs a[href="#seasons"]'), friendsTab = page.locator('.tabs a[href="#friends"]');
  const go = name => page.locator('.tabs a[href="#' + name + '"]').click();
  // Today is the logger only: the crew, last week and the challenges live elsewhere.
  await expect(page.locator('#view .crew-feed, #view .quests, #view .weekly')).toHaveCount(0);
  await expect(seasonsTab).toBeVisible();
  await go('friends');
  await expect(page.locator('#view .crew-feed')).toHaveCount(1);
  await go('progress');
  await expect(page.locator('#view .weekly')).toHaveCount(1);
  await expect(page.locator('#view .quests')).toHaveCount(1);

  await page.locator('#menuBtn').click();
  await expect(page.locator('#view .settings')).toBeVisible();
  await page.locator('#view [data-preset="plain"]').click();
  await expect(page.locator('#view [data-preset="plain"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#view [data-feature="feed"]')).toHaveAttribute('aria-pressed', 'false');
  await expect(seasonsTab).toBeHidden();
  await expect(friendsTab).toBeHidden();

  await go('progress');
  await expect(page.locator('#view .quests')).toHaveCount(0);
  await expect(page.locator('#view .weekly')).toHaveCount(0);
  await page.reload();
  await expect(friendsTab).toBeHidden();
  await expect(seasonsTab).toBeHidden();

  // One switch back on: just that comes back.
  await page.locator('#menuBtn').click();
  await page.locator('#view [data-feature="feed"]').click();
  await expect(page.locator('#view [data-preset="plain"]')).toHaveAttribute('aria-pressed', 'false');
  await go('friends');
  await expect(page.locator('#view .crew-feed')).toHaveCount(1);
  await go('progress');
  await expect(page.locator('#view .quests')).toHaveCount(0);

  await page.locator('#menuBtn').click();
  await page.locator('#view [data-preset="fun"]').click();
  await expect(seasonsTab).toBeVisible();
  await go('progress');
  await expect(page.locator('#view .quests')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('with PR celebrations off, no set wears a crown', async ({ page }) => {
  await openDemo(page, { prefs: { themeHint: 1, features: { prs: false } } });
  await page.locator('.tabs a[href="#history"]').click();
  await expect(page.locator('#view .cal-card button.pr')).toHaveCount(0);
});
