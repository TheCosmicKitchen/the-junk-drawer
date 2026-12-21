// Avatars: pick one from a fixed set in Settings (no uploads); it shows on your Settings button and,
// for the crew, next to names in the feed. "Initials" puts it back.
import { test, expect } from '@playwright/test';
import { openDemo } from './helpers.mjs';

test.beforeEach(async ({ page }) => { await page.clock.setFixedTime(new Date('2026-11-18T12:00:00')); });

test('picking an avatar shows it on your button; the crew’s show in the feed', async ({ page }) => {
  const errors = await openDemo(page);
  await page.locator('.tabs a[href="#friends"]').click();
  await expect(page.locator('#view .crew-feed .av-tag').first()).toHaveText('🐻');   // Alex picked the bear
  await page.locator('#menuBtn').click();
  await expect(page.locator('#view [data-avatar]')).toHaveCount(37);   // 36 and "just initials"
  await page.locator('#view [data-avatar="gorilla"]').click();
  await expect(page.locator('#view [data-avatar="gorilla"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#menuBtn .av-me')).toHaveText('🦍');
  await page.locator('#view [data-avatar=""]').click();
  await expect(page.locator('#menuBtn')).not.toHaveClass(/has-av/);
  expect(errors).toEqual([]);
});
