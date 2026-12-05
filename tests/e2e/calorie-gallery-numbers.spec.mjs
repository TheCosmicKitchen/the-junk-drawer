// CalorieGallery: a number switched off in Settings → What you see must not appear anywhere. That covers
// visible text, screen-reader labels, tooltips, placeholders, dropdowns and the number boxes, on every
// screen and sheet: Today, History, Settings, Add, search, portion, quick add, edit, meals, select, toasts.
// Portion weights (e.g. "113 g") are amounts of food, not these numbers, and may show.
import { test, expect } from '@playwright/test';

const KEYS = {
  showKcal: { rx: String.raw`\d[\d,.]*\s*(kcal|cal\b)|(kcal|calorie)s?\D{0,14}\d`, field: 'qKcal' },
  showP: { rx: String.raw`protein\D{0,14}\d|\d+(\.\d)?\s*g\s*protein`, field: 'qP' },
  showC: { rx: String.raw`carbs?\D{0,14}\d|\d+(\.\d)?\s*g\s*carbs?`, field: 'qC' },
  showF: { rx: String.raw`\bfat\D{0,14}\d|\d+(\.\d)?\s*g\s*fat`, field: 'qF' },
};
const ALL = { rx: Object.values(KEYS).map(k => `(${k.rx})`).join('|'), fields: Object.values(KEYS).map(k => k.field) };

// Runs in the page: switch some numbers off, walk every screen and sheet, return anything that leaked.
async function audit(page, off, rx, fields) {
  return page.evaluate(async ({ off, rx, fields }) => {
    const re = new RegExp(rx, 'i');
    const w = ms => new Promise(r => setTimeout(r, ms));
    const $ = s => document.querySelector(s);
    const out = [];
    const skip = n => n.closest('[hidden]') || n.closest('dialog:not([open])') || n.closest('.toggles')
      || n.closest('.panel')?.querySelector('[data-pref="target"]');   // the targets panel is about the setting itself
    const scan = where => {
      for (const n of document.querySelectorAll('body *')) {
        if (skip(n)) continue;
        for (const a of ['aria-label', 'title', 'placeholder']) { const v = n.getAttribute(a); if (v && re.test(v)) out.push(`${where} [${a}] ${v}`); }
        if (n.tagName === 'INPUT' && fields.includes(n.id)) out.push(`${where} [box ${n.id}]`);
        if (n.children.length === 0 || n.tagName === 'OPTION') { const t = n.textContent.trim(); if (t && re.test(t)) out.push(`${where} [text] ${t.slice(0, 70)}`); }
      }
    };
    const tab = async v => { $(`nav.tabs [data-view=${v}]`).click(); await w(v === 'history' ? 700 : 250); };
    const openAdd = async () => { ($('#fab:not([hidden])') || $('.addbtn')).click(); await w(250); };
    const close = async () => { if ($('#sheet').open) $('#sheet').close(); await w(100); };

    await tab('settings');
    $('[data-act=showAll]').click(); await w(250);
    for (const k of off) { $(`[data-show=${k}]`).click(); await w(250); }
    scan('Settings');
    await tab('today'); scan('Today');
    await tab('history'); scan('History');
    await tab('today');
    await openAdd(); scan('Add');
    const q = $('#q'); q.value = 'banana'; q.dispatchEvent(new Event('input', { bubbles: true })); await w(400); scan('Search');
    $('[data-pick]')?.click(); await w(400); scan('Portion');
    [...document.querySelectorAll('#sheet .btn.primary')].find(b => /^(Add|Log)/.test(b.textContent.trim()))?.click(); await w(400);
    scan('Toast');
    await close();
    await openAdd(); $('[data-act=quick]')?.click(); await w(250); scan('Quick add'); await close();
    $('[data-edit]')?.click(); await w(300); scan('Edit'); await close();
    await openAdd(); [...document.querySelectorAll('#sheet button')].find(b => /Usual breakfast/.test(b.textContent))?.click(); await w(300); scan('Meal'); await close();
    $('[data-act=select]')?.click(); await w(200); $('[data-act=selAll]')?.click(); await w(200); scan('Select');
    $('[data-act=selMeal]')?.click(); await w(300); scan('Save as meal');
    return [...new Set(out)];
  }, { off, rx, fields });
}

test.beforeEach(async ({ page }) => {
  await page.goto('/calorie-gallery/?demo');
  await expect(page.locator('#main')).not.toBeEmpty();
});

test('the check itself finds numbers when everything is shown', async ({ page }) => {
  expect((await audit(page, [], ALL.rx, [])).length).toBeGreaterThan(20);
});

test('Hide all numbers leaves no calories or macros anywhere', async ({ page }) => {
  expect(await audit(page, Object.keys(KEYS), ALL.rx, ALL.fields)).toEqual([]);
});

for (const [key, { rx, field }] of Object.entries(KEYS)) {
  test(`switching off ${key} hides it everywhere`, async ({ page }) => {
    expect(await audit(page, [key], rx, [field])).toEqual([]);
  });
}
