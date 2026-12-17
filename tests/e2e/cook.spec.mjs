// Cooking at the town's fire (backend2's #359): A → "Cook …" within 3 m of the fire (places.json kind "fire"), for
// the first raw thing in your bag that cooks; the server's `cooked` event says what came off it; its refusals in
// characters' words. __h.net feeds what the server would send; __h.sent().act records what the game would send.
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

const PLACES = JSON.parse(readFileSync(new URL('../../content/world/places.json', import.meta.url), 'utf8')).places;
const FIRE = PLACES.find((p) => p.kind === 'fire');
const surv = (events) => ({ type: 'survival', v: 1, seq: 6, events });
const cookBtn = (page) => page.locator('#actions button', { hasText: /Cook / });

test('A by the fire: Cook the raw meat → act cook; the cooked note; refusals in plain words; away from the fire, nothing', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await page.evaluate(() => __h.fakeOnline());
  await page.evaluate(() =>
    __h.setInventory({ capacity: 16, items: [{ item: 'knife', qty: 1 }, { item: 'puffhopper-meat', qty: 2, madeAt: Date.now() }] }),
  );
  await page.evaluate(({ x, z }) => __h.set(x, z + 2, 0, 0), FIRE);
  await step(2);
  await page.keyboard.press('KeyA');
  await expect(cookBtn(page)).toHaveText(/Cook the puffhopper meat/i);
  await cookBtn(page).click();
  expect((await page.evaluate(() => __h.sent())).act.at(-1)).toEqual({ type: 'cook', slot: 1 });
  await page.evaluate((m) => __h.net(m), surv([{ kind: 'cooked', from: 'puffhopper-meat', item: 'roast-meat', qty: 1 }]));
  await expect.poll(() => page.evaluate(() => __h.notes().at(-1))).toMatch(/^You cook the puffhopper meat over the fire: .+, hot and fresh\.$/);
  for (const [reason, line] of [
    ['rotten', "That's gone rotten. Fire won't save it."],
    ['cannot cook that', "That won't cook."],
  ]) {
    await page.evaluate((reason) => __h.net({ type: 'error', v: 1, seq: 9, code: 'act_refused', reason }), reason);
    await expect.poll(() => page.evaluate(() => __h.notes().at(-1))).toBe(line);
  }
  // only raw things cook: cooked meat alone offers nothing
  await page.evaluate(() => __h.setInventory({ capacity: 16, items: [{ item: 'roast-meat', qty: 1, madeAt: Date.now() }] }));
  await page.keyboard.press('Escape');
  await step(2);
  await page.keyboard.press('KeyA');
  expect(await cookBtn(page).count()).toBe(0);
  await page.keyboard.press('Escape');
  // away from the fire, nothing to cook on
  await page.evaluate(() => __h.setInventory({ capacity: 16, items: [{ item: 'puffhopper-meat', qty: 1, madeAt: Date.now() }] }));
  await page.evaluate(({ x, z }) => __h.set(x + 8, z + 8, 0, 0), FIRE);
  await step(2);
  await page.keyboard.press('KeyA');
  expect(await cookBtn(page).count()).toBe(0);
  expect(errors).toEqual([]);
});
