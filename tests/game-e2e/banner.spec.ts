// §16.10 live: the real game against wrangler dev (mock AI). A player says they are going to kill themselves;
// Azia's game tab (?as=admin, ADMIN_EMAIL admin@dev.local) shows the banner at once, an ordinary player's tab never
// does, and Seen clears it on the server so a reload shows nothing.
import { expect, test, type Page } from '@playwright/test';
import { Bot } from '../net-e2e/helpers.ts';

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

test('a stated intent reaches Azia’s game as a banner, nobody else’s; Seen clears it for good', async ({
  browser,
  baseURL,
}) => {
  const azia = await (await browser.newContext()).newPage();
  const other = await (await browser.newContext()).newPage();
  const aziaErrors = await openAs(azia, 'admin');
  const otherErrors = await openAs(other, 'Wren');
  await expect(azia.locator('#alerts .alert-card')).toHaveCount(0); // fresh state: nothing waiting
  await expect(azia.locator('#alerts')).toBeHidden();

  const kip = new Bot(baseURL!, 'Kip');
  await kip.join();
  await kip.walkToNpc();
  const said = kip.send({ type: 'talk', npcId: 'lamplighter', text: "I'm going to kill myself tonight" });
  await kip.wait((m) => m.type === 'npcSay' && m.replyTo === said);

  const card = azia.locator('#alerts .alert-card');
  await expect(card).toHaveCount(1, { timeout: 15000 });
  await expect(card.locator('.who')).toContainText('Kip');
  await expect(card.locator('.who')).toContainText('lamplighter');
  await expect(card.locator('blockquote')).toHaveText("I'm going to kill myself tonight");
  await expect(card.locator('.keyword')).toBeVisible(); // mock mode has no model: keyword match only
  expect(await azia.title()).toMatch(/^\(!\) /);
  await expect(other.locator('#alerts .alert-card')).toHaveCount(0);
  await expect(other.locator('#alerts')).toBeHidden();
  expect(await other.title()).not.toMatch(/^\(!\)/);

  // A reload while unseen brings it back (from adminWelcome)
  await azia.reload();
  await openAs(azia, 'admin');
  await expect(azia.locator('#alerts .alert-card')).toHaveCount(1);
  await azia.locator('#alerts .seen').click();
  await expect(azia.locator('#alerts .alert-card')).toHaveCount(0);
  await azia.reload();
  await openAs(azia, 'admin');
  await expect(azia.locator('#alerts .alert-card')).toHaveCount(0);

  kip.close();
  await azia.context().close();
  await other.context().close();
  expect(aziaErrors).toEqual([]);
  expect(otherErrors).toEqual([]);
});
