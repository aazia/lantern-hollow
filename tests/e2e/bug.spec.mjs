// The Beta label and the in-game bug report (src/ui/bug.ts): ⚙ → "Report a bug" or the Beta pill opens one text box;
// a report carries the player's words and context that names nobody (backend1's bugReport schema), and is kept on
// this device until a server listens. Keys typed in it never move you; Esc and a click outside close it; HTML stays
// text. The pill stays out of screenshots unless asked for (?beta).
import { expect, test } from '@playwright/test';
import { openGame } from './helpers.mjs';

const KEYS = ['at', 'commit', 'errors', 'gpu', 'net', 'pos', 'quality', 'ua', 'ui', 'version'];

test('no Beta pill in screenshots; ?beta shows it, and it opens the card', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(2);
  expect(await page.evaluate(() => __h.bug().pill)).toBe(false);
  await page.goto('/index.html?shot&beta');
  await page.waitForFunction(() => window.__ready === 1, null, { timeout: 90000 });
  await expect(page.locator('#betaPill')).toBeVisible();
  await expect(page.locator('#betaPill')).toHaveText('Beta');
  await page.locator('#betaPill').click();
  await expect(page.locator('#bugCard')).toBeVisible();
  expect(await page.evaluate(() => __h.bug().open)).toBe(true);
  await page.locator('#betaPill').click(); // the pill closes it again
  expect(await page.evaluate(() => __h.bug().open)).toBe(false);
  expect(errors).toEqual([]);
});

test('⚙ → Report a bug: typing never moves you; a report is kept with its context; Esc and a click close it', async ({
  page,
}) => {
  const { errors, step } = await openGame(page);
  await step(2);
  await page.locator('#setBtn').click();
  await page.locator('#bugOpen').click();
  await expect(page.locator('#bugCard')).toBeVisible();
  await expect(page.locator('#settings')).toBeHidden();
  await expect(page.locator('#bugText')).toBeFocused();
  const before = await page.evaluate(() => ({ x: __h.P.x, z: __h.P.z }));
  // arrows and letters typed here are words, not moves; HTML stays text
  await page.keyboard.type('<b>stuck</b> in a mushroom');
  await page.keyboard.press('ArrowUp');
  await step(30);
  expect(await page.evaluate(() => ({ x: __h.P.x, z: __h.P.z }))).toEqual(before);
  // nothing to send to: kept on this device
  await page.locator('#bugCard button', { hasText: 'Send' }).click();
  await expect(page.locator('#bugCard .bugStatus')).toHaveText("Saved. It will go when you're online.");
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('lh_bug_queue')));
  expect(kept).toHaveLength(1);
  expect(kept[0].text).toBe('<b>stuck</b> in a mushroom');
  expect(Object.keys(kept[0].context).sort()).toEqual(
    KEYS.filter((k) => k !== 'gpu' || 'gpu' in kept[0].context),
  );
  expect(kept[0].context).toMatchObject({ ui: 'bug', commit: '', net: 'solo' });
  expect(typeof kept[0].context.at).toBe('number');
  expect(await page.locator('#bugCard b').count()).toBe(0);
  // an empty report asks for words
  await page.locator('#bugCard button', { hasText: 'Send' }).click();
  await expect(page.locator('#bugCard .bugStatus')).toHaveText('Write a few words first.');
  // Esc from the text box closes it
  await page.locator('#bugText').focus();
  await page.keyboard.press('Escape');
  expect(await page.evaluate(() => __h.bug().open)).toBe(false);
  // and a click outside
  await page.locator('#setBtn').click();
  await page.locator('#bugOpen').click();
  await page.mouse.click(300, 400);
  expect(await page.evaluate(() => __h.bug().open)).toBe(false);
  expect(await page.evaluate(() => __h.bug().kept)).toBe(1);
  expect(errors).toEqual([]);
});

test('console errors ride along with a report (at most 20, each at most 200 chars)', async ({ page }) => {
  const { step } = await openGame(page);
  await step(2);
  await page.evaluate(() => {
    for (let i = 0; i < 25; i++) console.error('boom ' + i + ' ' + 'x'.repeat(300));
  });
  await page.locator('#setBtn').click();
  await page.locator('#bugOpen').click();
  await page.locator('#bugText').fill('the river vanished');
  await page.locator('#bugCard button', { hasText: 'Send' }).click();
  const [r] = await page.evaluate(() => JSON.parse(localStorage.getItem('lh_bug_queue')));
  expect(r.context.errors).toHaveLength(20);
  expect(r.context.errors[19].startsWith('boom 24')).toBe(true);
  expect(Math.max(...r.context.errors.map((e) => e.length))).toBeLessThanOrEqual(200);
});

test('online, a report goes to the server (and what was kept goes too); a refusal says so in words', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(2);
  // one kept from before (offline)
  await page.locator('#setBtn').click();
  await page.locator('#bugOpen').click();
  await page.locator('#bugText').fill('kept from before');
  await page.locator('#bugCard button', { hasText: 'Send' }).click();
  await expect(page.locator('#bugCard .bugStatus')).toHaveText("Saved. It will go when you're online.");
  await page.evaluate(() => __h.fakeOnline());
  const welcome = { type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, players: [], npcs: [], noticesSeen: null };
  await page.evaluate((m) => __h.net(m), welcome);
  let sent = (await page.evaluate(() => __h.sent())).bugReport;
  expect(sent.map((r) => r.text)).toEqual(['kept from before']);
  expect(Object.keys(sent[0].context).sort()).toEqual(KEYS.filter((k) => k !== 'gpu' || 'gpu' in sent[0].context));
  await page.locator('#bugText').fill('the river swallowed my knife');
  await page.locator('#bugCard button', { hasText: 'Send' }).click();
  await expect(page.locator('#bugCard .bugStatus')).toHaveText('Sent. Thank you.');
  sent = (await page.evaluate(() => __h.sent())).bugReport;
  expect(sent.map((r) => r.text)).toEqual(['kept from before', 'the river swallowed my knife']);
  await page.evaluate(() => __h.net({ type: 'error', v: 1, seq: 2, code: 'bug_refused', reason: 'too_often', replyTo: 'b2' }));
  await expect(page.locator('#bugCard .bugStatus')).toContainText('a lot of reports today');
  expect(errors).toEqual([]);
});
