// The Forum (specs/forum.md): at the board, A → Read the Forum; new since your last visit first.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';
import PLACES from '../../content/world/places.json' with { type: 'json' };

const H = 3600_000;
const item = (id, hoursAgo, headline, over = {}) => ({
  id, date: '2026-12-17', kind: 'notable', headline, body: 'The river was the colour of tea.', byline: 'B.S.',
  postedAt: Date.now() - hoursAgo * H, ...over,
});
const forum = (lastVisit, items) => ({
  type: 'forum', v: 1, seq: 3, masthead: 'The Forum', tagline: 'Notices, news and weather, kept by B.S.', lastVisit, items,
});
/** Stand d metres south of the board (content/world/places.json 'forum-board'). */
const B = PLACES.places.find((p) => p.id === 'forum-board');
const board = (page, d) => page.evaluate(([x, z]) => __h.set(x, z, 0, 0), [B.x, B.z + d]);
const menu = (page) => page.locator('#actions button span').allTextContents();

test('at the board, A → Read the Forum: new since your last visit first, then earlier; text only', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await page.evaluate(
    (m) => __h.net(m),
    forum(Date.now() - 30 * H, [
      item('a', 2, 'Hank and Simone fall out <b>over a net</b>', { ps: 'Nobody asked me.' }),
      item('b', 50, 'Mild night, mild opinions', { kind: 'weather' }),
    ]),
  );
  await board(page, 10);
  await step(2);
  await page.keyboard.press('KeyA');
  expect(await menu(page)).not.toContain('Read the Forum'); // too far
  await page.keyboard.press('KeyA');
  await board(page, 1.5);
  await step(2);
  await page.keyboard.press('KeyA');
  await page.locator('#actions button', { hasText: 'Read the Forum' }).click();
  const s = await page.evaluate(() => __h.forum());
  expect(s.open).toBe(true);
  expect(s.sections).toEqual(['Since you were last here', 'Earlier']);
  expect(s.headlines).toEqual(['Hank and Simone fall out <b>over a net</b>', 'Mild night, mild opinions']);
  await expect(page.locator('#forum h2')).toHaveText('The Forum');
  await expect(page.locator('#forum .ps')).toHaveText('P.S. Nobody asked me.');
  // walking away closes it
  await board(page, 8);
  await step(2);
  expect((await page.evaluate(() => __h.forum())).open).toBe(false);
  expect(errors).toEqual([]);
});

test('a first visit has no "since" heading; Esc closes; an empty Forum says so', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await page.evaluate((m) => __h.net(m), forum(null, [item('a', 2, 'A quiet day'), item('b', 30, 'Another')]));
  await board(page, 1.5);
  await step(2);
  await page.keyboard.press('KeyA');
  await page.locator('#actions button', { hasText: 'Read the Forum' }).click();
  expect((await page.evaluate(() => __h.forum())).sections).toEqual([]);
  expect((await page.evaluate(() => __h.forum())).headlines).toEqual(['A quiet day', 'Another']);
  await page.keyboard.press('Escape');
  expect((await page.evaluate(() => __h.forum())).open).toBe(false);
  await page.evaluate((m) => __h.net(m), forum(null, []));
  await page.keyboard.press('KeyA');
  await page.locator('#actions button', { hasText: 'Read the Forum' }).click();
  await expect(page.locator('#forum')).toContainText('Nothing pinned up yet.');
  expect(errors).toEqual([]);
});
