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

// The map: asked for once, drawn with the vendored Leaflet. Tiles never leave the test: a blank
// image stands in for OpenStreetMap.
const BLANK_PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=', 'base64');

test('the map shows only when asked, with its attribution, and asks first', async ({ page }) => {
  const tiles = [];
  await page.route('https://tile.openstreetmap.org/**', r => { tiles.push(r.request().url()); return r.fulfill({ contentType: 'image/png', body: BLANK_PNG }); });
  const errors = await open(page);
  await page.locator('a.outing').first().click();
  await expect(page.locator('.leaflet-container')).toHaveCount(0);
  expect(tiles).toEqual([]);
  await page.getByRole('button', { name: 'Show map' }).click();
  await expect(page.locator('.ask')).toBeVisible();
  await page.getByRole('button', { name: 'Not now' }).click();
  await expect(page.locator('.ask')).toBeHidden();
  expect(tiles).toEqual([]);
  await page.getByRole('button', { name: 'Show map' }).click();
  await page.getByRole('button', { name: 'Show the map' }).click();
  await expect(page.locator('.leaflet-container')).toBeVisible();
  await expect(page.locator('.leaflet-control-attribution')).toContainText('OpenStreetMap');
  await expect(page.locator('.leaflet-overlay-pane path')).toHaveCount(3);   // the route and two end dots
  const line = await page.locator('.leaflet-overlay-pane path').first().boundingBox();
  expect(line.width).toBeGreaterThan(60);   // drawn across the map, not squashed
  await expect.poll(() => tiles.length).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Hide map' }).click();
  await expect(page.locator('.leaflet-container')).toHaveCount(0);
  // asked once: the next outing's map comes straight away
  await page.locator('.back').click();
  await page.locator('a.outing').nth(1).click();
  await page.getByRole('button', { name: 'Show map' }).click();
  await expect(page.locator('.ask')).toBeHidden();
  await expect(page.locator('.leaflet-container')).toBeVisible();
  expect(errors).toEqual([]);
});

test('export everything makes a zip of GPX files and settings that Add reads straight back', async ({ page }) => {
  const { unpack } = await import('../../footnotes/core/unpack.js');
  const { readFile } = await import('node:fs/promises');
  const errors = await open(page, '#settings');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export everything' }).click()]);
  expect(download.suggestedFilename()).toMatch(/^footnotes-export-\d{4}-\d\d-\d\d\.zip$/);
  const path = await download.path();
  const bytes = new Uint8Array(await readFile(path));
  const files = await unpack('export.zip', bytes);
  expect(files.filter(f => f.name.endsWith('.gpx'))).toHaveLength(6);
  expect(files.map(f => f.name)).toContain('outings.json');

  await page.locator('nav.tabs a[href="#add"]').click();
  await page.locator('.drop input[type=file]').setInputFiles({ name: 'export.zip', mimeType: 'application/zip', buffer: Buffer.from(bytes) });
  await expect(page.locator('.results li.same')).toHaveCount(6);   // the demo already has them all
  await expect(page.locator('.results li.ok')).toContainText('settings brought over');
  expect(errors).toEqual([]);
});
