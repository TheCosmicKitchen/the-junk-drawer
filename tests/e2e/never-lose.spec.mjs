// The signed-in app never loses a set: through a server in trouble, a sign-out, an old sign-in, a
// second tab, an answer that never came and a slow refresh. Runs against fake-server.mjs.
import { test, expect } from '@playwright/test';
import { openPicker } from './helpers.mjs';
import { fakeServer, openApp, ME, FRIEND } from './fake-server.mjs';

test.setTimeout(45000);
const chips = page => page.locator('#view .chip[data-edit]');
const again = page => page.evaluate(() => window.dispatchEvent(new Event('online')));   // don't wait for the 15 seconds
async function log(page, weight) {
  await openPicker(page);
  await page.locator('#exSearch').fill('bench press');
  await page.waitForTimeout(250);
  await page.locator('#exResults [data-pick]').first().click();
  await page.locator('#wIn').fill(String(weight)); await page.locator('#aIn').fill('5'); await page.locator('#nIn').fill('1');
  await page.locator('#saveBtn').click();
  await expect(chips(page).filter({ hasText: weight + ' ×' })).toHaveCount(1);
}
const down = ({ m, path, json }) => m === 'POST' && path.endsWith('/lift_sets') && (json({ message: 'Service Unavailable' }, 503), true);
const offline = ({ route }) => (route.abort('internetdisconnected'), true);
const signOut = async page => {
  await page.evaluate(() => { location.hash = '#log'; });
  await page.locator('#menuBtn').click();
  await page.locator('#signOutBtn').click();
  await expect(page.locator('#em')).toBeVisible({ timeout: 10000 });
};
const signInAgain = async page => {
  await page.locator('#em').fill('pretend@example.com'); await page.locator('#pw').fill('made-up');
  await page.locator('#gate button[type="submit"]').click();
  await expect(page.locator('#gate')).toBeHidden();
  await page.evaluate(() => { location.hash = '#log'; });   // you come back to Settings, where you signed out
  await expect(page.locator('#view .hero')).toBeVisible();
};

test('the server is in trouble: the set stays on screen and saves when it is back', async ({ browser }) => {
  const db = fakeServer(), { ctx, page } = await openApp(browser, db);
  await expect(page.locator('#view .hero')).toBeVisible();
  db.hook = down;
  await log(page, 101);
  await expect(page.locator('#view .sync-line')).toContainText('The server is having trouble');
  await page.reload();
  await expect(chips(page)).toHaveCount(1);
  db.hook = null; await again(page);
  await expect(page.locator('#view .sync-line')).toBeHidden();
  expect(db.live()).toEqual([101]);
  await ctx.close();
});

test('signing out with a set waiting: it is not sent as a stranger, a friend can use the phone, and it saves when you are back', async ({ browser }) => {
  const db = fakeServer(), { ctx, page } = await openApp(browser, db);
  await expect(page.locator('#view .hero')).toBeVisible();
  db.hook = down;
  await log(page, 102);
  await signOut(page);
  await expect(page.locator('#toast')).toContainText('1 set or change is still on this phone');
  db.hook = null; await again(page); await page.waitForTimeout(500);
  expect(db.live()).toEqual([]);
  db.signInAs = FRIEND;
  await signInAgain(page);
  await expect(chips(page)).toHaveCount(0);
  await log(page, 50);
  await expect.poll(db.live).toEqual([50]);
  await signOut(page);
  db.signInAs = undefined;
  await signInAgain(page);
  await expect.poll(db.live).toEqual([50, 102]);
  await expect(chips(page)).toHaveCount(1);
  await ctx.close();
});

test('an old sign-in and no signal: the app still opens at once, and logs', async ({ browser }) => {
  const db = fakeServer(), { ctx, page, expireSignIn } = await openApp(browser, db);
  await expect(page.locator('#view .hero')).toBeVisible();
  await log(page, 103);
  await expect.poll(db.live).toEqual([103]);
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));   // writes what you last saw
  await expireSignIn();
  db.hook = offline;
  const t0 = Date.now();
  await page.reload();
  await expect(chips(page)).toHaveCount(1);
  expect(Date.now() - t0).toBeLessThan(5000);
  await log(page, 104);
  await expect(chips(page)).toHaveCount(2);
  await page.reload();
  await expect(chips(page)).toHaveCount(2);
  db.hook = null;
  await page.reload();
  await expect.poll(db.live, { timeout: 15000 }).toEqual([103, 104]);
  await ctx.close();
});

