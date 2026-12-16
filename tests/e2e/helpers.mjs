// Opens the game in test mode (?shot: frozen clock, frames stepped by hand) and collects errors.
export async function openGame(page, query = '') {
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/index.html?shot' + query);
  await page.waitForFunction(() => window.__ready === 1, null, { timeout: 90000 });
  // n frames of game logic; only the last is drawn (drawing every frame is minutes on CI's software WebGL)
  const step = (n = 1) => page.evaluate(n => { for (let i = 0; i < n; i++) window.__h.step(1 / 60, i === n - 1) }, n);
  return { errors, step };
}
