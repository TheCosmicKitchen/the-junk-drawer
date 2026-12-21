// Crew feed pips: plain squares, except lifts added through a Liftsmas gift, which are presents
// (gold for a PR). The styles live in core/pips.js.
import { test, expect } from '@playwright/test';
import { openDemo } from './helpers.mjs';

test('only the lifts Alex added through Liftsmas are presents; the rest stay squares', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-11T12:00:00'));
  const errors = await openDemo(page);
  await page.locator('.tabs a[href="#friends"]').click();
  const grid = page.locator('.ws-grid', { has: page.locator('.pip-present') }).first();
  await expect(grid).toBeVisible();
  await expect(grid.locator('.pip-present')).toHaveCount(2);
  await expect(grid.locator('.pip-square')).toHaveCount(3);
  await expect(grid.locator('.pip-present i.pr').first()).toBeVisible();   // a PR in a gift: a gold present
  expect(errors).toEqual([]);
});

test('outside December nothing is a present', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-06-15T12:00:00'));
  const errors = await openDemo(page);
  await page.locator('.tabs a[href="#friends"]').click();
  await expect(page.locator('.ws-grid .pip-square').first()).toBeVisible();
  await expect(page.locator('.pip-present')).toHaveCount(0);
  expect(errors).toEqual([]);
});
