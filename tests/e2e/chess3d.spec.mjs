// Astra's boards in the world behind ?chess (src/ui/chess/scene.ts): both boards load with all 32 pieces in the
// start position, the near pieces at full detail, and a1 is at White's near left (one reflection, not two).
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { openGame } from './helpers.mjs';

const B = JSON.parse(readFileSync('content/world/chess-boards.json', 'utf8')).boards;
const SHOTS = process.env.CHESS_SHOTS; // a folder: also save the views for a person to look at

/** Stand at White's spot of a board, looking at its centre (forward is (−sin yaw, −cos yaw)). */
async function whiteView(page, step, draw, id, pitch) {
  const b = B[id];
  const c = Math.cos(b.rotY), s = Math.sin(b.rotY);
  const [lx, lz] = b.stand.w;
  const x = b.x + lx * c + lz * s, z = b.z - lx * s + lz * c;
  await page.evaluate(({ x, z, yaw, pitch }) => __h.set(x, z, yaw, pitch), { x, z, yaw: Math.atan2(-(b.x - x), -(b.z - z)), pitch });
  await step(3);
  if (SHOTS) await draw(2);
}

test('both boards load, 32 pieces each in the start position, near pieces detailed', async ({ page }) => {
  test.setTimeout(240000);
  const { errors, step, draw } = await openGame(page, '&chess');
  if (SHOTS) await page.addStyleTag({ content: 'body > :not(canvas) { visibility: hidden !important; }' });
  await expect.poll(() => page.evaluate(() => __h.chess3d().loaded), { timeout: 120000 }).toBe(true);
  await whiteView(page, step, draw, 'heartwood', -0.35);
  const s = await page.evaluate(() => __h.chess3d());
  expect(s.failed).toBe(false);
  expect(s.boards.heartwood.pieces).toBe(32);
  expect(s.boards.heartwood.near).toBe(32);
  if (SHOTS) await page.locator('canvas').first().screenshot({ path: `${SHOTS}/heartwood-white.png` });
  await whiteView(page, step, draw, 'bone', -0.25);
  expect((await page.evaluate(() => __h.chess3d())).boards.bone.pieces).toBe(32);
  if (SHOTS) await page.locator('canvas').first().screenshot({ path: `${SHOTS}/bone-white.png` });
  expect(errors).toEqual([]);
});

/** Brightness (0–255) of the drawn canvas at screen points given in −1…1 (y up). */
async function brightness(page, pts) {
  const png = (await page.locator('canvas').first().screenshot()).toString('base64');
  return page.evaluate(
    async ({ png, pts }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${png}`;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const g = c.getContext('2d');
      g.drawImage(img, 0, 0);
      return pts.map(({ x, y }) => {
        const px = Math.round(((x + 1) / 2) * (c.width - 1)),
          py = Math.round(((1 - y) / 2) * (c.height - 1));
        const d = g.getImageData(px - 2, py - 2, 5, 5).data;
        let s = 0;
        for (let i = 0; i < d.length; i += 4) s += (d[i] + d[i + 1] + d[i + 2]) / 3;
        return s / (d.length / 4);
      });
    },
    { png, pts },
  );
}

test('a1 is the dark square at White\'s near left (one reflection, not two)', async ({ page }) => {
  test.setTimeout(240000);
  const { errors, step, draw } = await openGame(page, '&chess');
  await page.addStyleTag({ content: 'body > :not(canvas) { visibility: hidden !important; }' });
  await expect.poll(() => page.evaluate(() => __h.chess3d().loaded), { timeout: 120000 }).toBe(true);
  await whiteView(page, step, draw, 'heartwood', -1.2);
  await draw(2);
  if (SHOTS) await page.locator('canvas').first().screenshot({ path: `${SHOTS}/heartwood-down.png` });
  const at = (sq) => page.evaluate((sq) => __h.chessSquare('heartwood', sq), sq);
  const [a1, h1, a8, a3, b3, a4] = await Promise.all(['a1', 'h1', 'a8', 'a3', 'b3', 'a4'].map(at));
  // geometry: from White's side the a-file is on the left, rank 1 nearest (lowest on screen)
  expect(a1.front && h1.front).toBe(true);
  expect(a1.x).toBeLessThan(h1.x);
  expect(a1.y).toBeLessThan(a8.y);
  // colour: the empty third rank alternates dark (a3, like a1) and light (b3); a4 is light too
  const [da3, lb3, la4] = await brightness(page, [a3, b3, a4]);
  expect(da3).toBeLessThan(lb3);
  expect(da3).toBeLessThan(la4);
  expect(errors).toEqual([]);
});
