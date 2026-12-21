// The field guide on J (backend1's plan B2, Astra's style): a card per mushroom, its name only when the server sends it,
// and an empty outline for each thing you haven't found out; Tell passes on a fact you found out yourself.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

const welcome = (players = []) => ({
  type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, players, npcs: [],
});
const guide = (entries) => ({ type: 'guide', v: 1, seq: 2, entries });
const net = (page, m) => page.evaluate((m) => __h.net(m), m);

test('J: a nameless mushroom shows its look and outlines; a named one its facts, each with how you know', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await page.evaluate(() => __h.fakeOnline());
  await net(page, welcome());
  await expect(page.locator('#bookBtn')).toBeHidden();
  await net(page, guide([
    { species: 'glowcap', label: 'a small glowing blue mushroom', found: true, facts: [] },
    {
      species: 'lacepipe', label: 'a tall blue stem with a gold cup', name: 'Lacepipe', found: true,
      facts: [
        { id: 'effect:lace', text: 'The world goes lacy', how: 'experiment', confirmed: true },
        { id: 'place:meadow', text: 'Found in the meadow', how: 'told', confirmed: false, by: 'Amy' },
      ],
    },
    { species: 'veil', label: 'a pale veil', found: false, facts: [] },
  ]));
  await expect(page.locator('#bookBtn')).toBeVisible();
  await page.keyboard.press('KeyJ');
  const cards = page.locator('#journal .guide-entry');
  await expect(cards).toHaveCount(3);
  const glow = cards.nth(0);
  await expect(glow.locator('.guide-head b')).toHaveCount(0); // no name yet: an outline instead
  await expect(glow.locator('.guide-gap.name')).toHaveCount(1);
  await expect(glow).toContainText('a small glowing blue mushroom');
  await expect(glow.locator('.guide-slot.blank')).toHaveCount(3);
  const lace = cards.nth(1);
  await expect(lace.locator('.guide-head b')).toHaveText('Lacepipe');
  await expect(lace).toContainText('The world goes lacy (you tried it)');
  await expect(lace).toContainText('Found in the meadow (Amy told you, not yet tried)');
  await expect(lace.locator('.guide-slot.blank')).toHaveCount(1); // only "When" is still blank
  await expect(cards.nth(2)).toContainText('(heard of)');
  expect(errors).toEqual([]);
});

test('Tell appears on a fact you found out yourself, with a friend near, and sends it', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await page.evaluate(() => __h.fakeOnline());
  const me = await page.evaluate(() => ({ x: __h.P.x, z: __h.P.z }));
  await net(page, welcome([{ id: 'p_amy', name: 'Amy', x: me.x + 2, y: 0, z: me.z, rotY: 0 }]));
  await step(10);
  await net(page, guide([{
    species: 'lacepipe', label: 'a tall blue stem', name: 'Lacepipe', found: true,
    facts: [
      { id: 'effect:lace', text: 'The world goes lacy', how: 'experiment', confirmed: true },
      { id: 'place:meadow', text: 'Found in the meadow', how: 'told', confirmed: false, by: 'Amy' },
    ],
  }]));
  await page.keyboard.press('KeyJ');
  const tell = page.locator('#journal .guide-entry button', { hasText: 'Tell Amy' });
  await expect(tell).toHaveCount(1); // not on the hearsay
  await tell.click();
  expect((await page.evaluate(() => __h.sent().act)).at(-1)).toEqual({
    type: 'tell', toPlayerId: 'p_amy', species: 'lacepipe', fact: 'effect:lace',
  });
  expect(errors).toEqual([]);
});
