// Every control in CLAUDE.md §3, driven with real key and mouse events. Frames are stepped by hand (?shot); the
// double-tap window is measured on the events' own timestamps, so real waits between presses matter here.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

const P = (page) => page.evaluate(() => ({ x: __h.P.x, z: __h.P.z, y: __h.P.y, vy: __h.P.vy, ground: __h.P.ground, eye: __h.P.eye, vx: __h.P.vx, vz: __h.P.vz }));

test('← and → turn the view; ↑ walks forward; Shift runs', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(5);
  const y0 = await page.evaluate(() => __h.yaw());
  await page.keyboard.down('ArrowLeft'); await step(30); await page.keyboard.up('ArrowLeft');
  const y1 = await page.evaluate(() => __h.yaw());
  expect(y1).toBeGreaterThan(y0 + 0.3);
  await page.keyboard.down('ArrowRight'); await step(60); await page.keyboard.up('ArrowRight'); await step(20);
  expect(await page.evaluate(() => __h.yaw())).toBeLessThan(y1 - 0.5);
  const a = await P(page);
  await page.keyboard.down('ArrowUp'); await step(60);
  const walk = await P(page);
  const yaw = await page.evaluate(() => __h.yaw());
  // moved, and in the direction it faces
  const dx = walk.x - a.x, dz = walk.z - a.z;
  expect(Math.hypot(dx, dz)).toBeGreaterThan(1);
  expect((dx * -Math.sin(yaw) + dz * -Math.cos(yaw)) / Math.hypot(dx, dz)).toBeGreaterThan(0.8);
  const vWalk = Math.hypot(walk.vx, walk.vz);
  await page.keyboard.down('ShiftLeft'); await step(60);
  const run = await P(page);
  await page.keyboard.up('ShiftLeft'); await page.keyboard.up('ArrowUp');
  expect(Math.hypot(run.vx, run.vz)).toBeGreaterThan(vWalk * 1.5);
  expect(errors).toEqual([]);
});

test('a quick double-tap of ↑ jumps', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(5);
  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(80);
  await page.keyboard.down('ArrowUp');
  await step(1);
  const p = await P(page);
  expect(p.ground).toBe(false);
  expect(p.vy).toBeGreaterThan(0);
  await page.keyboard.up('ArrowUp');
  expect(errors).toEqual([]);
});

test('a slow double press of ↑ does NOT jump', async ({ page }) => {
  const { step } = await openGame(page);
  await step(5);
  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(450);
  await page.keyboard.down('ArrowUp');
  for (let i = 0; i < 20; i++) { await step(1); expect((await P(page)).vy).toBeLessThanOrEqual(0); }
  await page.keyboard.up('ArrowUp');
});

test('holding ↑ (with key repeat) never jumps', async ({ page }) => {
  const { step } = await openGame(page);
  await step(5);
  await page.keyboard.down('ArrowUp');
  for (let i = 0; i < 15; i++) {
    await page.waitForTimeout(40);
    await page.keyboard.down('ArrowUp'); // Playwright sends these as repeat: true, like a held key
    await step(1);
    expect((await P(page)).vy).toBeLessThanOrEqual(0);
  }
  await page.keyboard.up('ArrowUp');
});

test('Space, W, A, S, D, C and E do not move or jump you', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(5);
  const a = await P(page);
  const yaw = await page.evaluate(() => __h.yaw());
  for (const k of ['Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyC', 'KeyE']) {
    await page.keyboard.down(k); await step(15); await page.keyboard.up(k);
  }
  const b = await P(page);
  expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeLessThan(0.01);
  expect(b.eye).toBeCloseTo(a.eye, 2);
  expect(await page.evaluate(() => __h.yaw())).toBeCloseTo(yaw, 5);
  expect(errors).toEqual([]);
});

