// Phones: pull a sheet down to close it; a short pull springs back; full-screen pages don't drag.
import { test, expect } from '@playwright/test';
import { openDemo, openPicker } from './helpers.mjs';

test.beforeEach(({}, info) => test.skip(info.project.name !== 'phone', 'wide screens use centred dialogs'));

// A finger from (x, y) down by dy over `ms`, in steps, through the browser's touch input.
async function pull(page, x, y, dy, ms = 200) {
  const cdp = await page.context().newCDPSession(page);
  const at = yy => [{ x, y: yy, id: 1 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(y) });
  const steps = 10;
  for (let i = 1; i <= steps; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(y + dy * i / steps) }); await page.waitForTimeout(ms / steps); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

test('pulling a sheet down closes it; a short pull springs back', async ({ page }) => {
  const errors = await openDemo(page);
  await openPicker(page);
  const box = await page.locator('#sheet .sheet-head').boundingBox();
  await pull(page, box.x + 40, box.y + 10, 30, 400);   // short and slow
  await expect(page.locator('#sheet')).toHaveAttribute('open', '');
  await expect(page.locator('#sheet .sheet')).not.toHaveAttribute('style', /translateY\(\d/);
  await pull(page, box.x + 40, box.y + 10, 260);
  await expect(page.locator('#sheet')).not.toHaveAttribute('open', '');
  // It opens again in place, not still pulled down.
  await openPicker(page);
  await expect(page.locator('#sheet .sheet')).not.toHaveAttribute('style', /translateY\(\d/);
  expect(errors).toEqual([]);
});

test('a pull on scrolled content scrolls it instead of closing', async ({ page }) => {
  const errors = await openDemo(page);
  await openPicker(page);
  const body = page.locator('#sheet .sheet-body');
  await body.evaluate(el => { el.scrollTop = 200; });
  const box = await body.boundingBox();
  await pull(page, box.x + 40, box.y + 200, 200);
  await expect(page.locator('#sheet')).toHaveAttribute('open', '');
  expect(errors).toEqual([]);
});
