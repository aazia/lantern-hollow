// The tent frog (npcs.md §5.9): a frog by your standing tent; Space in front of it opens its help: topics, questions,
// answers, and a box to ask in your own words (no AI). ⚙ → Help opens the same notes anywhere. Text only.
import { expect, test } from '@playwright/test';
import { openGame } from './helpers.mjs';

const feed = (page, m) => page.evaluate((m) => __h.net(m), m);
const st = (page) => page.evaluate(() => __h.frog());

async function withTent(page) {
  await page.evaluate(() => __h.fakeOnline());
  await feed(page, { type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, players: [], npcs: [] });
  const me = await page.evaluate(() => [__h.P.x, __h.P.z]);
  await feed(page, {
    type: 'camps', v: 1, seq: 2,
    camps: [{ playerId: 'p_me', name: 'Me', tent: { x: me[0] - 5, z: me[1], shape: 'ridge', colour: '#7a9a8a' } }],
  });
}

/** Stand 1.2 m from the frog, facing it (forward is (−sin yaw, −cos yaw)). */
async function faceFrog(page, step) {
  // props' frog model loads on first need
  await expect.poll(() => page.evaluate(() => __h.frogAt()), { timeout: 60000 }).not.toBeNull();
  const f = await page.evaluate(() => __h.frogAt());
  await page.evaluate((f) => __h.set(f.x, f.z + 1.2, 0, 0), f);
  await step(2);
}

test('no tent, no frog; when the tent stands a frog sits by it, and Space opens its help', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(2);
  expect(await page.evaluate(() => __h.frogAt())).toBeNull();
  await withTent(page);
  await step(2);
  await faceFrog(page, step);
  await page.keyboard.press('Space');
  await expect(page.locator('#frogCard')).toBeVisible();
  let s = await st(page);
  expect(s).toMatchObject({ open: true, atFrog: true, view: 'home' });
  expect(s.said).toMatch(/Ribbit|Hello|know everything/); // the first time it introduces itself
  await expect(page.locator('#frogCard h2')).toHaveText('Your frog');
  // a topic, a question, its answer
  await page.locator('#frogCard .topic', { hasText: 'Your tent' }).click();
  expect((await st(page)).view).toBe('topic:Your tent');
  await page.locator('#frogCard .question').first().click();
  s = await st(page);
  expect(s.view).toMatch(/^answer:/);
  await expect(page.locator('#frogCard .answer')).toHaveText(s.answer);
  // walking away closes it, as with a person
  const f = await page.evaluate(() => __h.frogAt());
  await page.evaluate((f) => __h.set(f.x, f.z + 8, 0, 0), f);
  await step(2);
  expect((await st(page)).open).toBe(false);
  expect(errors).toEqual([]);
});

test('ask in your own words: typing never moves you; a match answers, nonsense gets "Ask …"; Esc closes', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await withTent(page);
  await step(2);
  await faceFrog(page, step);
  await page.keyboard.press('Space');
  await page.locator('#frogAsk').click();
  const before = await page.evaluate(() => [__h.P.x, __h.P.z]);
  await page.keyboard.type('where do I put my tent?');
  await page.keyboard.press('ArrowUp');
  await step(20);
  expect(await page.evaluate(() => [__h.P.x, __h.P.z])).toEqual(before);
  await page.keyboard.press('Enter');
  let s = await st(page);
  expect(s.asked).toMatchObject({ q: 'where do I put my tent?' });
  expect(s.view).toMatch(/^answer:tent/);
  await page.locator('#frogCard .back').click();
  await page.locator('#frogAsk').fill('<b>zxqv</b> wibble');
  await page.keyboard.press('Enter');
  s = await st(page);
  expect(s.view).toBe('home');
  expect(s.said).toMatch(/Ask Hank|Try Hank/); // no townsfolk online here: Hank
  await expect(page.locator('#frogCard b')).toHaveCount(0); // HTML stays text
  await page.locator('#frogAsk').press('Escape');
  expect((await st(page)).open).toBe(false);
  expect(errors).toEqual([]);
});

test('⚙ → Help (the frog\'s notes) opens the same help anywhere, no tent needed; a click outside closes it', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(2);
  await page.locator('#setBtn').click();
  await page.locator('#helpOpen').click();
  await expect(page.locator('#frogCard')).toBeVisible();
  await expect(page.locator('#settings')).toBeHidden();
  expect(await st(page)).toMatchObject({ open: true, atFrog: false, said: '' });
  await expect(page.locator('#frogCard h2')).toHaveText("The frog's notes");
  await page.locator('#frogCard .topic', { hasText: 'Controls' }).click();
  await expect(page.locator('#frogCard .question').first()).toBeVisible();
  await page.mouse.click(40, 120);
  expect((await st(page)).open).toBe(false);
  expect(errors).toEqual([]);
});
