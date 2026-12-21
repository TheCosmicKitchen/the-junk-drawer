// The crew feed on the Friends tab: for now everyone is everyone's gym bud, so it shows every shared win
// from the last three weeks, whatever season you're in, newest first, with more on a tap.
import { test, expect } from '@playwright/test';
import { openDemo } from './helpers.mjs';

test.beforeEach(async ({ page }) => { await page.clock.setFixedTime(new Date('2026-11-18T12:00:00')); });

test('Friends shows the whole crew’s wins, not just your season’s', async ({ page }) => {
  const errors = await openDemo(page);
  await page.locator('.tabs a[href="#friends"]').click();
  const feed = page.locator('#view #winsBox');
  await expect(feed.locator('h3')).toHaveText('The crew');
  // Your own season (Fall block) is just you; the feed still has Alex's wins.
  await expect(feed.locator('.win-list > li', { hasText: 'Alex' }).first()).toBeVisible();
  await expect(feed.locator('.win-list > li', { hasText: 'You' }).first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('a long feed shows more on a tap', async ({ page }) => {
  const errors = await openDemo(page, { query: 'big=3' });
  await page.locator('.tabs a[href="#friends"]').click();
  const feed = page.locator('#view #winsBox');
  const items = feed.locator('.win-list > li');
  await expect(items).toHaveCount(15);
  await feed.locator('[data-crew-more]').click();
  await expect(page.locator('#view #winsBox .win-list > li')).toHaveCount(30);
  expect(errors).toEqual([]);
});

test('a workout starts as one line with a grid of its sets; a tap opens it, and Settings can open them all', async ({ page }) => {
  const errors = await openDemo(page);
  await page.locator('.tabs a[href="#friends"]').click();
  const feed = page.locator('#view #winsBox');
  const first = feed.locator('.win-session').first();
  await expect(first).toHaveClass(/ws-small/);
  await expect(first.locator('.ws-grid i').first()).toBeVisible();
  await expect(first.locator('.ws-grid i.pr')).not.toHaveCount(0);   // the demo's latest workout has PRs
  await first.locator('.ws-sum').click();
  await expect(feed.locator('.win-session').first().locator('.ws-lifts')).toBeVisible();
  await feed.locator('.win-session').first().locator('.ws-less').click();
  await expect(feed.locator('.win-session').first()).toHaveClass(/ws-small/);
  // Settings → Crew feed → Full: every workout opens, and it sticks.
  await page.locator('#menuBtn').click();
  await page.locator('#view [data-pref-feed="full"]').click();
  await page.locator('.tabs a[href="#friends"]').click();
  await expect(feed.locator('.ws-small')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('#view #winsBox .win-session').first().locator('.ws-lifts')).toBeVisible();
  expect(errors).toEqual([]);
});

test('on a phone, the bar shows the tab’s own title and its buttons', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the desktop bar is unchanged');
  const errors = await openDemo(page);
  await expect(page.locator('#pageTitle')).toHaveText('Today');
  await page.locator('nav.tabs a[href="#routines"]').click();
  await expect(page.locator('#pageTitle')).toHaveText('Routines');
  const add = page.locator('#view [data-new-any]');
  const bar = await page.locator('header.top').boundingBox(), box = await add.boundingBox();
  expect(box.y).toBeGreaterThanOrEqual(bar.y);
  expect(box.y + box.height).toBeLessThanOrEqual(bar.y + bar.height);
  await add.click();
  await expect(page.locator('#sheet')).toHaveAttribute('open');
  expect(errors).toEqual([]);
});
