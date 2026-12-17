// Solid things (decisions/2026-12-16-visuals-thin-solids.md): mushrooms and puffballs at least solidFrom tall have a
// collider at their foot and stay drawn in claimed camps; the woodpile and a washing-line post stop you.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';
import COLLIDERS from '../../content/world/colliders.json' with { type: 'json' };

const PLAYER_R = 0.3;
const near = (x, z, r) => COLLIDERS.find((c) => Math.abs(c.x - x) < 1e-3 && Math.abs(c.z - z) < 1e-3 && Math.abs(c.r - r) < 1e-3);

/** Stand `d` m from (x, z) on the side `from` (radians), face it, hold ↑ for 3 s; the closest you came. */
async function walkInto(page, step, [x, z], from, d = 1.6) {
  const sx = x + Math.sin(from) * d,
    sz = z + Math.cos(from) * d;
  const yaw = Math.atan2(-(x - sx), -(z - sz)); // forward is (−sin yaw, −cos yaw)
  await page.evaluate(([sx, sz, yaw]) => __h.set(sx, sz, yaw, 0), [sx, sz, yaw]);
  await step(10);
  await page.waitForTimeout(400);
  await page.keyboard.down('ArrowUp');
  let closest = Infinity;
  for (let i = 0; i < 36; i++) {
    const p = await page.evaluate(() => { for (let k = 0; k < 5; k++) __h.step(1 / 60, false); return [__h.P.x, __h.P.z]; });
    closest = Math.min(closest, Math.hypot(p[0] - x, p[1] - z));
  }
  await page.keyboard.up('ArrowUp');
  return closest;
}

test('tall mushrooms and puffballs each have a collider at their foot, in meshes the dawn clearing leaves alone', async ({ page }) => {
  test.setTimeout(120_000);
  const { errors } = await openGame(page);
  const solid = await page.evaluate(() => {
    const out = {};
    __h.scene.traverse((o) => {
      if (!o.isInstancedMesh || !o.name.startsWith('solid')) return;
      const m = new o.matrixWorld.constructor(), pts = [];
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); pts.push([m.elements[12], m.elements[14], Math.hypot(m.elements[0], m.elements[2])]); }
      out[o.name] = { pts, clearable: !!o.material.userData.clearable };
    });
    return out;
  });
  expect(Object.keys(solid).sort()).toEqual(['solidCaps', 'solidPuffballs', 'solidStems']);
  for (const k of Object.keys(solid)) expect(solid[k].clearable, `${k} is not cleared at dawn`).toBe(false);
  expect(solid.solidStems.pts.length).toBeGreaterThan(50);
  for (const k of ['solidStems', 'solidPuffballs'])
    for (const [x, z] of solid[k].pts)
      expect(COLLIDERS.some((c) => Math.abs(c.x - x) < 1e-3 && Math.abs(c.z - z) < 1e-3), `${k} at ${x.toFixed(2)}, ${z.toFixed(2)}`).toBe(true);
  expect(errors).toEqual([]);
});

test('the woodpile and a lantern post stop you; a post by a trail does not', async ({ page }) => {
  test.setTimeout(120_000);
  const { errors, step } = await openGame(page);
  const pile = near(24.6977, 67.2, 0.22);
  const post = near(22.8462, 76.4959, 0.06);
  expect(pile && post, 'the woodpile and the lantern post are in colliders.json').toBeTruthy();
  // thin solids by a trail aren't solid (decisions/2026-12-16-visuals-trail-fix.md): the washing line's post beside
  // the plank-bridge trail
  expect(near(17.9748, 72.6, 0.08), 'the washing-line post by the trail').toBeFalsy();
  // side-on to the woodpile (its logs lie along x, so come from −z toward the middle one), then toward the post
  const a = await walkInto(page, step, [pile.x, pile.z], Math.PI);
  expect(a, 'stopped at the woodpile').toBeGreaterThan(pile.r + PLAYER_R - 0.03);
  expect(a, 'and walked right up to it').toBeLessThan(pile.r + PLAYER_R + 0.15);
  const b = await walkInto(page, step, [post.x, post.z], -Math.PI / 2);
  expect(b, 'stopped at the post').toBeGreaterThan(post.r + PLAYER_R - 0.03);
  expect(errors).toEqual([]);
});
