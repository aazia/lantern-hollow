// ⚙ → Privacy and data → Delete my account (src/ui/accountDelete.ts; accounts.md §17, backend.md §20.10): what's lost
// in plain words, the export offered first, one typed confirmation (the settler's name, or DELETE between lives),
// "Keep my account" as easy as deleting; the server's answer ends the session with one line. Fed through __h.net.
import { expect, test } from '@playwright/test';
import { openGame } from './helpers.mjs';

const del = (page) => page.evaluate(() => __h.deleteAccount());
const sent = (page) => page.evaluate(() => __h.sent().deleteAccount);
const welcome = (name, extra = {}) => ({
  type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: 0, tick: 0, resumed: false, npcs: [],
  players: [{ id: 'p_me', name, x: 0, y: 0, z: 0, rotY: 0 }], ...extra,
});

async function openDelete(page) {
  await page.locator('#setBtn').click();
  await page.locator('#privacyOpen').click();
  await page.locator('#deleteOpen').click();
  await expect(page.locator('#noticesCard h2')).toHaveText('Delete your account');
}

test('solo: the screen is there, but deleting waits until you are online', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(2);
  await openDelete(page);
  await page.locator('#deleteConfirm').fill('DELETE');
  expect(await del(page)).toMatchObject({ canDelete: false, status: "You can delete your account once you're connected to the hollow." });
  await page.locator('#deleteKeep').click();
  await expect(page.locator('#deleteOpen')).toBeVisible(); // back on Privacy and data
  expect(errors).toEqual([]);
});

test("online: what's lost, the export first, the name typed (any case), then one closing line", async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(2);
  await page.evaluate(() => __h.fakeOnline());
  await page.evaluate((m) => __h.net(m), welcome('Juniper Ash'));
  await openDelete(page);
  await expect(page.locator('#noticesCard .delete-what li')).toHaveCount(5);
  await expect(page.locator('#noticesCard .delete-what')).toContainText('Any memorial trees stay, without a name.');
  await expect(page.locator('#noticesCard .exportGo')).toBeVisible();
  await expect(page.locator('#noticesCard .delete-confirm')).toContainText("To confirm, type your settler's name: Juniper Ash");
  expect((await del(page)).placeholder).toBe('Juniper Ash');
  await expect(page.locator('#deleteKeep')).toBeFocused();
  // a wrong name: said once it's as long as the name, and the button stays off
  await page.locator('#deleteConfirm').fill('Juniper Oak');
  expect(await del(page)).toMatchObject({ canDelete: false, status: "That's not quite it. Type Juniper Ash, exactly as it's written above." });
  await page.locator('#deleteConfirm').fill('  juniper   ash ');
  expect(await del(page)).toMatchObject({ canDelete: true, status: '' });
  // a failure changes nothing and says so; then it works
  await page.locator('#deleteGo').click();
  expect(await sent(page)).toEqual(['juniper   ash']);
  await page.evaluate(() => __h.net({ type: 'error', v: 1, seq: 2, code: 'delete_refused', reason: 'failed', replyTo: 'del1' }));
  expect(await del(page)).toMatchObject({ pending: false, canDelete: true, status: 'Something went wrong, and nothing has been deleted. Please try again in a moment.' });
  await page.locator('#deleteGo').click();
  await page.evaluate(() => __h.net({ type: 'accountDeleted', v: 1, seq: 3, replyTo: 'del2' }));
  await expect(page.locator('#noticesCard')).toHaveText('Your account has been deleted. Thank you for the time you spent in the hollow.');
  expect((await del(page)).shown).toBe('done');
  // the game is held: arrows don't walk
  const before = await page.evaluate(() => ({ x: __h.P.x, z: __h.P.z }));
  await page.keyboard.down('ArrowUp');
  await step(30);
  await page.keyboard.up('ArrowUp');
  expect(await page.evaluate(() => ({ x: __h.P.x, z: __h.P.z }))).toEqual(before);
  expect(errors).toEqual([]);
});

test('between lives: type DELETE; Esc keeps the account', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(2);
  await page.evaluate(() => __h.fakeOnline());
  // after a final death: no living settler (welcome says `between`)
  await page.evaluate((m) => __h.net(m), welcome('Juniper', { between: true }));
  await openDelete(page);
  await expect(page.locator('#noticesCard .delete-confirm')).toContainText('To confirm, type DELETE');
  await page.locator('#deleteConfirm').fill('delete');
  expect(await del(page)).toMatchObject({ canDelete: false, status: 'Type DELETE, in capitals.' });
  await page.locator('#deleteConfirm').fill('DELETE');
  expect((await del(page)).canDelete).toBe(true);
  await page.locator('#deleteConfirm').press('Escape');
  await expect(page.locator('#deleteOpen')).toBeVisible();
  expect(await sent(page)).toEqual([]);
  expect(errors).toEqual([]);
});