test('↓ crouches on land while held, lowers the eye and slows walking; no jumping while crouched', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(10);
  const stand = (await P(page)).eye;
  await page.keyboard.down('ArrowDown');
  await step(60);
  expect((await P(page)).eye).toBeLessThan(stand - 0.3);
  await page.keyboard.down('ArrowUp'); await step(60);
  const v = await P(page);
  expect(Math.hypot(v.vx, v.vz)).toBeLessThan(1.5);
  await page.keyboard.up('ArrowUp');
  await page.waitForTimeout(60);
  await page.keyboard.press('ArrowUp'); // double-tap while crouched
  await step(2);
  expect((await P(page)).ground).toBe(true);
  await page.keyboard.up('ArrowDown');
  await step(60);
  expect((await P(page)).eye).toBeGreaterThan(stand - 0.02);
  expect(errors).toEqual([]);
});

test('↓ in the river dives; underwater ↑ swims, ↓ sinks, double-tap-hold ↑ rises, swimming to the top surfaces', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await page.evaluate(() => { const z = 100; __h.set(__h.rx(z), z, 0, 0.05); });
  await step(2);
  await page.keyboard.press('ArrowDown');
  await step(41); // the fade: the switch comes 39 steps (0.65 s of game time) after the step that starts it
  expect(await page.evaluate(() => __h.mode())).toBe('uw');
  const U = () => page.evaluate(() => ({ x: __h.U.x, y: __h.U.y, z: __h.U.z }));
  await page.evaluate(() => __h.uwSet(0, 9, 30, 0, -0.12));
  await step(1);
  let a = await U();
  await page.keyboard.down('ArrowUp'); await step(60); await page.keyboard.up('ArrowUp');
  let b = await U();
  expect(a.z - b.z).toBeGreaterThan(1); // yaw 0 faces -z
  a = b;
  await page.keyboard.down('ArrowDown'); await step(60); await page.keyboard.up('ArrowDown');
  b = await U();
  expect(b.y).toBeLessThan(a.y - 0.5);
  a = b;
  await page.waitForTimeout(400); // so the earlier ↑ doesn't pair with the next tap
  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(80);
  await page.keyboard.down('ArrowUp');
  expect(await page.evaluate(() => __h.ctl())).toMatchObject({ forward: true, rise: true });
  await step(120); // starts from the sinking momentum
  b = await U();
  expect(b.y).toBeGreaterThan(a.y + 1);
  expect(await page.evaluate(() => __h.U.vy)).toBeGreaterThan(1);
  await page.keyboard.up('ArrowUp');
  // swim to the top: surfacing takes the fade (0.65 s of game time, 39 steps)
  await page.evaluate(() => __h.uwSet(0, 25, 0, 0, 0));
  await step(5);
  expect(await page.evaluate(() => __h.mode())).toBe('uw'); // still fading
  await step(36);
  expect(await page.evaluate(() => __h.mode())).toBe('land');
  expect(errors).toEqual([]);
});

/** Stand 1.6 m from the first goblin, facing it. */
async function faceGoblin(page, step) {
  await step(1);
  await page.evaluate(() => {
    const g = __h.people().find((w) => w.kind === 'Goblin');
    const px = g.x + 1.6, pz = g.z;
    __h.set(px, pz, Math.atan2(-(g.x - px), -(g.z - pz)), 0.05);
  });
  await step(1);
}

