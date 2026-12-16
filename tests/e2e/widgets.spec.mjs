// Widgets: opt-in extras from Settings → Widgets. The first is Kintoremon, a pet lizard who hatches
// from an egg once you log a few sets. Its rules (growing, moods, devolving) are in tests/unit/pet.test.mjs.
import { test, expect } from '@playwright/test';
import { openDemo, openPicker } from './helpers.mjs';

const petCard = page => page.locator('#view .pet-card');
const petSwitch = page => page.locator('#view [data-widget-toggle="pet"]');
async function settings(page) {
  await page.locator('#menuBtn').click();
  await expect(petSwitch(page)).toBeVisible();
}
async function leaveSettings(page) {
  await page.locator('.tabs a[href="#log"]').click();
  await expect(page.locator('#view .settings')).toHaveCount(0);
}
async function closeSheet(page) {
  await page.locator('#sheet [data-close]').first().click();
  await expect(page.locator('#sheet')).not.toHaveAttribute('open', '');
}

test('widgets are off until switched on; Kintoremon hatches from a few sets, keeps its name, and stays through a reload', async ({ page }) => {
  const errors = await openDemo(page);
  await expect(petCard(page)).toHaveCount(0);

  await settings(page);
  await expect(petSwitch(page)).toHaveAttribute('aria-pressed', 'false');
  await petSwitch(page).click();
  await expect(petSwitch(page)).toHaveAttribute('aria-pressed', 'true');
  await leaveSettings(page);
  await expect(petCard(page)).toContainText('Iggy');
  await expect(petCard(page)).toContainText('Egg');
  await expect(petCard(page).locator('svg')).toHaveAttribute('aria-label', /Iggy, egg/);

  // Five sets of bench: enough to hatch it.
  await openPicker(page);
  await page.locator('#exSearch').fill('bench press');
  await page.waitForTimeout(250);   // the search runs 120 ms after typing stops
  await page.locator('#exResults [data-pick]').first().click();
  await page.locator('#nIn').fill('5');
  await page.locator('#saveBtn').click();
  await expect(page.locator('#sheet')).not.toHaveAttribute('open', '');
  await expect(petCard(page).locator('.pet-stage')).toContainText('Hatchling');
  await expect(petCard(page)).toContainText('full and happy: 5 sets');
  // Right under today's card, so you see it react as you log.
  await expect(page.locator('#view .hero + .pet-card')).toHaveCount(1);

  // Finish: the recap says what it ate, and that it hatched.
  await page.locator('#view [data-recap]').first().click();
  await expect(page.locator('#sheet .pet-recap')).toContainText(/Iggy ate 5 sets.*Iggy hatched!/);
  await closeSheet(page);

  // Renamed from his page.
  await petCard(page).getByRole('button', { name: /Hats/ }).click();
  page.once('dialog', d => d.accept('Gains'));
  await page.locator('#sheet [data-pet-rename]').click();
  await expect(page.locator('#sheetTitle')).toHaveText('Gains');
  await closeSheet(page);
  await expect(petCard(page).locator('#petName')).toHaveText('Gains');

  await page.reload();
  await expect(page.locator('#view .hero')).toBeVisible();
  await expect(petCard(page).locator('#petName')).toHaveText('Gains');

  // Off hides it; on again brings the same pet back.
  await settings(page);
  await petSwitch(page).click();
  await leaveSettings(page);
  await expect(petCard(page)).toHaveCount(0);
  await settings(page);
  await petSwitch(page).click();
  await leaveSettings(page);
  await expect(petCard(page).locator('#petName')).toHaveText('Gains');
  expect(errors).toEqual([]);
});

test('Kintoremon draws in another theme too', async ({ page }) => {
  const errors = await openDemo(page, { prefs: { themeHint: 1, theme: 'arcade', widgets: { pet: true } } });
  await expect(page.locator('html')).toHaveAttribute('data-skin', 'arcade');
  await expect(petCard(page)).toContainText('Iggy');
  await expect(petCard(page).locator('svg')).toBeVisible();
  expect(errors).toEqual([]);
});

