// Reporting a player (specs/trials.md §1–2): right-click a settler → "Report to the wishing well" → a reason → send.
// Only Azia reads it; nothing shows in the world. A right-drag is looking around, never a report.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

/** Bramble stands 4 m straight ahead of you; returns where on screen to click them. */
async function withBramble(page, step) {
  const me = await page.evaluate(() => {
    const { x, z } = __h.P;
    __h.set(x, z, 0, 0);
    return { x, z };
  });
  await page.evaluate(
    ({ me }) =>
      __h.net({
        type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, npcs: [],
        players: [{ id: 'p_me', name: 'Me', x: me.x, y: 0, z: me.z, rotY: 0 }, { id: 'p2', name: 'Bramble <b>x</b>', x: me.x, y: 0, z: me.z - 4, rotY: 0 }],
      }),
    { me },
  );
  await step(90);
  // just under their name label: their chest
  const lab = await page.locator('.settler-name', { hasText: 'Bramble' }).boundingBox();
  return { x: lab.x + lab.width / 2, y: lab.y + lab.height + 20 };
}
const rightClick = async (page, at) => {
  await page.mouse.move(at.x, at.y);
  await page.mouse.down({ button: 'right' });
  await page.mouse.up({ button: 'right' });
  await page.waitForTimeout(50);
};

test('right-click a settler, say why, and the note goes to the well', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await page.evaluate(() => __h.fakeOnline());
  const at = await withBramble(page, step);
  // the empty sky is nobody
  await rightClick(page, { x: at.x, y: 20 });
  expect((await page.evaluate(() => __h.report())).menu).toBeNull();
  await rightClick(page, at);
  expect((await page.evaluate(() => __h.report())).menu).toBe('Bramble <b>x</b>');
  await page.getByRole('menuitem', { name: 'Report to the wishing well' }).click();
  await expect(page.locator('#report h2')).toHaveText('Report Bramble <b>x</b> to the wishing well');
  await expect(page.locator('#report textarea')).toBeFocused();
  const send = page.getByRole('button', { name: 'Drop it in the well' });
  await expect(send).toBeDisabled(); // a reason is required
  await page.keyboard.type('   ');
  await expect(send).toBeDisabled();
  // typing never walks you
  const before = await page.evaluate(() => [__h.P.x, __h.P.z]);
  await page.keyboard.type('They kept pulling up my garden. <i>Every</i> night.');
  await step(5);
  expect(await page.evaluate(() => [__h.P.x, __h.P.z])).toEqual(before);
  expect(await page.locator('#report textarea').getAttribute('maxlength')).toBe('500');
  await send.click();
  expect((await page.evaluate(() => __h.sent())).report).toEqual([
    { playerId: 'p2', reason: 'They kept pulling up my garden. <i>Every</i> night.' },
  ]);
  expect(await page.evaluate(() => __h.report())).toEqual({ menu: null, box: null, ui: 'none' });
  // the server's answers (backend1's #226), as they arrive
  await page.evaluate(() => __h.net({ type: 'reportDone', v: 1, seq: 9, replyTo: 'report1' }));
  expect(await page.evaluate(() => __h.notes())).toEqual(['Your note is in the well. Only Azia reads it.']);
  await page.evaluate(() =>
    __h.net({ type: 'error', v: 1, seq: 10, code: 'report_refused', replyTo: 'report2', reason: "you haven't been near them lately" }),
  );
  expect((await page.evaluate(() => __h.notes())).at(-1)).toBe("The well won't take it: you haven't been near them lately.");
  expect(errors).toEqual([]);
});

test('Esc, Never mind and a click outside all close it; a right-drag only looks around; solo there is no menu', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  const at = await withBramble(page, step);
  await rightClick(page, at);
  expect((await page.evaluate(() => __h.report())).menu).toBeNull(); // solo: nobody to send it to
  await page.evaluate(() => __h.fakeOnline());
  // right-drag: looking around, no menu
  await page.mouse.move(at.x, at.y);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(at.x + 80, at.y, { steps: 5 });
  await page.mouse.up({ button: 'right' });
  await page.waitForTimeout(50);
  expect((await page.evaluate(() => __h.report())).menu).toBeNull();
  await step(60);
  // the menu: a click elsewhere closes it
  await page.evaluate(() => __h.set(__h.P.x, __h.P.z, 0, 0));
  await step(90);
  await rightClick(page, at);
  expect((await page.evaluate(() => __h.report())).menu).toBe('Bramble <b>x</b>');
  await page.mouse.click(20, 20);
  expect((await page.evaluate(() => __h.report())).ui).toBe('none');
  // the box: Esc inside the text closes it, and so does Never mind
  await rightClick(page, at);
  await page.getByRole('menuitem', { name: 'Report to the wishing well' }).click();
  await page.keyboard.type('hm');
  await page.keyboard.press('Escape');
  expect(await page.evaluate(() => __h.report())).toEqual({ menu: null, box: null, ui: 'none' });
  await rightClick(page, at);
  await page.getByRole('menuitem', { name: 'Report to the wishing well' }).click();
  await page.getByRole('button', { name: 'Never mind' }).click();
  expect(await page.evaluate(() => __h.report())).toEqual({ menu: null, box: null, ui: 'none' });
  expect((await page.evaluate(() => __h.sent())).report).toEqual([]);
  expect(errors).toEqual([]);
});

test("a notice from The Upper Years shows as a quiet note, as text", async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await page.evaluate(() =>
    __h.net({ type: 'notice', v: 1, seq: 3, from: 'The Upper Years', text: 'Be <b>gentler</b> with the others.' }),
  );
  expect(await page.evaluate(() => __h.notes())).toEqual(['The Upper Years: Be <b>gentler</b> with the others.']);
  await expect(page.locator('#notes b')).toHaveCount(0);
  expect(errors).toEqual([]);
});
