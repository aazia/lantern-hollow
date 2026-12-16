// Chat and the bag over the wire (multiplayer.md §12), without a server: __h.net feeds the messages the server
// would send, parsed by the real schema. The live version runs against wrangler in tests/game-e2e.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

const welcome = { type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: 0, tick: 0, players: [], npcs: [], resumed: false };
const chat = (over) => ({ type: 'chat', v: 1, seq: 2, fromId: 'p_kip', fromName: 'Kip', mode: 'say', text: 'hi', x: 0, z: 0, ...over });

/** Stand at a known spot facing -z (yaw 0); returns where "ahead" is. */
async function stand(page) {
  return page.evaluate(() => {
    const { x, z } = __h.P;
    __h.set(x, z, 0, 0);
    return { x, z };
  });
}

test('a line said nearby shows as a bubble and in the log; far away, the log only; your own says You', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(2);
  const me = await stand(page);
  await page.evaluate((m) => __h.net(m), welcome);
  await page.evaluate((m) => __h.net(m), chat({ text: 'look, <b>moths</b>', x: me.x, z: me.z - 5 }));
  await step(1);
  const bubble = page.locator('#bubbles .bubble');
  await expect(bubble).toHaveCount(1);
  await expect(bubble).toBeVisible();
  await expect(bubble.locator('b')).toHaveText('Kip');
  await expect(bubble.locator('span')).toHaveText('look, <b>moths</b>'); // text, never HTML
  await expect(page.locator('#chat-log p').last()).toHaveText('Kip: look, <b>moths</b>');
  const box = await bubble.boundingBox();
  const vp = page.viewportSize();
  expect(box.x + box.width / 2).toBeGreaterThan(vp.width * 0.3); // over the spot ahead, near the middle
  expect(box.x + box.width / 2).toBeLessThan(vp.width * 0.7);

  await page.evaluate((m) => __h.net(m), chat({ seq: 3, text: 'far off', x: me.x + 40, z: me.z - 40 }));
  await step(1);
  await expect(page.locator('#chat-log p').last()).toHaveText('Kip: far off');
  expect(await page.evaluate(() => __h.bubbles())).toEqual(['Kiplook, <b>moths</b>']);

  await page.evaluate((m) => __h.net(m), chat({ seq: 4, fromId: 'p_me', fromName: 'Me', text: 'coming', x: me.x, z: me.z }));
  await expect(page.locator('#chat-log p').last()).toHaveText('You: coming');
  expect(await page.evaluate(() => __h.bubbles())).toContain('Youcoming');
  expect(errors).toEqual([]);
});

test('bubbles fade after bubbleSec and hide underwater', async ({ page }) => {
  const { step } = await openGame(page);
  await step(2);
  const me = await stand(page);
  await page.evaluate((m) => __h.net(m), chat({ x: me.x, z: me.z - 5 }));
  await step(1);
  await expect(page.locator('#bubbles .bubble')).toBeVisible();
  const life = 6; // CONFIG.chat.bubbleSec
  await step(Math.ceil((life * 60) / 2)); // half-way: still there
  await expect(page.locator('#bubbles .bubble')).toHaveCount(1);
  await step(Math.ceil((life * 60) / 2) + 2);
  await expect(page.locator('#bubbles .bubble')).toHaveCount(0);

  await page.evaluate((m) => __h.net(m), chat({ seq: 3, x: me.x, z: me.z - 5 }));
  await step(1);
  await expect(page.locator('#bubbles .bubble')).toBeVisible();
  await page.evaluate(() => __h.dive());
  await step(2);
  await expect(page.locator('#bubbles .bubble')).toBeHidden();
});

test("the server's inventory fills the bag", async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await page.evaluate((m) => __h.net(m), {
    type: 'inventory', v: 1, seq: 5, capacity: 8, items: [{ item: 'tent-kit', qty: 1 }, { item: 'glowcap', qty: 3 }],
  });
  await page.keyboard.press('KeyI');
  const slots = page.locator('#inventory .slot');
  await expect(slots).toHaveCount(8);
  await expect(page.locator('#inventory .slot[data-item="tent-kit"]')).toHaveCount(1);
  await expect(page.locator('#inventory .slot[data-item]')).toHaveCount(2);
  expect(errors).toEqual([]);
});

test('online but not connected: a sent line says it was not sent', async ({ page }) => {
  const { step } = await openGame(page, '&as=Kip');
  await step(1);
  await page.keyboard.press('Enter');
  await page.keyboard.type('anyone?');
  await page.keyboard.press('Enter');
  await expect(page.locator('#chat-log p.note')).toHaveText("Not connected right now, so that wasn't sent.");
  await expect(page.locator('#chat-log p', { hasText: 'You: anyone?' })).toHaveCount(0);
});
