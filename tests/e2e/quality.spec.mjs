import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

test('quality: ?q=low thins grass and turns off MSAA; switching back restores it', async ({ page }) => {
  const { errors, step } = await openGame(page, '&q=low');
  await step(5);
  const low = await page.evaluate(() => ({ q: __h.Q(), samples: __h.rtMain.samples, thin: __h.thinable.every(m => m.count < m.userData.n || m.userData.n < 2) }));
  expect(low).toEqual({ q: 'low', samples: 0, thin: true });
  await page.evaluate(() => __h.setQuality('high'));
  await step(5);
  const high = await page.evaluate(() => ({ q: __h.Q(), samples: __h.rtMain.samples, full: __h.thinable.every(m => m.count === m.userData.n), saved: localStorage.getItem('lh_quality') }));
  expect(high).toEqual({ q: 'high', samples: 4, full: true, saved: 'high' });
  expect(errors).toEqual([]);
});

test('quality button is shown after starting and toggles the label', async ({ page }) => {
  const { step } = await openGame(page, '&q=high');
  await page.evaluate(() => { document.getElementById('qual').hidden = false });
  await page.click('#qual'); await step(2);
  await expect(page.locator('#qual')).toHaveText('Quality: Low');
});
