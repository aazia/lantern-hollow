// Chat live (multiplayer.md §12): two real game tabs against wrangler dev. A line typed in one reaches both logs
// (the sender's as "You"), and text stays text.
import { expect, test, type Page } from '@playwright/test';

async function openAs(page: Page, name: string): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`/index.html?shot&as=${encodeURIComponent(name)}`);
  await page.waitForFunction(() => (window as unknown as { __ready?: number }).__ready === 1, null, {
    timeout: 240000,
  });
  await expect(page.locator('#netStatus')).toHaveText('Online', { timeout: 30000 });
  return errors;
}

test('two games see each other, and a chat line typed in one reaches the other, through the server', async ({ browser }) => {
  const kip = await (await browser.newContext()).newPage();
  const wren = await (await browser.newContext()).newPage();
  const kipErrors = await openAs(kip, 'Juniper');
  const wrenErrors = await openAs(wren, 'Bramble');

  // each game draws the other settler (and never itself)
  const names = (p: Page) =>
    p.evaluate(() => (window as unknown as { __h: { settlers(): { name: string }[] } }).__h.settlers().map((s) => s.name));
  await expect.poll(() => names(kip)).toContain('Bramble');
  await expect.poll(() => names(wren)).toContain('Juniper');

  await kip.keyboard.press('Enter');
  await kip.keyboard.type('the moths are out <b>tonight</b>');
  await kip.keyboard.press('Enter');

  await expect(kip.locator('#chat-log p').last()).toHaveText('You: the moths are out <b>tonight</b>');
  await expect(wren.locator('#chat-log p').last()).toHaveText('Juniper: the moths are out <b>tonight</b>');
  await expect(kip.locator('#chat-log p', { hasText: 'the moths' })).toHaveCount(1); // once, not echoed twice

  expect(await names(kip)).not.toContain('Juniper'); // never yourself
  await kip.context().close();
  await wren.context().close();
  expect(kipErrors).toEqual([]);
  expect(wrenErrors).toEqual([]);
});
