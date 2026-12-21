// Azia's ops alerts (src/ui/admin-ops.ts; backend1's #444 GET /admin/ops-alerts, POST …/:id/seen): only after
// adminWelcome; the Ops button counts the unseen ones; the panel lists them unseen first with Seen; text, never HTML.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

const adminWelcome = { type: 'adminWelcome', v: 1, seq: 1, keeper: { id: 'k', name: 'Well-keeper', x: 0, z: 0, rotY: 0 }, well: { x: 0, z: 0 },
  pending: [],
  alerts: [] };
const at = Date.UTC(2026, 11, 17, 15);
const rows = () => [
  { id: 'oa_old', kind: 'backup_failed', at: at - 86_400_000, lastAt: at - 86_400_000, count: 1, detail: {}, seenAt: at - 80_000_000, seenBy: 'azia' },
  { id: 'oa_tick', kind: 'tick_stalled', at, lastAt: at + 600_000, count: 3, detail: { staleMs: 240000 }, seenAt: null, seenBy: null },
  { id: 'oa_inj', kind: 'injection_hit', at: at - 3_600_000, lastAt: at - 3_600_000, count: 1, detail: { player: 'p_1', npc: '<b>hank</b>' }, seenAt: null, seenBy: null },
];

async function serve(page, { seenOk = true } = {}) {
  const hits = { list: 0, seen: [] };
  await page.route('**/admin/ops-alerts**', (r) => {
    const m = /\/admin\/ops-alerts\/([^/?]+)\/seen/.exec(r.request().url());
    if (m && r.request().method() === 'POST') {
      hits.seen.push(m[1]);
      return r.fulfill({ status: seenOk ? 200 : 500, contentType: 'application/json', body: '{"ok":true}' });
    }
    hits.list++;
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(rows()) });
  });
  return hits;
}
const ops = (page) => page.evaluate(() => __h.ops());

test('not admin: no Ops button, nothing fetched', async ({ page }) => {
  const hits = await serve(page);
  const { errors, step } = await openGame(page);
  await step(5);
  await expect(page.locator('#opsButton')).toHaveCount(0);
  expect(hits.list).toBe(0);
  expect(errors).toEqual([]);
});

test('admin: the button counts the unseen; the panel lists them unseen first, as text; Seen marks one; Esc closes', async ({ page }) => {
  const hits = await serve(page);
  const { errors, step } = await openGame(page);
  await page.evaluate((m) => __h.net(m), adminWelcome);
  await step(2);
  await expect(page.locator('#opsButton')).toHaveText('Ops (2)');
  expect((await ops(page)).open).toBe(false);
  await page.locator('#opsButton').click();
  await expect.poll(async () => (await ops(page)).rows.length).toBe(3);
  const r = (await ops(page)).rows;
  expect(r.map((x) => [x.id, x.seen])).toEqual([['oa_tick', false], ['oa_inj', false], ['oa_old', true]]);
  expect(r[0].text).toContain('The world stopped ticking');
  expect(r[0].text).toContain('3 times');
  expect(r[0].text).toContain('staleMs 240000');
  expect(r[1].text).toContain('A prompt-injection attempt');
  expect(r[1].text).toContain('npc <b>hank</b>'); // text, never HTML
  await expect(page.locator('#opsAlerts .ops-row b')).toHaveCount(3); // only the kind labels are bold
  await page.locator('#opsAlerts [data-ops="oa_tick"] button.seen').click();
  await expect(page.locator('#opsButton')).toHaveText('Ops (1)');
  expect(hits.seen).toEqual(['oa_tick']);
  expect((await ops(page)).rows.find((x) => x.id === 'oa_tick').seen).toBe(true);
  await page.keyboard.press('Escape');
  expect((await ops(page)).open).toBe(false);
  expect(errors).toEqual([]);
});

test('Seen that fails says so and keeps the alert', async ({ page }) => {
  await serve(page, { seenOk: false });
  const { step } = await openGame(page);
  await page.evaluate((m) => __h.net(m), adminWelcome);
  await step(2);
  await page.locator('#opsButton').click();
  await expect.poll(async () => (await ops(page)).rows.length).toBe(3);
  await page.locator('#opsAlerts [data-ops="oa_inj"] button.seen').click();
  await expect(page.locator('#opsAlerts [data-ops="oa_inj"] .err')).toHaveText("Couldn't mark it seen. Try again.");
  await expect(page.locator('#opsButton')).toHaveText('Ops (2)');
});
