// The weight a routine step suggests, and what ✓ saves with it, through the real screens. The rules
// themselves are in tests/unit/suggest.test.mjs. Runs on the demo and on fake-server.mjs.
import { test, expect } from '@playwright/test';
import { fakeServer, openApp, ME } from './fake-server.mjs';

test.setTimeout(45000);
// Days back from the page's today, which can differ from this machine's (timezoneId in playwright.config.mjs).
const ago = n => {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' });
  return new Date(Date.parse(today) - n * 864e5).toISOString().slice(0, 10);
};

test('✓ on a bodyweight lift counts your bodyweight, like the logger does', async ({ page }) => {
  await page.goto('/lift/?demo#routines');
  await page.locator('[data-start="t-push"]').first().click();
  const dips = page.locator('.step-row').filter({ hasText: 'Dip' });
  await expect(dips).toHaveCount(1);
  await dips.locator('[data-quick-item]').click();
  await expect(page.locator('#view .chip[data-edit]')).toHaveText([/^BW × 10/]);
  await expect(page.locator('#view .hero')).toContainText('1,810 lb');   // 10 reps of the demo's last weigh-in, 181
});

test('one set logged in kg doesn’t change what you weigh, and a step carries on at the weight you used', async ({ page }) => {
  await page.goto('/lift/?demo#routines');
  await page.locator('[data-start="t-push"]').first().click();
  const row = name => page.locator('.step-row').filter({ hasText: name });
  await row('Bench Press').locator('[data-follow-item]').click();
  await page.locator('#moreBox summary').click();
  await page.locator('[data-unit="kg"]').click();
  await page.locator('#wIn').fill('50');
  await page.locator('#nIn').fill('1');
  await page.locator('#saveBtn').click();
  if (await page.locator('dialog[open] [data-close]').count()) await page.locator('dialog[open] [data-close]').first().click();
  await expect(row('Bench Press')).toContainText('50 kg');
  await row('Bench Press').locator('[data-quick-item]').click();
  await expect(page.locator('#view .chip[data-edit]').filter({ hasText: /^50( kg)? ×/ })).toHaveCount(2);
  await row('Dip').locator('[data-quick-item]').click();
  await expect(page.locator('#view .hero')).toContainText('1,810 lb');
});

// Signed in, with a routine of one 3 × 5 on the bench and the sets given.
async function withRoutine(browser, { recent = [], old = [], days, bests = [], mode = 'progress', value = 5 }) {
  const db = fakeServer(), at = '2026-01-01T00:00:00Z';
  const set = ([back, weight, reps], i) => ({ id: 'old' + back + '-' + i, exercise_id: 'e1', performed_on: ago(back), logged_at: ago(back) + 'T10:0' + (i % 10) + ':00Z', date_only: false, weight, reps, duration_s: null, distance_m: null, rpe: null, unit: 'lb', count_bodyweight: false, bodyweight: null, is_warmup: false, notes: null, import_batch_id: null, deleted_at: null, who: ME });
  db.sets.push(...recent.map(set));
  db.tables = {
    lift_templates: [{ id: 't1', name: 'Bench day', notes: '', is_shared: false, kind: 'workout', created_by: ME, updated_at: at }],
    lift_template_items: [{ id: 'i1', template_id: 't1', exercise_id: 'e1', block_id: null, position: 1, sets: 3, reps: 5, duration_s: null, distance_m: null, load_mode: mode, load_value: value, unit: 'lb', rest_s: null, note: null, with_next: false }],
    last_days_before: old.map(set),
    lift_bests: bests.map(([back, heaviest, reps]) => ({ exercise_id: 'e1', unit: 'lb', reps, heaviest, first_lifted_on: ago(back) })),
    lift_days: days.map(b => ({ performed_on: ago(b), sets: 3, exercises: 1, volume_lb: 1000, volume_kg: 0 })),
  };
  const { ctx, page } = await openApp(browser, db);
  await expect(page.locator('#view .hero')).toBeVisible();
  await page.evaluate(() => { location.hash = '#routines'; });
  await page.locator('[data-start="t1"]').first().click();
  return { ctx, page, db, step: page.locator('.step-row').filter({ hasText: 'Bench Press' }) };
}
const steady = Array.from({ length: 100 }, (_, i) => i * 2 + 1);

test('a lift you haven’t done in months: your last weight, not your best ever, and ✓ saves that', async ({ browser }) => {
  const { ctx, page, db, step } = await withRoutine(browser, { old: [[130, 185, 5], [130, 185, 5], [130, 185, 5]], bests: [[700, 300, 5]], days: steady });
  await expect(step).toContainText('185');
  await expect(step).not.toContainText('300');
  await step.locator('[data-quick-item]').click();
  await expect.poll(() => db.sets.filter(s => s.performed_on === ago(0)).map(s => Number(s.weight))).toEqual([185]);
  await ctx.close();
});

test('after four weeks off, a tenth lighter, and the logger says why', async ({ browser }) => {
  const { ctx, page, step } = await withRoutine(browser, { recent: [[28, 200, 5], [28, 200, 5], [28, 200, 5]], bests: [[28, 200, 5]], days: [28, 30, 32] });
  await expect(step).toContainText('180');
  await step.locator('[data-follow-item]').click();
  await expect(page.locator('.plan-chip')).toContainText('lighter after 4 weeks off (last: 200 × 5)');
  await expect(page.locator('#wIn')).toHaveValue('180');
  await ctx.close();
});

test('every rep last week: +5', async ({ browser }) => {
  const { ctx, step } = await withRoutine(browser, { recent: [[4, 200, 5], [4, 200, 5], [4, 200, 5]], bests: [[4, 200, 5]], days: steady });
  await expect(step).toContainText('205');
  await ctx.close();
});
