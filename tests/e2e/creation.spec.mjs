// Settler creation (settler-creation.md, accounts.md §17 step 5), opened with ?create. The rules are shared/settler.ts;
// these check the five screens: keys and mouse, Skip, Surprise me, clamped colours, "coming soon", the name popup,
// cursor size on screen 1, drag to turn, the tent preview, and that the game's own keys sleep meanwhile.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

const st = (page) => page.evaluate(() => __h.creation.state());
const result = (page) => page.evaluate(() => __h.creation.result());
const stepIs = async (page, n) => expect.poll(async () => (await st(page)).step).toBe(n);
// the first-login notices come before creation (src/ui/notices.ts, tests/e2e/notices.spec.mjs): already read here
test.beforeEach(({ page }) => page.addInitScript(() => localStorage.setItem('lh_notices_seen', '1')));
const popup = (page) => page.locator('#creation .name-popup');
const nameBox = '#creation .step .field input';
/** Skip forward to step n (the rail is hidden in small windows, like CI's). */
async function goStep(page, n) {
  while ((await st(page)).step < n) await page.click('#creation .nav .skip');
}

test('?create opens it over the game; the game keys sleep; the preview builds the biped', async ({ page }) => {
  const { errors, step } = await openGame(page, '&create');
  await expect(page.locator('#creation')).toBeVisible();
  expect(await page.evaluate(() => __h.ui())).toBe('creation');
  const before = await page.evaluate(() => [__h.P.x, __h.P.z]);
  await page.keyboard.down('ArrowUp');
  await step(30);
  await page.keyboard.up('ArrowUp');
  await page.keyboard.press('KeyA');
  expect(await page.evaluate(() => [__h.P.x, __h.P.z])).toEqual(before);
  await expect(page.locator('#actions')).toBeHidden();
  await expect.poll(async () => (await st(page)).preview.builds, { timeout: 90000 }).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('keys only: Enter goes on, the name is typed, Enter finishes; the body and face are everyone\'s', async ({ page }) => {
  const { errors } = await openGame(page, '&create');
  for (let n = 2; n <= 5; n++) {
    await page.keyboard.press('Enter');
    await stepIs(page, n);
  }
  await page.locator(nameBox).focus();
  await page.keyboard.type('Wren Ashby');
  await page.keyboard.press('Enter');
  await expect(page.locator('#creation')).toHaveCount(0);
  const r = await result(page);
  expect(r.name).toBe('Wren Ashby');
  expect(r.driftedFrom).toBe('');
  expect(r.leavingBehind).toBe('');
  expect(r.look).toMatchObject({ kin: 'drifter', size: 1, keepsakes: [], morphs: { slender: 0.6, shoulders: -0.3, leg_length: 0.3, arm_length: 0.3 } });
  expect(await page.evaluate(() => __h.ui())).toBe('none');
  expect(errors).toEqual([]);
});

test('name errors come in a popup with the name field; no apostrophes', async ({ page }) => {
  await openGame(page, '&create');
  await goStep(page, 5);
  await page.click('#creation .nav .enter');
  await expect(popup(page)).toContainText('2–20 characters');
  const box = popup(page).locator('input');
  await box.fill("O'Wren");
  await page.keyboard.press('Enter');
  await expect(popup(page)).toContainText('No apostrophes');
  await popup(page).locator('input').fill('Hank');
  await popup(page).locator('.ok').click();
  await expect(popup(page)).toContainText('belongs to someone in the hollow');
  await popup(page).locator('input').fill('Juniper');
  await page.keyboard.press('Enter');
  await expect(popup(page)).toHaveCount(0);
  await expect(page.locator(nameBox)).toHaveValue('Juniper');
  await page.click('#creation .nav .enter');
  expect((await result(page)).name).toBe('Juniper');
});

test('Surprise me fills a new, valid settler; Back keeps the step', async ({ page }) => {
  await openGame(page, '&create');
  await page.click('#creation .nav .next');
  const before = (await st(page)).look;
  await page.evaluate(() => __h.creation.seed(42));
  await page.click('#creation .surprise');
  expect((await st(page)).look).not.toEqual(before);
  expect((await st(page)).step).toBe(2);
  await page.click('#creation .nav .back');
  await stepIs(page, 1);
});

test('a free colour outside the hollow range is pulled into it; swatches have names', async ({ page }) => {
  await openGame(page, '&create');
  await page.click('#creation .swatch[aria-label="sage"]');
  const skin = (await st(page)).look.palette;
  expect(skin.belly).not.toBe(skin.back); // belly lighter, set from skin
  // eyes: pure neon green from the free picker
  await page.locator('#creation fieldset:has(legend:text-is("Eyes")) input.free').evaluate((i) => {
    i.value = '#00ff00';
    i.dispatchEvent(new Event('change'));
  });
  const eye = (await st(page)).look.palette.eye;
  expect(eye).not.toBe('#00ff00');
  expect(eye).toMatch(/^#[0-9a-f]{6}$/);
});

test('options not made yet are shown as coming soon and cannot be picked', async ({ page }) => {
  await openGame(page, '&create');
  await goStep(page, 2); // Hair
  await expect(page.locator('#creation .opt[data-id="braids"]')).toBeDisabled();
  await page.locator('#creation .opt[data-id="braids"]').click({ force: true });
  expect((await st(page)).look.hair.type).toBe('short');
});

test('cursor size is on the first screen; daylight toggles', async ({ page }) => {
  await openGame(page, '&create');
  await page.click('#creation .opt[data-id="big"]');
  expect(await page.evaluate(() => document.documentElement.dataset.cursorSize)).toBe('big');
  await page.click('#creation .light');
  expect((await st(page)).preview.light).toBe('day');
});

test('drag turns the preview, which never turns on its own; the tent screen shows the tent', async ({ page }) => {
  await openGame(page, '&create');
  await expect.poll(async () => (await st(page)).preview.builds, { timeout: 90000 }).toBeGreaterThan(0);
  const angle = async () => (await st(page)).preview.angle;
  const still = await angle();
  await page.waitForTimeout(600);
  expect(await angle()).toBe(still);
  const at = await page.locator('#creation .creation-preview').boundingBox();
  await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
  await page.mouse.down();
  await page.mouse.move(at.x + at.width / 2 + 60, at.y + at.height / 2);
  await page.mouse.up();
  expect(await angle()).toBeGreaterThan(still);
  await goStep(page, 4);
  await expect.poll(async () => (await st(page)).preview.view, { timeout: 90000 }).toBe('tent');
  const builds = (await st(page)).preview.builds;
  await page.click('#creation .opt[data-id="dome"]');
  await expect.poll(async () => (await st(page)).preview.builds, { timeout: 90000 }).toBeGreaterThan(builds);
});

test('"Enter the hollow" steps you straight in: no second intro card asking the same', async ({ page }) => {
  const { errors } = await openGame(page, '&create');
  await page.evaluate(() => __h.intro()); // as a real first visit: the intro card is up, the game not started
  await expect(page.locator('#intro')).not.toHaveClass(/off/);
  await page.click('#creation .surprise');
  await goStep(page, 5);
  await page.fill(nameBox, 'Juniper');
  await page.click('#creation .nav .enter');
  await expect(page.locator('#creation')).toHaveCount(0);
  await expect(page.locator('#intro')).toHaveClass(/off/);
  expect(errors).toEqual([]);
});
