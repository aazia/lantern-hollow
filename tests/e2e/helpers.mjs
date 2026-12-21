// Opens the game in test mode (?shot: frozen clock, frames stepped by hand) and collects errors.
export async function openGame(page, query = '') {
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(e.message));
  // &underwater: the reef is left out of v1 (src/ui/features.ts) but its tests still dive
  await page.goto('/index.html?shot&underwater' + query);
  await page.waitForFunction(() => window.__ready === 1, null, { timeout: 90000 });
  // n frames of game logic, not drawn: these tests check behaviour, and on CI's software WebGL every drawn frame
  // costs seconds (most of the suite's time went there). Drawing is covered by render.spec.mjs.
  const step = (n = 1) => page.evaluate(n => { for (let i = 0; i < n; i++) window.__h.step(1 / 60, false) }, n);
  /** n frames, the last one drawn (for the tests that need a rendered frame). */
  const draw = (n = 1) => page.evaluate(n => { for (let i = 0; i < n; i++) window.__h.step(1 / 60, i === n - 1) }, n);
  return { errors, step, draw };
}
