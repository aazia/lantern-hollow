// Whispers (multiplayer.md §12; Azia, 2026-12-16): `/w name words` to one player at any distance; nobody else sees
// it. Without a server: __h.sent().chat records what the game would send, __h.net feeds the server's echo and refusals.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

const chat = (over) => ({ type: 'chat', v: 1, seq: 5, fromId: 'p_kip', fromName: 'Kip Moss', mode: 'whisper', text: 'hi', x: 0, z: 0, ...over });

/** Online, with Kip, Kip Moss (far off) and Bramble (4 m ahead). */
async function withSettlers(page, step) {
  await step(1);
  await page.evaluate(() => __h.fakeOnline());
  const me = await page.evaluate(() => {
    const { x, z } = __h.P;
    __h.set(x, z, 0, 0);
    return { x, z };
  });
  await page.evaluate(
    ({ me }) =>
      __h.net({
        type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, npcs: [],
        players: [
          { id: 'p_me', name: 'Me', x: me.x, y: 0, z: me.z, rotY: 0 },
          { id: 'p_k', name: 'Kip', x: me.x + 80, y: 0, z: me.z, rotY: 0 },
          { id: 'p_kip', name: 'Kip Moss', x: me.x - 80, y: 0, z: me.z, rotY: 0 },
          { id: 'p2', name: 'Bramble', x: me.x, y: 0, z: me.z - 4, rotY: 0 },
        ],
      }),
    { me },
  );
  await step(90);
}
const sentChat = async (page) => (await page.evaluate(() => __h.sent())).chat;
const lastLine = (page) => page.locator('#chat-log p').last();

test('/w name words: the longest name wins, at any distance; the echo shows it, italic; nothing shown before', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await withSettlers(page, step);
  await page.keyboard.press('Enter');
  await page.keyboard.type('/w kip moss meet me by the river');
  await page.keyboard.press('Enter');
  expect(await sentChat(page)).toEqual([{ text: 'meet me by the river', to: 'p_kip' }]);
  expect(await page.locator('#chat-log p').count()).toBe(0); // only the server's echo shows it
  await page.evaluate((m) => __h.net(m), chat({ fromId: 'p_me', fromName: 'Me', to: 'p_kip', toName: 'Kip Moss', text: 'meet me by the river' }));
  await expect(lastLine(page)).toHaveText('you whisper to Kip Moss: meet me by the river');
  await expect(lastLine(page)).toHaveClass(/whisper/);
  expect(await page.locator('#chat-log p.whisper').evaluate((p) => getComputedStyle(p).fontStyle)).toBe('italic');
  // one to you: the log only, never a bubble; text, never HTML
  await page.evaluate((m) => __h.net(m), chat({ seq: 6, to: 'p_me', toName: 'Me', text: 'on my <b>way</b>' }));
  await step(1);
  await expect(lastLine(page)).toHaveText('Kip Moss whispers to you: on my <b>way</b>');
  expect(await page.evaluate(() => __h.bubbles())).toEqual([]);
  expect(errors).toEqual([]);
});

test('names offered after /w (Tab or a click); nobody by that name; a name alone asks for the words; refusals', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await withSettlers(page, step);
  await page.keyboard.press('Enter');
  await page.keyboard.type('/w ');
  await expect(page.locator('#chat-names button')).toHaveText(['Bramble', 'Kip', 'Kip Moss']);
  await page.keyboard.type('k');
  await expect(page.locator('#chat-names button')).toHaveText(['Kip', 'Kip Moss']);
  await page.locator('#chat-names button', { hasText: 'Kip Moss' }).click();
  await expect(page.locator('#chat input')).toHaveValue('/w Kip Moss ');
  await expect(page.locator('#chat input')).toBeFocused();
  await expect(page.locator('#chat-names')).toBeHidden();
  // a name and no words: still open, the name kept
  await page.keyboard.press('Enter');
  await expect(page.locator('#chat input')).toHaveValue('/w Kip Moss ');
  expect(await sentChat(page)).toEqual([]);
  // Tab takes the first name offered
  await page.locator('#chat input').fill('/w bra');
  await page.keyboard.press('Tab');
  await expect(page.locator('#chat input')).toHaveValue('/w Bramble ');
  // nobody by that name
  await page.locator('#chat input').fill('/w Wren hello');
  await page.keyboard.press('Enter');
  await expect(lastLine(page)).toHaveText('Nobody awake by that name.');
  expect(await sentChat(page)).toEqual([]);
  // the server's refusals
  for (const [reason, line] of [
    ['offline', "They're asleep just now."],
    ['unknown_player', 'Nobody here by that name.'],
  ]) {
    await page.evaluate((reason) => __h.net({ type: 'error', v: 1, seq: 9, code: 'whisper_refused', reason }), reason);
    await expect(lastLine(page)).toHaveText(line);
  }
  expect(errors).toEqual([]);
});

test('right-click a settler → Whisper: the chat opens with "/w Name "; typing never walks you', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await withSettlers(page, step);
  const lab = await page.locator('.settler-name', { hasText: 'Bramble' }).boundingBox();
  const at = { x: lab.x + lab.width / 2, y: lab.y + lab.height + 20 };
  await page.mouse.move(at.x, at.y);
  await page.mouse.down({ button: 'right' });
  await page.mouse.up({ button: 'right' });
  await page.waitForTimeout(50);
  await page.getByRole('menuitem', { name: 'Whisper' }).click();
  await expect(page.locator('#chat input')).toHaveValue('/w Bramble ');
  await expect(page.locator('#chat input')).toBeFocused();
  const before = await page.evaluate(() => [__h.P.x, __h.P.z]);
  await page.keyboard.type('are you hungry');
  await step(5);
  expect(await page.evaluate(() => [__h.P.x, __h.P.z])).toEqual(before);
  await page.keyboard.press('Enter');
  expect(await sentChat(page)).toEqual([{ text: 'are you hungry', to: 'p2' }]);
  expect(await page.evaluate(() => __h.ui())).toBe('none');
  expect(errors).toEqual([]);
});
