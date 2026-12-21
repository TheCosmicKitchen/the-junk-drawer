// Logging a set: the picker, last time, the log button, and the set showing up on the Log tab.
import { test, expect } from '@playwright/test';
import { openDemo, openPicker, tab } from './helpers.mjs';

test('the picker lists results right under the filters, with cardio behind a switch', async ({ page }) => {
  await openDemo(page);
  await openPicker(page);
  const first = page.locator('#exResults li').first();
  await expect(first).toBeVisible();
  const chips = await page.locator('#pkFilters').boundingBox(), row = await first.boundingBox();
  expect(row.y - (chips.y + chips.height), 'first result sits right under the chips').toBeLessThan(30);
  await expect(page.locator('.cardio-pick')).toHaveCount(0);

  await page.locator('[data-pk-kind="c"]').click();
  await expect(page.locator('#pkFilters')).toBeHidden();
  await expect(page.locator('#exSearch')).toHaveAttribute('placeholder', 'Search cardio');
  await expect(page.locator('#exResults [data-cardio-new]').first()).toBeVisible();
  await page.locator('[data-pk-kind="w"]').click();
  await expect(page.locator('#exResults [data-pick]').first()).toBeVisible();
});

test('search finds a lift by name and by part of a name', async ({ page }) => {
  await openDemo(page);
  await openPicker(page);
  await page.locator('#exSearch').fill('bench');
  await expect(page.locator('#exResults [data-pick]').first()).toContainText('Bench Press');
  await page.locator('#exSearch').fill('zzzz-nothing');
  await expect(page.locator('#resTitle')).toHaveText('No matches');
});

