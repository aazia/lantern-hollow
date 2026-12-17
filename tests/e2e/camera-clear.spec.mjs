// Camera clear (decisions/2026-12-16-visuals-camera-near-fade.md): standing in the plants, the view is never filled by
// a blade right at the eye. Each spot is drawn twice, with the near plane at 0.05 m (the game's) and at 0.3 m; pixels
// that differ were drawn by something nearer than 0.3 m. Walk-through plants dissolve near the eye (src/render/
// nearFade.ts), so few frames have much of that. Seeded spots: 0.35 m from a random walk-through plant, facing it.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

const SPOTS = 30;
/** A frame is "filled" when more than this share of it is nearer than 0.3 m; at most MAX_FILLED such frames. */
const FILLED = 0.2,
  MAX_FILLED = 2;

test('in the plants, a blade at the eye never fills the view', async ({ page }) => {
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 192, height: 108 });
  const { errors, step } = await openGame(page);
  await step(1);
  const cover = await page.evaluate((SPOTS) => {
    const { camera: cam, renderer, scene } = window.__h;
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const plants = [];
    scene.traverse((o) => {
      if (o.isInstancedMesh && o.material.userData?.nearFade && o.count > 20) plants.push(o);
    });
    const W = 96, H = 54;
    const c2 = document.createElement('canvas');
    c2.width = W;
    c2.height = H;
    const g = c2.getContext('2d', { willReadFrequently: true });
    const grab = () => {
      g.drawImage(renderer.domElement, 0, 0, W, H);
      return g.getImageData(0, 0, W, H).data;
    };
    const m4 = new cam.matrixWorld.constructor();
    const out = [];
    for (let i = 0; out.length < SPOTS && i < SPOTS * 4; i++) {
      const o = plants[Math.floor(rnd() * plants.length)];
      o.getMatrixAt(Math.floor(rnd() * o.count), m4);
      const px = m4.elements[12], pz = m4.elements[14], a = rnd() * 6.283;
      const x = px + Math.sin(a) * 0.35, z = pz + Math.cos(a) * 0.35;
      window.__h.set(x, z, Math.atan2(-(px - x), -(pz - z)), -0.1);
      window.__h.step(1 / 60, false);
      if (window.__h.P.y < -0.7) continue; // in the river: a swimmer's eye is at the surface, as it should be
      cam.near = 0.05;
      cam.updateProjectionMatrix();
      window.__h.step(0, true);
      const A = grab();
      cam.near = 0.3;
      cam.updateProjectionMatrix();
      window.__h.step(0, true);
      const B = grab();
      let n = 0;
      for (let k = 0; k < A.length; k += 4)
        if (Math.abs(A[k] - B[k]) + Math.abs(A[k + 1] - B[k + 1]) + Math.abs(A[k + 2] - B[k + 2]) > 60) n++;
      out.push(n / (W * H));
    }
    cam.near = 0.05;
    cam.updateProjectionMatrix();
    return out;
  }, SPOTS);
  expect(cover.length).toBe(SPOTS);
  const filled = cover.filter((c) => c > FILLED).length;
  expect(filled, `frames more than ${FILLED * 100}% filled by something within 0.3 m: ${cover.map((c) => c.toFixed(2))}`).toBeLessThanOrEqual(MAX_FILLED);
  expect(errors).toEqual([]);
});
