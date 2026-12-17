// ⚙ → Privacy and data → Export my data (src/ui/exportData.ts): GET /me/export, then a Download link to the file;
// one an hour (429) and the rest said in words; offline it waits. The server is stubbed here (page.route).
import { expect, test } from '@playwright/test';
import { openGame } from './helpers.mjs';

const ex = (page) => page.evaluate(() => __h.exportData());

async function privacy(page) {
  await page.locator('#setBtn').click();
  await page.locator('#privacyOpen').click();
  await expect(page.locator('#noticesCard .export')).toBeVisible();
}

test('solo: the export waits until you are online', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(2);
  await privacy(page);
  await expect(page.locator('#noticesCard .exportGo')).toBeDisabled();
  await expect(page.locator('#noticesCard .exportStatus')).toHaveText("You can export when you're online.");
  expect(errors).toEqual([]);
});

test('online: Export → "Gathering your things…" → Download; again within the hour says so', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(2);
  await page.evaluate(() => __h.fakeOnline());
  let calls = 0;
  await page.route('**/me/export**', (r) => {
    calls++;
    return calls === 1
      ? r.fulfill({
          status: 200,
          contentType: 'application/json',
          headers: { 'content-disposition': 'attachment; filename="lantern-hollow-juniper.json"' },
          body: JSON.stringify({ settler: { name: 'Juniper' } }),
        })
      : r.fulfill({ status: 429, body: 'one export an hour: try again later' });
  });
  await privacy(page);
  await page.locator('#noticesCard .exportGo').click();
  await expect(page.locator('#noticesCard .exportStatus')).toHaveText('Your file is ready.');
  const a = page.locator('#noticesCard a.download');
  await expect(a).toHaveText('Download');
  await expect(a).toHaveAttribute('download', 'lantern-hollow-juniper.json');
  const [dl] = await Promise.all([page.waitForEvent('download'), a.click()]);
  expect(dl.suggestedFilename()).toBe('lantern-hollow-juniper.json');
  expect(await ex(page)).toMatchObject({ url: '/me/export?as=Test', state: 'ready' });
  await page.locator('#noticesCard .exportGo').click();
  await expect(page.locator('#noticesCard .exportStatus')).toHaveText('One export an hour. Try again later.');
  await expect(page.locator('#noticesCard a.download')).toHaveCount(0);
  expect(errors.filter((e) => !/429/.test(e))).toEqual([]);
});
