// The crew feed on the Log tab: for now everyone is everyone's gym bud, so it shows every shared win
// from the last three weeks, whatever season you're in, newest first, with more on a tap.
import { test, expect } from '@playwright/test';
import { openDemo } from './helpers.mjs';

test.beforeEach(async ({ page }) => { await page.clock.setFixedTime(new Date('2026-11-18T12:00:00')); });

test('the Log tab shows the whole crew’s wins, not just your season’s', async ({ page }) => {
  const errors = await openDemo(page);
  const feed = page.locator('#view #winsBox');
  await expect(feed.locator('h3')).toHaveText('The crew');
  // Your own season (Fall block) is just you; the feed still has Alex's wins.
  await expect(feed.locator('.win-list > li', { hasText: 'Alex' }).first()).toBeVisible();
  await expect(feed.locator('.win-list > li', { hasText: 'You' }).first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('a long feed shows more on a tap', async ({ page }) => {
  const errors = await openDemo(page, { query: 'big=3' });
  const feed = page.locator('#view #winsBox');
  const items = feed.locator('.win-list > li');
  await expect(items).toHaveCount(15);
  await feed.locator('[data-crew-more]').click();
  await expect(page.locator('#view #winsBox .win-list > li')).toHaveCount(30);
  expect(errors).toEqual([]);
});
