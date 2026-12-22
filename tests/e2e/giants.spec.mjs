// Batch 1 giant mushrooms (assets/models/giants/, src/world/models.ts): three levels of detail that switch at 30 m
// and 60 m from the camera, one level shown at a time, the same giants and solids whatever level shows; the old
// Blender set still loads with ?giants=old (Azia's comparison, and the rollback).
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

/** The giants (LOD objects) and, for each, which level is visible. */
const giants = (page) =>
  page.evaluate(() =>
    __h.scene.children
      .filter((o) => o.isLOD)
      .map((o) => ({ x: o.position.x, z: o.position.z, shown: o.levels.map((l) => l.object.visible) })),
  );

test('walking away from a giant and back: level 0, 1, 2 at 30 m and 60 m, one level at a time, nothing doubles', async ({ page }) => {
  const { errors, draw } = await openGame(page);
  await draw(2);
  const all = await giants(page);
  expect(all.length).toBe(75); // 21 along the river and 54 scattered, as before
  const nCol = (await page.evaluate(() => __h.colliders())).length;
  // the giant by the dance ground; walk out along +z (the arrival side) and back
  const g = all.reduce((a, b) => (Math.hypot(b.x + 2.8, b.z - 83) < Math.hypot(a.x + 2.8, a.z - 83) ? b : a));
  const at = async (d) => {
    await page.evaluate(([x, z]) => __h.set(x, z, 0, 0), [g.x + 0.01, g.z + d]);
    await draw(2);
    const me = (await giants(page)).find((o) => Math.abs(o.x - g.x) < 1e-6 && Math.abs(o.z - g.z) < 1e-6);
    // the camera is at eye height above the ground and a little behind the player: measure from the camera itself
    const cd = await page.evaluate(([x, z]) => Math.hypot(__h.camera.position.x - x, __h.camera.position.z - z), [g.x, g.z]);
    return { cd, shown: me.shown };
  };
  for (const d of [12, 25, 35, 50, 70, 90, 70, 50, 35, 25, 12]) {
    const { cd, shown } = await at(d);
    expect(shown.filter(Boolean), `one level at ${d} m`).toHaveLength(1);
    const want = cd < 30 ? 0 : cd < 60 ? 1 : 2;
    // within a metre of a switch the camera's height decides; skip those
    if (Math.abs(cd - 30) > 1 && Math.abs(cd - 60) > 1) expect(shown.indexOf(true), `level at ${cd.toFixed(1)} m`).toBe(want);
  }
  expect((await giants(page)).length).toBe(75);
  expect((await page.evaluate(() => __h.colliders())).length).toBe(nCol);
  expect(errors).toEqual([]);
});

test('?giants=old loads the Blender giants: no levels of detail, no console errors', async ({ page }) => {
  const { errors, draw } = await openGame(page, '&giants=old');
  await draw(2);
  expect((await giants(page)).length).toBe(0);
  expect(errors).toEqual([]);
});

// The gills light from inside (Azia's pick B, decisions/2026-12-16-visuals-giants-batch-1.md); ?gills=old keeps the
// painted gills as they were.
for (const [q, on] of [['', true], ['&gills=old', false]])
  test(`giant gills light from inside${q ? ' (' + q.slice(1) + ': off)' : ''}`, async ({ page }) => {
    const { errors, step } = await openGame(page, q);
    await step(1);
    const keys = await page.evaluate(() => {
      const out = new Set();
      __h.scene.traverse((o) => {
        if (o.isMesh && !o.isInstancedMesh && o.material?.customProgramCacheKey) {
          const k = o.material.customProgramCacheKey();
          if (k.includes('under')) out.add(k.includes('"c":') ? 'gill' : 'plain');
        }
      });
      return [...out];
    });
    expect(keys).toEqual([on ? 'gill' : 'plain']);
    expect(errors).toEqual([]);
  });
test('heights by location (content/world/giants.json): 7–41 m, each in its zone, no cap low over a bridge or a place', async ({ page }) => {
  const { errors, draw } = await openGame(page);
  await draw(2);
  const r = await page.evaluate(() => ({ hs: __h.giantHeights() }));
  expect(r.hs.length).toBe(75);
  for (const g of r.hs) {
    expect(g.h, `${g.x},${g.z}`).toBeGreaterThanOrEqual(7);
    expect(g.h, `${g.x},${g.z}`).toBeLessThanOrEqual(41);
  }
  // the green parasol stands at 0.7 of its zone's height (Azia: smaller), never under 7 m
  const ps = r.hs.filter((g) => g.type === 'parasol');
  expect(ps.length).toBeGreaterThan(3);
  for (const g of ps) expect(g.h).toBeLessThanOrEqual(41 * 0.7 + 0.01);
  // the river reads tallest, the grove shorter, and the zones are all there
  const med = (zone) => {
    // the parasol stands shorter than its zone (kindScale), so it is left out of the zone medians
    const v = r.hs.filter((g) => g.zone === zone && g.type !== 'parasol').map((g) => g.h).sort((a, b) => a - b);
    return v[v.length >> 1];
  };
  expect(med('river')).toBeGreaterThan(med('meadow'));
  expect(med('meadow')).toBeGreaterThan(med('grove'));
  // caps: every giant's cap (its underside and reach, measured in the world) clears bridge decks and places by 6 m
  // Azia: the two giants whose caps hung over the cooking fire and Palm Court moved just far enough to clear
  const low = await page.evaluate(() => __h.giantOverhangs());
  const moves = await page.evaluate(() => __h.giantMoves());
  // two step off a bridge or a place; three more land clear of the chess sites (decisions 2026-12-17-visuals-chess-sites)
  const own = moves.filter((m) => !m.site);
  expect(own).toHaveLength(2);
  for (const m of own) expect(Math.hypot(m.to[0] - m.from[0], m.to[1] - m.from[1])).toBeLessThan(6);
  expect(moves.filter((m) => m.site)).toHaveLength(3);
  expect(low).toEqual([]);
  expect(errors).toEqual([]);
});

test('?heights=old keeps the old random heights', async ({ page }) => {
  const { errors, draw } = await openGame(page, '&heights=old');
  await draw(2);
  expect(await page.evaluate(() => __h.giantHeights().length)).toBe(0);
  expect(errors).toEqual([]);
});
