// The outbox in the app: a set logged with no signal shows at once, waits (even across a reload),
// and saves when the signal comes back; one the database refuses is taken back off the screen.
// The demo's switches: &slow (saving takes 1.5 s), &offline (no signal until __demoOnline), &fail.
import { test, expect } from '@playwright/test';
import { openDemo, openPicker } from './helpers.mjs';

async function logBench(page) {
  await openPicker(page);
  await page.locator('#exSearch').fill('bench press');
  await page.waitForTimeout(250);
  await page.locator('#exResults [data-pick]').first().click();
  await page.locator('#wIn').fill('200');
  await page.locator('#aIn').fill('3');
  await page.locator('#saveBtn').click();
}
const syncLine = page => page.locator('#view .sync-line');

test('no signal: the set shows, waits through a reload, and saves when the signal is back', async ({ page }) => {
  const errors = await openDemo(page, { query: 'slow&offline' });
  await logBench(page);
  await expect(page.locator('#view .ex-card', { hasText: 'Bench Press' })).toBeVisible();
  await expect(syncLine(page)).toContainText('1 set waiting to save', { timeout: 5000 });
  await expect(syncLine(page)).toContainText('No signal');

  // Close and open the app: it's still there, still waiting (kept on the phone).
  await page.reload();
  await expect(page.locator('#view .hero')).toBeVisible();
  await expect(page.locator('#view .ex-card', { hasText: 'Bench Press' })).toBeVisible();
  await expect(syncLine(page)).toContainText('1 set waiting to save');
  expect(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('lift.outbox.demo/') && !k.endsWith('!')).length)).toBe(1);

  await page.evaluate(() => { window.__demoOnline = true; window.dispatchEvent(new Event('online')); });
  await expect(syncLine(page)).toBeHidden({ timeout: 6000 });
  await expect(page.locator('#view .ex-card', { hasText: 'Bench Press' })).toBeVisible();
  expect(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('lift.outbox.demo/') && !k.endsWith('!')).length)).toBe(0);
  expect(errors).toEqual([]);
});

test('a set the database refuses comes back off the screen, with a way to try again', async ({ page }) => {
  const errors = await openDemo(page, { query: 'slow&fail' });
  await logBench(page);
  await expect(page.locator('#view .ex-card', { hasText: 'Bench Press' })).toBeVisible();
  await expect(page.getByText(/Couldn’t save that set/)).toBeVisible({ timeout: 5000 });
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  await expect(page.locator('#view .ex-card', { hasText: 'Bench Press' })).toHaveCount(0);
  await expect(syncLine(page)).toBeHidden();
  expect(errors).toEqual([]);
});

test('deleting a set before it has saved takes it straight back out', async ({ page }) => {
  const errors = await openDemo(page, { query: 'slow&offline' });
  await logBench(page);
  // Once the first try has failed (while it's on its way, a delete would follow it out instead).
  await expect(syncLine(page)).toContainText('No signal', { timeout: 5000 });
  await page.locator('#view .ex-card', { hasText: 'Bench Press' }).locator('.chip[data-edit]').first().click();
  await page.locator('#delBtn').click();
  await expect(page.locator('#view .ex-card', { hasText: 'Bench Press' })).toHaveCount(0);
  await expect(syncLine(page)).toBeHidden();
  expect(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('lift.outbox.demo/') && !k.endsWith('!')).length)).toBe(0);
  expect(errors).toEqual([]);
});

test('opening again draws from the snapshot at once, with a set still waiting laid back on top', async ({ page }) => {
  const errors = await openDemo(page, { query: 'snap&slow&offline' });   // &snap: the demo keeps a snapshot too
  await logBench(page);
  await expect(syncLine(page)).toContainText('No signal', { timeout: 5000 });
  // Going to the background writes the snapshot.
  await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  const snap = await page.evaluate(() => JSON.parse(localStorage.getItem('lift.snap')));
  expect(snap.v).toBe(1);
  expect(snap.data.recent.some(x => x._sync === 'waiting')).toBe(false);
  await page.reload();
  await expect(page.locator('#view .ex-card', { hasText: 'Bench Press' })).toBeVisible();
  await expect(syncLine(page)).toContainText('1 set waiting to save');
  expect(errors).toEqual([]);
});