test('hats: earned ones can be worn and show on the card after a reload; locked ones say how to earn them', async ({ page }) => {
  const errors = await openDemo(page, { prefs: { themeHint: 1, widgets: { pet: true } } });
  // The demo lifter's history has already earned some (the 100K Club, a 4-week streak...).
  await expect(petCard(page).getByRole('button', { name: /Hats/ })).toContainText('new');
  await petCard(page).getByRole('button', { name: /Hats/ }).click();
  await expect(page.locator('#sheetTitle')).toHaveText('Iggy');
  const viking = page.locator('#sheet .hat-tile[data-hat="viking"]'), halo = page.locator('#sheet .hat-tile[data-hat="halo"]');
  await expect(viking).toBeEnabled();
  await expect(halo).toBeDisabled();
  await expect(halo).toContainText('Lift 12 weeks in a row');
  await viking.click();
  await expect(page.locator('#sheet .hat-tile[data-hat="viking"]')).toHaveAttribute('aria-pressed', 'true');
  await closeSheet(page);
  await expect(petCard(page).locator('svg')).toHaveAttribute('aria-label', /wearing a viking helmet/);

  await page.reload();
  await expect(page.locator('#view .hero')).toBeVisible();
  await expect(petCard(page).locator('svg')).toHaveAttribute('aria-label', /wearing a viking helmet/);
  await expect(petCard(page).getByRole('button', { name: /Hats/ })).toContainText('new');   // earned today
  expect(errors).toEqual([]);
});

test('branches: before 1,000 XP the forms after Gecko are a surprise', async ({ page }) => {
  const errors = await openDemo(page, { prefs: { themeHint: 1, widgets: { pet: true } } });
  await petCard(page).getByRole('button', { name: /Hats/ }).click();
  await expect(page.locator('#sheet .pet-step.secret')).toHaveCount(3);
  await expect(page.locator('#sheet .pet-page')).toContainText('he branches by what you’ve trained');
  expect(errors).toEqual([]);
});

test('branches: one who crossed 1,000 XP on leg day is a Basilisk, on the card and the page', async ({ page }) => {
  const day = n => new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' });
  const pet = { hatched: day(-60), name: 'Iggy', checkpoint: { day: day(-1), xp: 1300, last: day(-1), branch: 'legs' } };
  const errors = await openDemo(page, { prefs: { themeHint: 1, widgets: { pet: true }, widgetData: { pet } } });
  await expect(petCard(page).locator('.pet-stage')).toContainText('Basilisk · next: Stomp basilisk');
  await expect(petCard(page).locator('svg')).toHaveClass(/line-legs/);
  await petCard(page).getByRole('button', { name: /Hats/ }).click();
  await expect(page.locator('#sheet .pet-step.secret')).toHaveCount(0);
  await expect(page.locator('#sheet .pet-step.now')).toContainText('Basilisk');
  await expect(page.locator('#sheet .pet-lines li.now')).toContainText('Basilisk → Stomp basilisk → Wyvern');
  await expect(page.locator('#sheet .pet-page')).toContainText('All that leg work made Iggy a Basilisk');
  expect(errors).toEqual([]);
});

test('treats: none before a workout; after one, feeding adds XP and the page says what he had', async ({ page }) => {
  const day = n => new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' });
  const pet = { hatched: day(-60), name: 'Iggy', checkpoint: { day: day(-1), xp: 1300, last: day(-1), branch: 'push' },
    treats: { since: day(0), seen: {}, got: [{ kind: 'golden', day: day(-3) }], eaten: [] } };   // started today: the demo's history is the starting line
  const errors = await openDemo(page, { prefs: { themeHint: 1, widgets: { pet: true }, widgetData: { pet } } });
  await petCard(page).getByRole('button', { name: /Hats/ }).click();
  const golden = page.locator('#sheet .treat-tile[data-treat="golden"]');
  await expect(golden).toBeDisabled();
  await expect(golden).toContainText('After a workout today');
  await closeSheet(page);

  await openPicker(page);
  await page.locator('#exSearch').fill('bench press');
  await page.waitForTimeout(250);
  await page.locator('#exResults [data-pick]').first().click();
  await page.locator('#saveBtn').click();
  await expect(page.locator('#sheet')).not.toHaveAttribute('open', '');

  await petCard(page).getByRole('button', { name: /Hats/ }).click();
  const xp = async () => Number((await page.locator('#sheet .pet-hero small').textContent()).match(/^([\d,]+) XP/)[1].replace(/,/g, ''));
  const before = await xp();
  await expect(golden).toBeEnabled();
  await golden.click();
  await expect(page.locator('#sheet .pet-dessert')).toContainText('Dessert today: a Golden cricket');
  expect(await xp()).toBe(before + 60);
  await expect(page.locator('#sheet .treat-tile[data-treat="golden"]')).toBeDisabled();   // that was the only one
  await expect(page.locator('#sheet .treat-tile[data-treat="golden"]')).toContainText('Hit a season goal');
  expect(errors).toEqual([]);
});
