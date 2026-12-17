// Settler creation (settler-creation.md, accounts.md §17 step 5), opened with ?create. The rules are shared/settler.ts;
// these check the screens: keys and mouse, Skip, Surprise me, clamped colours, "coming soon", names, text stays text,
// cursor size on screen 1, reduced motion, and that the game's own keys sleep meanwhile.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

const st = (page) => page.evaluate(() => __h.creation.state());
const result = (page) => page.evaluate(() => __h.creation.result());
const stepIs = async (page, n) => expect.poll(async () => (await st(page)).step).toBe(n);
// the first-login notices come before creation (src/ui/notices.ts, tests/e2e/notices.spec.mjs): already read here
test.beforeEach(({ page }) => page.addInitScript(() => localStorage.setItem('lh_notices_seen', '1')));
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

test('keys only: 1–9 pick, Enter goes on, the name is typed, Enter finishes', async ({ page }) => {
  const { errors } = await openGame(page, '&create');
  await page.keyboard.press('Digit5'); // Ogre-kin
  expect((await st(page)).look.kin).toBe('ogre-kin');
  for (let n = 2; n <= 9; n++) {
    await page.keyboard.press('Enter');
    await stepIs(page, n);
  }
  await page.locator('#creation .field input').first().focus();
  await page.keyboard.type('Wren Ashby');
  await page.keyboard.press('Enter');
  await stepIs(page, 10);
  await page.keyboard.press('Enter');
  await expect(page.locator('#creation')).toHaveCount(0);
  const r = await result(page);
  expect(r.name).toBe('Wren Ashby');
  expect(r.look.kin).toBe('ogre-kin');
  expect(r.look.parts.map((p) => p.type)).toContain('ear.ogre');
  expect(await page.evaluate(() => __h.ui())).toBe('none');
  expect(errors).toEqual([]);
});

test('mouse: Skip everywhere reaches the end; with no name it says so and links back', async ({ page }) => {
  await openGame(page, '&create');
  for (let n = 1; n < 10; n++) await page.click('#creation .nav .skip');
  await stepIs(page, 10);
  await page.click('#creation .nav .enter');
  await expect(page.locator('#creation .problems li')).toContainText('Name');
  await page.click('#creation .problems .fix');
  await stepIs(page, 9);
  await page.fill('#creation .field input >> nth=0', 'Hank');
  await expect(page.locator('#creation .problem')).toHaveText('that name belongs to someone in the hollow');
  await page.fill('#creation .field input >> nth=0', 'Juniper');
  await expect(page.locator('#creation .problem')).toHaveText('');
  await page.fill('#creation .field input >> nth=1', '<img src=x onerror=alert(1)>  a  far shore');
  await page.click('#creation .nav .next');
  await page.click('#creation .nav .enter');
  const r = await result(page);
  expect(r.driftedFrom).toBe('<img src=x onerror=alert(1)> a far shore'); // text, whitespace tidied
  expect(r.leavingBehind).toBe('');
  expect(await page.locator('img[src="x"]').count()).toBe(0);
});

test('Surprise me fills a new, valid settler; Back keeps the step', async ({ page }) => {
  await openGame(page, '&create');
  await page.click('#creation .nav .next');
  const before = (await st(page)).look;
  await page.evaluate(() => __h.creation.seed(42));
  await page.click('#creation .surprise');
  const after = (await st(page)).look;
  expect(after).not.toEqual(before);
  expect((await st(page)).step).toBe(2);
  await page.click('#creation .nav .back');
  await stepIs(page, 1);
});

test('a free colour outside the hollow range is pulled into it; swatches have names', async ({ page }) => {
  await openGame(page, '&create');
  await goStep(page, 4);
  await expect(page.locator('#creation .swatch[aria-label="sage"]')).toHaveCount(1);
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
  // glow stays warm even if you pick blue
  await page.locator('#creation fieldset:has(legend:text-is("Glow")) input.free').evaluate((i) => {
    i.value = '#2040ff';
    i.dispatchEvent(new Event('change'));
  });
  const glow = (await st(page)).look.palette.glow;
  const [r, , b] = [1, 3, 5].map((k) => parseInt(glow.slice(k, k + 2), 16));
  expect(r).toBeGreaterThan(b);
});

test('options not made yet are shown as coming soon and cannot be picked; kin parts follow the kin', async ({ page }) => {
  await openGame(page, '&create');
  await page.keyboard.press('Digit4'); // Moth-kin: a ruff that isn't made yet
  await expect(page.locator('#creation .opt:has-text("coming soon")').first()).toBeDisabled();
  await page.keyboard.press('Digit2'); // Fae-touched: optional small wings
  await page.click('#creation fieldset:has(legend:text-is("Fae")) .opt[data-id="on"]');
  expect((await st(page)).look.parts.map((p) => p.type)).toContain('wings.fae');
  await page.keyboard.press('Digit1'); // Drifter: the wings go with the kin
  expect((await st(page)).look.parts.map((p) => p.type)).not.toContain('wings.fae');
  await goStep(page, 5); // Hair
  await expect(page.locator('#creation .opt[data-id="braids"]')).toBeDisabled();
  await page.locator('#creation .opt[data-id="braids"]').click({ force: true });
  expect((await st(page)).look.hair.type).toBe('short');
});

test('cursor size is on the first screen; daylight toggles; reduced motion stops the turntable', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openGame(page, '&create');
  await page.click('#creation .opt[data-id="big"]');
  expect(await page.evaluate(() => document.documentElement.dataset.cursorSize)).toBe('big');
  await page.click('#creation .light');
  expect((await st(page)).preview.light).toBe('day');
  expect((await st(page)).preview.spinning).toBe(false);
});

test('"Enter the hollow" steps you straight in: no second intro card asking the same', async ({ page }) => {
  const { errors } = await openGame(page, '&create');
  await page.evaluate(() => __h.intro()); // as a real first visit: the intro card is up, the game not started
  await expect(page.locator('#intro')).not.toHaveClass(/off/);
  await page.click('#creation .surprise');
  await goStep(page, 9);
  await page.fill('#creation .field input >> nth=0', 'Juniper');
  await page.click('#creation .nav .next');
  await page.click('#creation .nav .enter');
  await expect(page.locator('#creation')).toHaveCount(0);
  await expect(page.locator('#intro')).toHaveClass(/off/);
  expect(errors).toEqual([]);
});
