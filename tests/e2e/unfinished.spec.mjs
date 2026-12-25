// Unfinished Business: a "starts tomorrow" card on December 23, then a list of eight lifts from your
// own log, one a day to New Year's Eve. Logging the target crosses it off, and what's left waits
// through January.
import { test, expect } from '@playwright/test';
import { openDemo } from './helpers.mjs';

const at = (page, day) => page.clock.setFixedTime(new Date(day + 'T12:00:00'));
const cover = page => page.locator('#view .ub-cover');
const list = page => page.locator('#view .ub-list');
const act = (page, a) => page.locator('#view [data-ub="' + a + '"]');

test('the day before: a look ahead, nothing to join yet', async ({ page }) => {
  await at(page, '2026-12-23');
  const errors = await openDemo(page);
  await expect(cover(page)).toContainText('the first name comes out tomorrow');
  await expect(act(page, 'join')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('only in its days, and not with events switched off', async ({ page }) => {
  await at(page, '2026-12-22');
  const errors = await openDemo(page);
  await expect(cover(page)).toHaveCount(0);
  await at(page, '2026-12-24');
  await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('lift.prefs')); p.features = { holidays: false }; localStorage.setItem('lift.prefs', JSON.stringify(p)); });
  await page.reload();
  await expect(page.locator('#view .hero')).toBeVisible();
  await expect(cover(page)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('"Not this year" puts it away, with an undo', async ({ page }) => {
  await at(page, '2026-12-24');
  const errors = await openDemo(page);
  await act(page, 'no').click();
  await expect(cover(page)).toHaveCount(0);
  await page.locator('#toast button').click();
  await expect(cover(page)).toBeVisible();
  await act(page, 'no').click();
  await page.reload();
  await expect(page.locator('#view .hero')).toBeVisible();
  await expect(cover(page)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('join, go get the first one, and it is stamped once', async ({ page }) => {
  await at(page, '2026-12-24');
  const errors = await openDemo(page);
  await act(page, 'join').click();
  await expect(cover(page)).toHaveCount(0);
  await expect(list(page).locator('header')).toContainText('0 of 8');
  await expect(list(page).locator('.ub-bar')).toHaveCount(7);
  const name = (await list(page).locator('h3').innerText()).replace('🎯 ', '');
  await act(page, 'go').click();
  await expect(page.locator('#sheetTitle')).toHaveText(name);
  await page.locator('#saveBtn').click();
  await expect(page.locator('#sheet .ub-stamp')).toHaveText('Got it');
  await expect(page.locator('#sheet .ub-won li').last()).toContainText('Today');
  await page.locator('#sheet .ub-won [data-close]').click();
  await expect(page.locator('#sheet')).not.toHaveAttribute('open');
  await expect(list(page).locator('.ub-got')).toHaveText(name + 'got it ✓');
  await expect(list(page)).toContainText('The next name comes out tomorrow');
  // Another set later doesn't stamp it again.
  await page.locator('#view [data-ub="fold"]').click();
  await expect(list(page)).toHaveClass(/ub-small/);
  await expect(list(page)).toContainText('1 of 8');
  await page.waitForTimeout(1200);
  await expect(page.locator('#sheet')).not.toHaveAttribute('open');
  expect(errors).toEqual([]);
});

test('joining late: missed names are open, one can be swapped, and the list can be put away', async ({ page }) => {
  await at(page, '2026-12-27');
  const errors = await openDemo(page);
  await act(page, 'join').click();
  await expect(list(page).locator('button.ub-row')).toHaveCount(3);
  await expect(list(page).locator('.ub-bar')).toHaveCount(4);
  // A missed one comes to the top when you tap it.
  const missed = await list(page).locator('button.ub-row b').first().innerText();
  await list(page).locator('button.ub-row').first().click();
  await expect(list(page).locator('h3')).toHaveText('🎯 ' + missed);
  await act(page, 'swap').click();
  await expect(list(page).locator('h3')).not.toHaveText('🎯 ' + missed);
  await act(page, 'away').click();
  await expect(list(page)).toHaveCount(0);
  await page.locator('#toast button').click();
  await expect(list(page)).toBeVisible();
  expect(errors).toEqual([]);
});

test('January: what is left stays until you let it go', async ({ page }) => {
  await at(page, '2026-12-31');
  const errors = await openDemo(page);
  await act(page, 'join').click();
  await expect(list(page).locator('.ub-bar')).toHaveCount(0);
  await page.clock.setFixedTime(new Date('2027-01-01T12:00:00'));
  await page.evaluate(() => { location.hash = '#library'; });
  await expect(list(page)).toHaveCount(0);
  await page.evaluate(() => { location.hash = '#log'; });
  await expect(list(page)).toContainText('Still at large');
  await expect(list(page).locator('button.ub-row')).toHaveCount(8);
  await act(page, 'away').click();
  await expect(list(page)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('a list saved before the targets changed is put right, lift for lift', async ({ page }) => {
  await at(page, '2026-12-31');
  const errors = await openDemo(page);
  await act(page, 'join').click();
  const rows = () => list(page).locator('h3, .ub-amt, button.ub-row').allInnerTexts(), before = await rows();
  await page.evaluate(() => {
    const p = JSON.parse(localStorage.getItem('lift.prefs'));
    delete p.ub.v; p.ub.run = 'joined-before'; p.ub.list.forEach(x => { x.due = 'a set of 99'; });
    localStorage.setItem('lift.prefs', JSON.stringify(p));
  });
  await page.reload();
  await expect(act(page, 'join')).toBeVisible();
  await page.evaluate(() => { const real = crypto.randomUUID.bind(crypto); crypto.randomUUID = () => { crypto.randomUUID = real; return 'joined-before'; }; });   // the demo forgets you joined on a reload
  await act(page, 'join').click();
  await expect(list(page)).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('lift.prefs')).ub.run)).toBe('joined-before');
  expect(await rows()).toEqual(before);
  expect(errors).toEqual([]);
});
