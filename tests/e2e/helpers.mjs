// Opens the game in test mode (?shot: frozen clock, frames stepped by hand) and collects errors.
export async function openGame(page, query = '') {
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/index.html?shot' + query);
  await page.waitForFunction(() => window.__ready === 1, null, { timeout: 90000 });
  const step = (n = 1) => page.evaluate(n => { for (let i = 0; i < n; i++) window.__h.step(1 / 60) }, n);
  return { errors, step };
}
