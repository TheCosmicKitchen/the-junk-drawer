// Footnotes (the activity log) against its demo: made-up outings in memory, no network.
import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const GPX = fileURLToPath(new URL('../fixtures/footnotes/loop.gpx', import.meta.url));

async function open(page, hash = '') {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/footnotes/?demo' + hash);
  await expect(page.locator('body.ready')).toBeAttached();
  return errors;
}

test('the logbook lists the demo outings and an outing shows its route and splits', async ({ page }) => {
  const errors = await open(page);
  await expect(page).toHaveTitle('Footnotes');
  await expect(page.locator('.week .strip span')).toHaveCount(7);
  await expect(page.locator('a.outing')).toHaveCount(6);
  await page.locator('a.outing').first().click();
  await expect(page.locator('.hero svg.route polyline')).toHaveCount(1);
  await expect(page.locator('.hero .note')).toContainText('Ends hidden');
  await expect(page.locator('input.name')).toHaveValue('Long one by the lake');
  expect(await page.locator('table.splits tbody tr').count()).toBeGreaterThan(5);
  await expect(page.locator('table.splits tr.top')).toHaveCount(1);
  await expect(page.locator('svg.elev')).toBeVisible();
  await page.locator('.back').click();
  await expect(page.locator('a.outing')).toHaveCount(6);
  expect(errors).toEqual([]);
});

test('bests are found from the outings, all time and this year', async ({ page }) => {
  const errors = await open(page, '#bests');
  const run = page.locator('section.bests.run');
  await expect(run.locator('a.best', { hasText: '5 km' }).locator('b')).toHaveText(/^\d+:\d\d/);
  await expect(run.locator('.best.none span', { hasText: /^Marathon$/ })).toHaveCount(1);
  await expect(page.locator('section.bests.ride a.best', { hasText: 'Longest ride' })).toHaveCount(1);
  await page.getByRole('tab', { name: 'This year' }).click();
  await expect(page.getByRole('tab', { name: 'This year' })).toHaveAttribute('aria-selected', 'true');
  await run.locator('a.best', { hasText: '1 km' }).click();
  await expect(page).toHaveURL(/#o\//);
  await expect(page.locator('.hero')).toBeVisible();
  expect(errors).toEqual([]);
});

test('importing a GPX adds an outing once', async ({ page }) => {
  const errors = await open(page, '#add');
  const input = page.locator('.drop input[type=file]');
  await input.setInputFiles(GPX);
  await expect(page.locator('.results li.ok')).toContainText('Test loop');
  await input.setInputFiles(GPX);
  await expect(page.locator('.results li.same')).toContainText('already here');
  await page.locator('nav.tabs a[href="#logbook"]').click();
  await expect(page.locator('a.outing')).toHaveCount(7);
  await page.locator('a.outing', { hasText: 'Test loop' }).click();
  await expect(page.locator('.nums.big')).toContainText('5:00');   // 3 km in 15 minutes, in km
  expect(errors).toEqual([]);
});

test('a file that is not an activity is turned away politely', async ({ page }) => {
  const errors = await open(page, '#add');
  await page.locator('.drop input[type=file]').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
  await expect(page.locator('.results li.bad')).toContainText('Not a GPX, TCX or FIT file');
  expect(errors).toEqual([]);
});

test('units switch between kilometers and miles; marking a place blanks it out', async ({ page }) => {
  const errors = await open(page, '#settings');
  await page.getByRole('radio', { name: 'Miles' }).click();
  await page.locator('nav.tabs a[href="#logbook"]').click();
  await expect(page.locator('a.outing').first()).toContainText('/mi');
  await page.locator('a.outing').first().click();
  await page.getByRole('button', { name: 'Mark this start as a place' }).click();
  await expect(page.getByRole('button', { name: 'Start is in a marked place' })).toBeDisabled();
  await expect(page.locator('.hero .note')).toContainText('marked places blanked');
  await page.locator('nav.tabs a[href="#settings"]').click();
  await expect(page.locator('.places li')).toContainText('Long one by the lake');
  await page.locator('.places button', { hasText: 'Remove' }).click();
  await expect(page.locator('.places li')).toHaveText('No marked places.');
  expect(errors).toEqual([]);
});