test('opening a lift fills in last time straight away, and logging puts the set on the Log tab', async ({ page }) => {
  const errors = await openDemo(page);
  await openPicker(page);
  await page.locator('#exSearch').fill('bench press');
  await expect(page.locator('#exResults [data-pick]').first()).toContainText('Bench Press');
  await page.locator('#exResults [data-pick]').first().click();
  await expect(page.locator('#sheetTitle')).toHaveText('Bench Press');
  // Last time comes from what's already on the phone: no "Looking up" wait.
  await expect(page.locator('#lastLine')).toContainText('Last time');
  await expect(page.locator('#wIn')).not.toHaveValue('');

  await page.locator('#wIn').fill('200');
  await page.locator('#aIn').fill('3');
  await page.locator('#nIn').fill('1');
  await expect(page.locator('#saveBtn')).toHaveText(/Log 3 reps @ 200 lb/);
  await page.locator('#saveBtn').click();
  // Logged: back to today, with the set counted.
  await expect(page.locator('#sheet')).not.toHaveAttribute('open', '');
  await expect(page.locator('#view .hero')).toContainText('600');   // 200 × 3 lb moved today
  await expect(page.locator('#view')).toContainText('Bench Press');
  // The rest timer is switched off for now: no rest row under the logger or on today.
  await expect(page.locator('.rest-pick, .rest-card')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('picking a lift straight after typing does not throw', async ({ page }) => {
  // Search waits 120 ms after the last key. A quick tap (easy with reduced motion) used to open the
  // lift first, then the late search tried to redraw a picker that was gone.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors = await openDemo(page);
  await openPicker(page);
  await page.locator('#exSearch').fill('bench');
  await page.locator('#exResults [data-pick]').first().click();
  await expect(page.locator('#lastLine')).toBeVisible();
  await page.waitForTimeout(300);   // past the search delay
  expect(errors).toEqual([]);
});

test('a hold logs a time, not reps', async ({ page }) => {
  await openDemo(page);
  await openPicker(page);
  await page.locator('#exSearch').fill('plank');
  await expect(page.locator('#exResults [data-pick]').first()).toContainText('Plank');
  await page.locator('#exResults [data-pick]').first().click();
  await expect(page.locator('.trio')).toContainText('Time');
  await page.locator('#aIn').fill('1:15');
  await expect(page.locator('#saveBtn')).toContainText('1:15');
});

test('on a phone, Log a set is a round button in the bottom-right corner', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'desktop has the sidebar button');
  await openDemo(page);
  const box = await page.locator('#fab').boundingBox(), vw = page.viewportSize().width;
  expect(Math.abs(box.width - box.height)).toBeLessThan(2);
  expect(box.width).toBeLessThan(80);
  expect(vw - (box.x + box.width)).toBeLessThan(40);   // hugging the right edge
  expect(box.x).toBeGreaterThan(vw / 2);
  await expect(page.locator('#fab')).toHaveAccessibleName('Log a set');
});

test('editing a set works its PR out again: up to a PR gets the crown, back down loses it', async ({ page }) => {
  // What happened with a new lift logged 3 × 20 and two edited to 30: the crown stayed on the 20.
  const errors = await openDemo(page);
  for (let i = 0; i < 3; i++) {
    await openPicker(page);
    await page.locator('#exSearch').fill('lateral raise');
    await page.waitForTimeout(250);
    await page.locator('#exResults [data-pick]').first().click();
    await page.locator('#wIn').fill('20');
    await page.locator('#aIn').fill('12');
    await page.locator('#saveBtn').click();
  }
  const card = page.locator('#view .ex-card', { hasText: 'Lateral Raise' });
  const chips = card.locator('.chip[data-edit]'), crowned = card.locator('.chip[data-edit].pr');
  await expect(chips).toHaveCount(3);
  await expect(crowned).toHaveCount(1);   // a first time on a lift: only the first of equal sets

  await chips.last().click();
  await page.locator('#wIn').fill('30');
  await page.locator('#saveBtn').click();
  await expect(crowned).toHaveCount(1);
  await expect(crowned).toContainText('30 × 12');   // the 30 is the PR now, not the 20
  await expect(crowned).toHaveAttribute('aria-label', /a PR$/);   // said, not just a gold ring

  await card.locator('.chip[data-edit]', { hasText: '30 × 12' }).click();
  await page.locator('#wIn').fill('20');
  await page.locator('#saveBtn').click();
  await expect(card.locator('.chip[data-edit]', { hasText: '30 × 12' })).toHaveCount(0);
  await expect(crowned).toHaveCount(1);
  await expect(crowned).toContainText('20 × 12');
  expect(errors).toEqual([]);
});

test('a light set gets no gold ring; a new best does', async ({ page }) => {
  const errors = await openDemo(page);
  await openPicker(page);
  await page.locator('#exSearch').fill('bench press');
  await page.waitForTimeout(250);
  await page.locator('#exResults [data-pick]').first().click();
  await page.locator('#wIn').fill('100');
  await page.locator('#aIn').fill('5');
  await page.locator('#saveBtn').click();
  const card = page.locator('#view .ex-card', { hasText: 'Bench Press' });
  await expect(card.locator('.chip[data-edit]')).toHaveCount(1);
  await expect(card.locator('.chip.pr')).toHaveCount(0);   // a light set: the old best stands
  await openPicker(page);
  await page.locator('#exSearch').fill('bench press');
  await page.waitForTimeout(250);
  await page.locator('#exResults [data-pick]').first().click();
  await page.locator('#wIn').fill('999');
  await page.locator('#aIn').fill('5');
  await page.locator('#saveBtn').click();
  // Far over your best: asked once, logged on the second tap.
  await expect(page.locator('#formErr')).toContainText('A typo?');
  await expect(page.locator('#saveBtn')).toHaveText('Log it anyway');
  await page.locator('#saveBtn').click();
  await expect(card.locator('.chip.pr')).toHaveCount(1);
  await expect(card.locator('.chip.pr')).toContainText('999 × 5');
  expect(errors).toEqual([]);
});

test('a PR logged a moment ago shows in the recap and on its line of the card', async ({ page }) => {
  const errors = await openDemo(page);
  await openPicker(page);
  await page.locator('#exSearch').fill('lateral raise');
  await page.waitForTimeout(250);
  await page.locator('#exResults [data-pick]', { hasText: 'Lateral Raise' }).first().click();
  await page.locator('#wIn').fill('25');
  await page.locator('#aIn').fill('12');
  await page.locator('#saveBtn').click();
  // Once you're lifting, the day's numbers are one line.
  await expect(page.locator('#view .hero.compact')).toBeVisible();
  await page.locator('#view [data-recap]').first().click();
  await expect(page.locator('#sheet .recap-prs')).toContainText('Lateral Raise');
  await page.locator('#recapFinish').click();
  await tab(page, 'history').click();
  await expect(page.locator('.cal-cards .ws-lifts li.pr')).toContainText('Lateral Raise');
  expect(errors).toEqual([]);
});

test('one tap on a routine step logs a set, weighted or bodyweight', async ({ page }) => {
  const errors = await openDemo(page);
  await page.locator('#view [data-start]').first().click();
  const quick = page.locator('#view [data-quick-item]');
  await expect(quick.first()).toBeVisible();
  // The first ✓ on the page: a weighted step with history, logged at its suggested weight.
  const label = await quick.first().getAttribute('aria-label');
  expect(label).toMatch(/ at \d/);
  await quick.first().click();
  await expect(page.locator('#sheet')).not.toHaveClass(/open/);
  await expect(page.locator('#view .ex-card')).toHaveCount(1);
  // A bodyweight step (0 added is right): logs straight away too.
  const bw = page.locator('#view [data-quick-item][aria-label$="bodyweight"]').first();
  if (await bw.count()) {
    await bw.click();
    await expect(page.locator('#view .ex-card')).toHaveCount(2);
  }
  expect(errors).toEqual([]);
});

test('search results never change under a finger: the redraw waits until you let go', async ({ page }) => {
  const errors = await openDemo(page);
  await openPicker(page);
  const first = page.locator('#exResults [data-pick]').first();
  const before = await first.getAttribute('data-pick');
  // Type, and touch the list before the search lands (it waits 120 ms for a pause in typing).
  await page.locator('#exSearch').fill('curl');
  await page.locator('#exResults').dispatchEvent('pointerdown');
  await page.waitForTimeout(400);
  await expect(first).toHaveAttribute('data-pick', before);
  // Let go without picking: now the search shows.
  await page.locator('#exResults').dispatchEvent('pointerup');
  await expect(first).toContainText(/curl/i);
  expect(errors).toEqual([]);
});