test('Space talks to the person in front of you; walking away, a click outside, Space or Esc closes it', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await faceGoblin(page, step);
  await page.keyboard.press('Space');
  await expect(page.locator('#talk')).toBeVisible();
  await expect(page.locator('#talk b')).toContainText('Goblin · ');
  expect(await page.evaluate(() => __h.P.ground)).toBe(true); // Space never jumps
  // a click inside keeps it open, a click outside closes it
  await page.click('#talk');
  await expect(page.locator('#talk')).toBeVisible();
  await page.mouse.click(30, 30);
  await expect(page.locator('#talk')).toBeHidden();
  await page.keyboard.press('Space');
  await expect(page.locator('#talk')).toBeVisible();
  await page.keyboard.press('Space');
  await expect(page.locator('#talk')).toBeHidden();
  await page.keyboard.press('Space');
  await page.keyboard.press('Escape');
  await expect(page.locator('#talk')).toBeHidden();
  await page.keyboard.press('Space');
  await expect(page.locator('#talk')).toBeVisible();
  await page.evaluate(() => { __h.P.x += 8; });
  await step(1);
  await expect(page.locator('#talk')).toBeHidden();
  expect(await page.evaluate(() => __h.ui())).toBe('none');
  expect(errors).toEqual([]);
});

test('Space with nobody in front does nothing', async ({ page }) => {
  const { step } = await openGame(page);
  await page.evaluate(() => __h.set(__h.rx(-150) - 20, -150, 0, 0.05));
  await step(1);
  await page.keyboard.press('Space');
  await step(1);
  expect(await page.evaluate(() => __h.ui())).toBe('none');
});

test('Enter opens chat; arrows typed there do not move you; Enter sends; a click outside closes', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(5);
  await page.keyboard.press('Enter');
  const input = page.locator('#chat input');
  await expect(input).toBeVisible();
  await expect(input).toBeFocused();
  const a = await P(page);
  await page.keyboard.down('ArrowUp'); await step(30); await page.keyboard.up('ArrowUp');
  const b = await P(page);
  expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeLessThan(0.01);
  await page.keyboard.type('hello <b>there</b>');
  await page.keyboard.press('Enter');
  await expect(input).toBeHidden();
  await expect(page.locator('#chat-log p').last()).toHaveText('You: hello <b>there</b>'); // text, never HTML
  await page.keyboard.press('Enter');
  await expect(input).toBeVisible();
  await page.mouse.click(640, 200);
  await expect(input).toBeHidden();
  // and movement works again
  await page.keyboard.down('ArrowUp'); await step(30); await page.keyboard.up('ArrowUp');
  const c = await P(page);
  expect(Math.hypot(c.x - b.x, c.z - b.z)).toBeGreaterThan(0.3);
  expect(errors).toEqual([]);
});

test('the mouse never turns the view or locks the pointer, and the cursor is never hidden', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(2);
  const before = await page.evaluate(() => [__h.yaw(), __h.pitch()]);
  await page.mouse.move(400, 300);
  await page.mouse.down();
  await page.mouse.move(700, 450, { steps: 10 });
  await page.mouse.up();
  await page.mouse.move(200, 100, { steps: 10 });
  await step(2);
  expect(await page.evaluate(() => [__h.yaw(), __h.pitch()])).toEqual(before);
  expect(await page.evaluate(() => document.pointerLockElement)).toBeNull();
  const cursors = () => page.evaluate(() =>
    ['body', 'canvas', '#qual', '#snd', '#talk', '#chat input', '#actions', '#inventory', '#bagBtn', '#fsBtn', '#setBtn', '#settings'].map((s) => {
      const e = document.querySelector(s);
      return e ? getComputedStyle(e).cursor : 'missing:' + s;
    }).filter((c) => c === 'none' || c.startsWith('missing:') && !/talk|chat|actions|inventory|settings/.test(c)));
  expect(await cursors()).toEqual([]);
  await faceGoblin(page, step);
  await page.keyboard.press('Space');
  expect(await cursors()).toEqual([]);
  await page.keyboard.press('Space');
  await page.keyboard.press('Enter');
  expect(await cursors()).toEqual([]);
  expect(errors).toEqual([]);
});

test('the intro lists the arrow-key controls', async ({ page }) => {
  await openGame(page);
  const keys = await page.locator('#keys').textContent();
  expect(keys).toContain('double-tap ↑ to jump');
  expect(keys).toContain('A for things to do here');
  expect(keys).not.toMatch(/WASD|mouse to look/);
});