test('a sign-in that can no longer be renewed asks you to sign in, and keeps the set', async ({ browser }) => {
  const db = fakeServer(), { ctx, page, expireSignIn } = await openApp(browser, db);
  await expect(page.locator('#view .hero')).toBeVisible();
  db.hook = down;
  await log(page, 105);
  await expireSignIn();
  db.hook = ({ path, json }) => path.includes('/auth/v1/token') && (json({ error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token: Refresh Token Not Found' }, 400), true);
  await page.reload();
  await expect(page.locator('#em')).toBeVisible({ timeout: 10000 });
  await expect(page.locator('#gate')).toContainText('Your sign-in ran out');
  db.hook = null;
  await signInAgain(page);
  await expect.poll(db.live).toEqual([105]);
  await ctx.close();
});

test('the sign-in is already gone when the app opens: it still says why, and that the set is kept', async ({ browser }) => {
  const db = fakeServer(), { ctx, page, loseSignIn } = await openApp(browser, db);
  await expect(page.locator('#view .hero')).toBeVisible();
  db.hook = down;
  await log(page, 112);
  await expect(page.locator('#view .sync-line')).toContainText('The server is having trouble');
  await loseSignIn();
  await page.reload();
  await expect(page.locator('#gate')).toContainText('Your sign-in ran out');
  await expect(page.locator('#toast')).toContainText('1 set or change is still on this phone');
  db.hook = null;
  await signInAgain(page);
  await expect.poll(db.live).toEqual([112]);
  // Signing out yourself is just the sign-in page.
  await signOut(page); await page.reload();
  await expect(page.locator('#em')).toBeVisible();
  await expect(page.locator('#gate')).not.toContainText('ran out');
  await ctx.close();
});

test('two tabs with no signal each keep their set', async ({ browser }) => {
  const db = fakeServer(), { ctx, page } = await openApp(browser, db), other = await ctx.newPage();
  await other.goto('/lift/');
  for (const p of [page, other]) await expect(p.locator('#view .hero')).toBeVisible();
  db.hook = offline;
  await log(page, 106); await log(other, 107);
  await page.waitForTimeout(300);
  await page.close(); await other.close();
  db.hook = null;
  const back = await ctx.newPage();
  await back.goto('/lift/');
  await expect.poll(db.live).toEqual([106, 107]);
  await expect(chips(back)).toHaveCount(2);
  await ctx.close();
});

test('saved, but the answer never came: a change made since still wins', async ({ browser }) => {
  const db = fakeServer(), { ctx, page } = await openApp(browser, db);
  await expect(page.locator('#view .hero')).toBeVisible();
  db.loseAnswer = true;
  await log(page, 108);
  await expect(page.locator('#view .sync-line')).toContainText('No signal');   // it went, and the answer didn't come
  await chips(page).first().click();
  await page.locator('#wIn').fill('111');
  await page.locator('#saveBtn').click();
  await again(page);
  await expect(page.locator('#view .sync-line')).toBeHidden();
  expect(db.live()).toEqual([111]);
  await page.reload();
  await expect(chips(page)).toHaveText([/^111 ×/]);
  await ctx.close();
});

test('a set saved while the app is still loading stays on screen, counted once', async ({ browser }) => {
  const db = fakeServer(), { ctx, page } = await openApp(browser, db);
  await expect(page.locator('#view .hero')).toBeVisible();
  await log(page, 109);
  await expect.poll(db.live).toEqual([109]);
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  let open; const gate = new Promise(r => { open = r; });
  let asked = false;
  // The sets are read straight away, and the catalogue holds the rest of the refresh up.
  db.hook = async ({ path, m }) => { if (m === 'GET' && path.endsWith('/lift_sets')) asked = true; if (path.endsWith('/lift_exercises')) await gate; return false; };
  await page.reload();
  await expect.poll(() => asked).toBe(true);
  await page.waitForTimeout(300);
  await log(page, 110);
  await expect.poll(db.live).toEqual([109, 110]);
  open();
  await page.waitForTimeout(1000);
  await expect(chips(page)).toHaveCount(2);
  await expect(page.locator('#view .hero')).toContainText(/2\s*sets/);
  await ctx.close();
});

const heading = page => page.locator('#view .hero');
const mine = (db, who) => db.sets.filter(s => s.who === who && !s.deleted_at).map(s => Number(s.weight)).sort((a, b) => a - b);

test('a friend signs in on another tab: your waiting set never goes in their log', async ({ browser }) => {
  const db = fakeServer(), { ctx, page } = await openApp(browser, db), other = await ctx.newPage();
  await other.goto('/lift/');
  for (const p of [page, other]) await expect(heading(p)).toBeVisible();
  db.hook = down;
  await log(page, 120);
  await signOut(other);
  db.signInAs = FRIEND;
  await signInAgain(other);
  db.hook = null;
  await again(page).catch(() => {});   // it may be starting over as the friend just then
  await expect(heading(page)).toBeVisible();
  await expect(chips(page)).toHaveCount(0);
  await page.waitForTimeout(500);
  expect(db.live()).toEqual([]);
  await signOut(other);
  db.signInAs = ME;
  await signInAgain(other);
  await expect.poll(() => mine(db, ME)).toEqual([120]);
  expect(mine(db, FRIEND)).toEqual([]);
  await ctx.close();
});

test('two tabs with the same waiting set: a delete in one holds, and the other stops showing it', async ({ browser }) => {
  const db = fakeServer(), { ctx, page } = await openApp(browser, db), other = await ctx.newPage();
  await expect(heading(page)).toBeVisible();
  db.hook = down;
  await log(page, 121);
  await other.goto('/lift/');
  await expect(chips(other)).toHaveCount(1);
  await chips(page).first().click();
  await page.locator('#delBtn').click();
  await expect(chips(page)).toHaveCount(0);
  db.hook = null;
  await again(other); await again(page);
  await expect(chips(other)).toHaveCount(0);
  await expect(other.locator('#view .sync-line')).toBeHidden();
  expect(db.live()).toEqual([]);
  await other.reload(); await expect(heading(other)).toBeVisible();
  await expect(chips(other)).toHaveCount(0);
  await ctx.close();
});

test('the phone is out of storage: signing out asks first instead of losing the set', async ({ browser }) => {
  const db = fakeServer(), { ctx, page } = await openApp(browser, db);
  await expect(heading(page)).toBeVisible();
  await page.evaluate(() => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k.startsWith('lift.')) throw new DOMException('full', 'QuotaExceededError'); return set.call(this, k, v); }; });
  db.hook = down;
  await log(page, 122);
  await expect(page.locator('#view .sync-line')).toContainText('keep the app open');
  await page.evaluate(() => { location.hash = '#log'; });
  await page.locator('#menuBtn').click(); await page.locator('#signOutBtn').click();
  await expect(page.locator('#toast')).toContainText('would lose what hasn’t saved yet', { timeout: 10000 });
  await expect(page.locator('#em')).toHaveCount(0);
  db.hook = null; await again(page);
  await expect.poll(db.live).toEqual([122]);
  await ctx.close();
});

test('delete, undo with the answer lost, delete again: it stays deleted', async ({ browser }) => {
  const db = fakeServer(), { ctx, page } = await openApp(browser, db);
  await expect(heading(page)).toBeVisible();
  await log(page, 123);
  await expect.poll(db.live).toEqual([123]);
  const del = async () => { await chips(page).first().click(); await page.locator('#delBtn').click(); };
  await del();
  await expect.poll(db.live).toEqual([]);
  db.loseAnswer = true;
  await page.locator('#toast button').click();
  await expect(page.locator('#view .sync-line')).toContainText('No signal');   // it went, and the answer didn't come
  expect(db.live()).toEqual([123]);
  await del(); await again(page);
  await expect(page.locator('#view .sync-line')).toBeHidden();
  expect(db.live()).toEqual([]);
  await page.reload(); await expect(heading(page)).toBeVisible();
  await expect(chips(page)).toHaveCount(0);
  await ctx.close();
});
