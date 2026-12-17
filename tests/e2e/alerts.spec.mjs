// The §16.10 wellbeing alert banner (admin only). No server here: __h.net feeds server messages in, parsed by the
// real schema, and page.route answers the Seen request. The live version runs against wrangler in tests/game-e2e.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

// an admin's Ops button counts the ops alerts on adminWelcome (src/ui/admin-ops.ts): none here
test.beforeEach(({ page }) =>
  page.route('**/admin/ops-alerts**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' })),
);

const T0 = Date.UTC(2026, 11, 16, 3, 0);
const alert = (id, over = {}) => ({
  id, at: T0, playerId: 'p_kip', playerName: 'Kip', npcId: 'bagel', text: "I'm going to kill myself tonight.",
  context: [{ speaker: 'Kip', text: 'I keep thinking about it.' }, { speaker: 'Bagel', text: 'Tell me.' }],
  source: 'model', ...over,
});
const welcome = (alerts) => ({
  type: 'adminWelcome', v: 1, seq: 1, keeper: { id: 'k', name: 'Well-keeper', x: 0, z: 0, rotY: 0 },
  well: { x: 0, z: 0 }, pending: [], alerts,
});
const banner = (page) => page.locator('#alerts');
const cards = (page) => page.locator('#alerts .alert-card');

test('no admin messages: no banner, no title mark', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(2);
  await expect(banner(page)).toHaveCount(0);
  expect(await page.title()).toBe('Lantern Hollow');
  expect(errors).toEqual([]);
});

test('adminWelcome shows every unseen alert, newest first, with all its details; a live alert adds one', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await page.evaluate((m) => __h.net(m), welcome([alert('wa_new', { playerName: 'Mo', at: T0 + 60000 }), alert('wa_old')]));
  await expect(cards(page)).toHaveCount(2);
  await expect(cards(page).nth(0)).toContainText('Mo');
  await expect(cards(page).nth(1)).toContainText('Kip');
  const c = cards(page).nth(1);
  await expect(c.locator('.who')).toContainText('talking to bagel');
  await expect(c.locator('blockquote')).toHaveText("I'm going to kill myself tonight.");
  await expect(c.locator('.ctx li')).toHaveText(['Kip: I keep thinking about it.', 'Bagel: Tell me.']);
  await expect(c.locator('.keyword')).toHaveCount(0);
  expect(await page.title()).toBe('(!) Lantern Hollow');
  await page.evaluate((m) => __h.net(m), { type: 'adminAlert', v: 1, seq: 2, alert: alert('wa_kw', { source: 'keyword', text: 'I am ending it <b>now</b>' }) });
  await expect(cards(page)).toHaveCount(3);
  const k = cards(page).nth(0);
  await expect(k.locator('.keyword')).toContainText('keyword match only, may be a false alarm');
  await expect(k.locator('blockquote')).toHaveText('I am ending it <b>now</b>'); // text, never HTML
  // a reconnect's welcome replaces the list instead of doubling it
  await page.evaluate((m) => __h.net(m), welcome([alert('wa_new'), alert('wa_old')]));
  await expect(cards(page)).toHaveCount(2);
  expect(errors).toEqual([]);
});

test('it never closes by itself: Esc, clicks outside, panels and keys leave it; − makes it a pill that stays', async ({ page }) => {
  const { step } = await openGame(page);
  await step(1);
  await page.evaluate((m) => __h.net(m), welcome([alert('wa_1')]));
  await page.keyboard.press('Escape');
  await page.mouse.click(60, 250);
  await page.keyboard.press('KeyI');
  await page.keyboard.press('KeyI');
  await page.keyboard.press('KeyA');
  await page.keyboard.press('Escape');
  await expect(banner(page)).toBeVisible();
  await page.click('#alerts .min');
  await expect(banner(page)).toBeHidden();
  await expect(page.locator('#alertPill')).toHaveText('1 alert');
  await page.keyboard.press('Escape');
  await page.mouse.click(60, 250);
  await expect(page.locator('#alertPill')).toBeVisible();
  expect(await page.title()).toBe('(!) Lantern Hollow');
  await page.click('#alertPill');
  await expect(banner(page)).toBeVisible();
  // a new alert while small opens it again
  await page.click('#alerts .min');
  await page.evaluate((m) => __h.net(m), { type: 'adminAlert', v: 1, seq: 3, alert: alert('wa_2') });
  await expect(banner(page)).toBeVisible();
});

test('Seen removes the card when the server agrees; if it fails, the card stays and says so', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  const posted = [];
  let ok = false;
  await page.route('**/admin/alerts/*/seen*', (r) => {
    posted.push([r.request().method(), new URL(r.request().url()).pathname]);
    return r.fulfill(ok ? { status: 200, body: '{"ok":true}' } : { status: 500, body: 'no' });
  });
  await page.evaluate((m) => __h.net(m), welcome([alert('wa_a1'), alert('wa_b2')]));
  const first = cards(page).nth(0);
  await first.locator('.seen').click();
  await expect(first.locator('.err')).toHaveText("Couldn't mark it seen. Try again.");
  await expect(cards(page)).toHaveCount(2);
  ok = true;
  await first.locator('.seen').click();
  await expect(cards(page)).toHaveCount(1);
  expect(posted).toEqual([['POST', '/admin/alerts/wa_a1/seen'], ['POST', '/admin/alerts/wa_a1/seen']]);
  await cards(page).nth(0).locator('.seen').click();
  await expect(cards(page)).toHaveCount(0);
  await expect(banner(page)).toBeHidden();
  await expect(page.locator('#alertPill')).toBeHidden();
  expect(await page.title()).toBe('Lantern Hollow');
  expect(errors.filter((e) => !/500/.test(e))).toEqual([]); // the browser logs the failed request itself
});

test('solo (no ?as) never opens a connection or shows a status', async ({ page }) => {
  const sockets = [];
  page.on('websocket', (ws) => sockets.push(ws.url()));
  const { step } = await openGame(page);
  await step(5);
  expect(sockets).toEqual([]);
  await expect(page.locator('#netStatus')).toHaveCount(0);
});

test('with ?as=<name> the game connects as that name and shows its connection status', async ({ page }) => {
  const sockets = [];
  page.on('websocket', (ws) => sockets.push(new URL(ws.url()).pathname + new URL(ws.url()).search));
  const { step } = await openGame(page, '&as=Azia');
  await step(2);
  await expect.poll(() => sockets[0]).toBe('/ws?as=Azia');
  // no server here, so it keeps trying
  await expect(page.locator('#netStatus')).toHaveText(/Connecting…|Reconnecting…/);
});
