// Astra's small growth, batch 2 v2 (decisions/2026-12-16-visuals-astra-growth.md): every plant the world scatters is
// drawn as one of Astra's models at the old plant's place; levels of detail per plant by distance; ?growth=old draws
// the old kit instead.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

const stats = (page) => page.evaluate(() => __h.growthStats());
const total = (s, prefix) => s.filter((g) => g.name.startsWith(prefix)).reduce((n, g) => n + g.n, 0);

test('every subject is drawn, each plant once, at a level of detail by distance', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(2);
  const s = await stats(page);
  for (const id of ['grass', 'fern', 'lavender-spike', 'coral-bloom', 'puffball', 'lantern-flower', 'dandelion',
    'dandelion-orb-pod', 'bell-flower', 'hanging-vines', 'canopy', 'river-plants-lily-pad', 'river-plants-lotus',
    'river-plants-reeds', 'path-glow', 'embercaps-single', 'embercaps-button', 'embercaps-spire'])
    expect(total(s, id + '|'), id).toBeGreaterThan(0);
  // High quality: every plant at exactly one level
  for (const g of s) expect(g.lods.reduce((a, b) => a + b, 0), g.name).toBe(g.n);
  // the little mushrooms: as many as the old stems (346 plain and 426 solid), the dance ring among them
  expect(total(s, 'embercaps-')).toBe(346 + 426);
  // walking 60 m moves plants between levels
  const before = s.find((g) => g.name === 'grass|')?.lods;
  await page.evaluate(() => { const P = __h.P; __h.set(P.x + 40, P.z + 45, 0, 0); });
  await step(2);
  const after = (await stats(page)).find((g) => g.name === 'grass|')?.lods;
  expect(after).not.toEqual(before);
  expect(errors).toEqual([]);
});

test('the dance ring keeps its red embercaps (21 on land); the scattered ones are tinted', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(2);
  const n = await page.evaluate(() => {
    let red = 0, tinted = 0;
    __h.scene.traverse((o) => {
      if (!o.isInstancedMesh || !o.name.startsWith('growth:embercaps')) return;
      for (let i = 0; i < o.count; i++) {
        const c = { r: o.instanceColor.array[i * 3], g: o.instanceColor.array[i * 3 + 1], b: o.instanceColor.array[i * 3 + 2] };
        if (c.r + c.g + c.b >= 2.97) red++; else tinted++;
      }
    });
    return { red, tinted };
  });
  // 5 of the ring's 26 places sit below the water line and have never been drawn (the old ring skipped them too)
  expect(n.red).toBe(21);
  expect(n.tinted).toBe(751);
  expect(errors).toEqual([]);
});

test('Low quality draws half the thinnable plants (grass, ferns, river plants) and all the rest', async ({ page }) => {
  const { errors, step } = await openGame(page, '&q=low');
  await page.evaluate(() => __h.setQuality('low', false));
  await step(2);
  const s = await stats(page);
  const drawn = (name) => s.find((g) => g.name === name)?.lods.reduce((a, b) => a + b, 0);
  const g = s.find((x) => x.name === 'grass|');
  expect(drawn('grass|')).toBe(Math.ceil(g.n / 2));
  const l = s.find((x) => x.name === 'lantern-flower|');
  expect(drawn('lantern-flower|')).toBe(l.n);
  expect(errors).toEqual([]);
});

test('?growth=old: no growth meshes, the old kit instead', async ({ page }) => {
  const { errors, step } = await openGame(page, '&growth=old');
  await step(2);
  expect(await stats(page)).toEqual([]);
  expect(await page.evaluate(() => !!__h.scene.getObjectByName('pathGlow'))).toBe(true);
  expect(errors).toEqual([]);
});
