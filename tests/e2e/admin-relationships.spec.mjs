// Azia's relationship panel (decision #161): only after adminWelcome, fetched only when opened, never open on load.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

// an admin's Ops button counts the ops alerts on adminWelcome (src/ui/admin-ops.ts): none here
test.beforeEach(({ page }) =>
  page.route('**/admin/ops-alerts**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' })),
);

const adminWelcome = { type: 'adminWelcome', v: 1, seq: 1, keeper: { id: 'k', name: 'Well-keeper', x: 0, z: 0, rotY: 0 }, well: { x: 0, z: 0 },
  pending: [],
  alerts: [] };
const view = {
  npcs: [
    {
      npcId: 'hank',
      name: 'Hank Walden',
      players: [
        {
          playerId: 'p_mira', name: 'Mira <b>bold</b>', value: 34, highest: 41, band: 'acquaintance', cooled: 'slight',
          recent: [{ at: Date.UTC(2026, 11, 17, 2), delta: -3, value: 34, kind: 'judged', turnId: 't1', scores: { insight: 1, warmth: 0 }, flags: ['flattery'], capped: false, reason: 'Told him what he wanted to hear.' }],
        },
      ],
    },
    { npcId: 'bagel', name: 'Bagel', players: [] },
  ],
};

async function count(page) {
  const hits = { n: 0 };
  await page.route('**/admin/relationships*', (r) => {
    hits.n++;
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(view) });
  });
  return hits;
}

test('not admin: no button, never fetched', async ({ page }) => {
  const hits = await count(page);
  const { errors, step } = await openGame(page);
  await step(5);
  await expect(page.locator('#relButton')).toHaveCount(0);
  await expect(page.locator('#relationships')).toHaveCount(0);
  expect(hits.n).toBe(0);
  expect(errors).toEqual([]);
});

test('admin: closed until clicked; opens, fetches, shows rows as text; Esc closes; closed again after reload', async ({ page }) => {
  const hits = await count(page);
  const { errors, step } = await openGame(page);
  await page.evaluate((m) => __h.net(m), adminWelcome);
  await step(2);
  await expect(page.locator('#relButton')).toBeVisible();
  expect(await page.evaluate(() => __h.relationships())).toMatchObject({ open: false, fetches: 0 });
  expect(hits.n).toBe(0);
  await page.evaluate((m) => __h.net(m), adminWelcome); // a reconnect doesn't add a second button
  await expect(page.locator('#relButton')).toHaveCount(1);
  await page.locator('#relButton').click();
  await expect(page.locator('#relationships summary')).toHaveCount(1);
  expect((await page.evaluate(() => __h.relationships())).rows).toEqual([
    'Mira <b>bold</b> · 34 (highest 41) · acquaintance · cooled: slight',
  ]);
  await expect(page.locator('#relationships b')).toHaveCount(0);
  await expect(page.locator('#relationships')).toContainText('Nobody has talked with them yet.');
  await page.locator('#relationships summary').click();
  await expect(page.locator('#relationships li .meta')).toContainText('-3 → 34 · judged · insight 1, warmth 0 · flags: flattery');
  await expect(page.locator('#relationships li .reason')).toHaveText('Told him what he wanted to hear.');
  expect(hits.n).toBe(1);
  await page.keyboard.press('Escape');
  expect((await page.evaluate(() => __h.relationships())).open).toBe(false);
  // reload: nothing remembers it open
  await page.reload();
  await page.waitForFunction(() => window.__ready === 1);
  await page.evaluate((m) => __h.net(m), adminWelcome);
  expect(await page.evaluate(() => __h.relationships())).toMatchObject({ open: false, fetches: 0 });
  await expect(page.locator('#relationships')).toBeHidden();
  expect(errors).toEqual([]);
});

test('admin: a failed fetch says so in one line; Refresh tries again', async ({ page }) => {
  let fail = true;
  await page.route('**/admin/relationships*', (r) =>
    fail ? r.fulfill({ status: 403, body: 'no' }) : r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(view) }),
  );
  const { errors } = await openGame(page);
  await page.evaluate((m) => __h.net(m), adminWelcome);
  await page.locator('#relButton').click();
  await expect(page.locator('#relationships .err')).toHaveText("Couldn't load relationships. Try Refresh.");
  fail = false;
  await page.locator('#relationships button', { hasText: 'Refresh' }).click();
  await expect(page.locator('#relationships summary')).toHaveCount(1);
  expect(errors.filter((e) => !/403/.test(e))).toEqual([]);
});
