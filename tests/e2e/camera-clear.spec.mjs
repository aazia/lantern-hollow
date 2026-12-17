// Camera clear (decisions/2026-12-16-visuals-camera-near-fade.md): standing in the plants, the view is never filled by
// a blade right at the eye. Each spot is drawn twice, with the near plane at 0.05 m (the game's) and at 0.3 m; pixels
// that differ were drawn by something nearer than 0.3 m. Walk-through plants dissolve near the eye (src/render/
// nearFade.ts), so few frames have much of that. Seeded spots: 0.35 m from a random walk-through plant, facing it.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

const SPOTS = 30,
  MIN_SPOTS = 12,
  BUDGET_MS = 120_000;
/** A frame is "filled" when more than this share of it is nearer than 0.3 m; at most MAX_FILLED such frames. */
const FILLED = 0.2,
  MAX_FILLED = 2;

test('in the plants, a blade at the eye never fills the view', async ({ page }) => {
  test.setTimeout(300_000);
  const { errors, step } = await openGame(page);
  await step(1);
  const cover = await page.evaluate(([SPOTS, BUDGET_MS]) => {
    const { camera: cam, renderer, scene } = window.__h;
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const plants = [];
    scene.traverse((o) => {
      if (o.isInstancedMesh && o.material.userData?.nearFade && o.count > 20) plants.push(o);
    });
    const W = 96, H = 54;
    // one plain draw into a small target per near plane: no reflections, no bloom (on CI's software WebGL the game's
    // whole frame costs seconds, and this test only asks what is in front of the eye)
    const rt = new window.THREE.WebGLRenderTarget(W, H);
    const grab = () => {
      renderer.setRenderTarget(rt);
      renderer.render(scene, cam);
      const px = new Uint8Array(W * H * 4);
      renderer.readRenderTargetPixels(rt, 0, 0, W, H, px);
      renderer.setRenderTarget(null);
      return px;
    };
    const m4 = new cam.matrixWorld.constructor();
    const out = [];
    const deadline = performance.now() + BUDGET_MS;
    for (let i = 0; out.length < SPOTS && i < SPOTS * 4 && performance.now() < deadline; i++) {
      const o = plants[Math.floor(rnd() * plants.length)];
      o.getMatrixAt(Math.floor(rnd() * o.count), m4);
      const px = m4.elements[12], pz = m4.elements[14], a = rnd() * 6.283;
      const x = px + Math.sin(a) * 0.35, z = pz + Math.cos(a) * 0.35;
      window.__h.set(x, z, Math.atan2(-(px - x), -(pz - z)), -0.1);
      window.__h.step(1 / 60, false);
      if (window.__h.P.y < -0.7) continue; // in the river: a swimmer's eye is at the surface, as it should be
      cam.updateMatrixWorld();
      cam.near = 0.05;
      cam.updateProjectionMatrix();
      const A = grab();
      cam.near = 0.3;
      cam.updateProjectionMatrix();
      const B = grab();
      let n = 0;
      for (let k = 0; k < A.length; k += 4)
        if (Math.abs(A[k] - B[k]) + Math.abs(A[k + 1] - B[k + 1]) + Math.abs(A[k + 2] - B[k + 2]) > 60) n++;
      out.push(n / (W * H));
    }
    cam.near = 0.05;
    cam.updateProjectionMatrix();
    rt.dispose();
    return out;
  }, [SPOTS, BUDGET_MS]);
  // bounded: on a slow machine fewer spots are measured, never fewer than MIN_SPOTS
  expect(cover.length).toBeGreaterThanOrEqual(MIN_SPOTS);
  const filled = cover.filter((c) => c > FILLED).length;
  expect(filled, `frames more than ${FILLED * 100}% filled by something within 0.3 m: ${cover.map((c) => c.toFixed(2))}`).toBeLessThanOrEqual(MAX_FILLED);
  expect(errors).toEqual([]);
});

// Camera part C (decisions/2026-12-16-visuals-camera-colliders.md): at eye height (0.4–1.4 m above the ground) a giant's
// side caps and low gills are inside its colliders, so the eye can't push into them. Rays come in from 8 sides at
// 3 heights; each point where one meets the giant must be within 0.2 m of a collider. Giants shrunk off a trail
// (giantShrinks) are left out: their stems stand on trails until trail fix part (b) moves them.
test('a giant at eye height is inside its colliders', async ({ page }) => {
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 192, height: 108 });
  const { errors, step } = await openGame(page);
  await step(1);
  const out = await page.evaluate(() => {
    const T = window.THREE,
      h = window.__h;
    const cols = h.colliders().filter((c) => c.y0 == null);
    const shrunk = h.giantShrinks();
    // the giants with their own models (batch 1 and the Moonbell): the root each named mesh hangs from
    const roots = new Set();
    h.scene.traverse((o) => {
      if (o.isMesh && /^(giant-mushroom|Moonbell$)/.test(o.name) && o.parent) roots.add(o.parent);
    });
    const giants = [...roots].map((o) => ({ o, x: o.getWorldPosition(new T.Vector3()).x, z: o.getWorldPosition(new T.Vector3()).z })).filter((g) => !shrunk.some((s) => Math.hypot(s.x - g.x, s.z - g.z) < 4));
    const rc = new T.Raycaster(),
      bad = [];
    for (const g of giants) {
      const own = [];
      g.o.traverse((m) => {
        if (m.isMesh && m.visible) own.push(m);
      });
      let ground = Infinity;
      for (let a = 0; a < 6.283; a += 0.785) ground = Math.min(ground, h.H(g.x + Math.cos(a) * 3, g.z + Math.sin(a) * 3));
      for (const dy of [0.4, 0.9, 1.4])
        for (let a = 0; a < 6.283; a += 0.785) {
          rc.set(new T.Vector3(g.x + Math.cos(a) * 8, ground + dy, g.z + Math.sin(a) * 8), new T.Vector3(-Math.cos(a), 0, -Math.sin(a)));
          rc.far = 8;
          const hit = rc.intersectObjects(own, false)[0];
          if (!hit) continue;
          let ex = Infinity;
          for (const c of cols) ex = Math.min(ex, Math.hypot(hit.point.x - c.x, hit.point.z - c.z) - c.r);
          if (ex > 0.2) bad.push(`${g.x.toFixed(1)},${g.z.toFixed(1)} +${ex.toFixed(2)} m at ${dy} m`);
        }
    }
    return { n: giants.length, bad };
  });
  expect(out.n).toBeGreaterThan(20);
  expect(out.bad).toEqual([]);
  expect(errors).toEqual([]);
});
