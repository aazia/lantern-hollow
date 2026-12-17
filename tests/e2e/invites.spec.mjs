// Invite codes (accounts.md §17; src/ui/invite.ts, src/ui/admin-invites.ts; backend1's #477). A new account with no
// code held is closed with 4008: the card asks for one, POSTs it in the body (never a URL), and connects again only
// once it's held; nothing reconnects by itself, and the code is never kept. Azia's panel makes codes (shown once),
// lists them and revokes unused ones. The server is stood in for here.
import { expect, test } from '@playwright/test';
import { openGame } from './helpers.mjs';

const CODE = 'K7QM-2XPA-9F';

/** Sockets: closed with 4008 until /me/invite has said yes; then left open. */
async function fakeServer(page, answers) {
  const urls = [];
  const posts = [];
  let held = false;
  await page.routeWebSocket(/\/ws\?/, (ws) => {
    urls.push(ws.url());
    if (!held) ws.close({ code: 4008, reason: 'invite_needed' });
  });
  await page.route('**/me/invite**', (r) => {
    posts.push({ url: r.request().url(), body: r.request().postDataJSON() });
    const a = answers.shift() ?? { status: 200, body: { ok: true } };
    if (a.status === 200) held = true;
    return r.fulfill({ status: a.status, contentType: 'application/json', body: JSON.stringify(a.body) });
  });
  return { urls, posts };
}
const inv = (page) => page.evaluate(() => __h.invite());

test('a new account: asked for a code; wrong, then too many, then right: connects again once, nothing kept', async ({ page }) => {
  const retryAt = Date.UTC(2026, 11, 17, 21, 20);
  const { urls, posts } = await fakeServer(page, [
    { status: 400, body: { refused: 'invite_invalid' } },
    { status: 429, body: { refused: 'invite_wait', retryAt } },
  ]);
  const { errors, step } = await openGame(page, '&as=newcomer');
  await expect.poll(() => inv(page), { timeout: 30_000 }).toMatchObject({ state: 'asking', open: true });
  await expect(page.locator('#inviteCard h2')).toHaveText('An invitation');
  expect(await page.evaluate(() => __h.ui())).toBe('invite');
  // keys don't move you behind the card, and nothing reconnects by itself
  const before = await page.evaluate(() => [__h.P.x, __h.P.z]);
  await page.keyboard.down('ArrowUp');
  await step(20);
  await page.keyboard.up('ArrowUp');
  expect(await page.evaluate(() => [__h.P.x, __h.P.z])).toEqual(before);
  await page.waitForTimeout(1500);
  expect(urls).toHaveLength(1);
  // forgiving: lower case, spaces, no dashes; shown grouped; the button waits for ten characters
  await expect(page.locator('#inviteGo')).toBeDisabled();
  await page.locator('#inviteCode').pressSequentially('k7qm 2xpa 9');
  await expect(page.locator('#inviteGo')).toBeDisabled();
  await page.locator('#inviteCode').pressSequentially('f');
  await expect(page.locator('#inviteCode')).toHaveValue(CODE);
  await page.locator('#inviteCode').press('Enter');
  await expect(page.locator('#inviteCard .invite-status')).toHaveText(
    "That code doesn't open the door. Check it and try again, or ask the person who invited you for a new one.",
  );
  await page.locator('#inviteGo').click();
  await expect(page.locator('#inviteCard .invite-status')).toHaveText(/^That's a lot of tries\. You can try again at \d{1,2}:\d\d [ap]m\.$/);
  await page.locator('#inviteGo').click();
  await expect.poll(() => urls.length, { timeout: 30_000 }).toBe(2);
  expect(await inv(page)).toMatchObject({ state: 'hidden', open: false, posts: 3 });
  expect(await page.evaluate(() => __h.ui())).toBe('none');
  // in the body each time, never in a URL; nothing on the page or in storage keeps it
  expect(posts.map((p) => p.body)).toEqual([{ code: CODE }, { code: CODE }, { code: CODE }]);
  for (const u of [...posts.map((p) => p.url), ...urls]) expect(u).not.toMatch(/K7QM|k7qm/i);
  expect(await page.locator('#inviteCode').inputValue()).toBe('');
  const stored = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }));
  expect(stored).not.toContain('K7QM');
  expect(errors.filter((e) => !/WebSocket|Failed to load resource/.test(e))).toEqual([]);
});

test("Azia's panel: make a code (shown once, Copy), the list, revoke an unused one", async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const rows = [
    { id: 'inv_a', label: 'Wren', createdAt: Date.UTC(2026, 11, 10), expiresAt: null, usedAt: Date.UTC(2026, 11, 11), usedBy: 'Wren Ash', revokedAt: null },
    { id: 'inv_b', label: 'Mo', createdAt: Date.UTC(2026, 11, 12), expiresAt: null, usedAt: null, usedBy: null, revokedAt: null },
  ];
  const made = [];
  const revoked = [];
  await page.route('**/admin/ops-alerts**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await page.route('**/admin/invites**', (r) => {
    const q = r.request();
    if (q.method() === 'GET') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(rows) });
    if (q.method() === 'POST') {
      made.push(q.postDataJSON());
      rows.unshift({ id: 'inv_c', label: 'Fern', createdAt: Date.now(), expiresAt: Date.now() + 7 * 864e5, usedAt: null, usedBy: null, revokedAt: null });
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'inv_c', code: CODE }) });
    }
    revoked.push(new URL(q.url()).pathname);
    return r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
  });
  const { errors, step } = await openGame(page);
  await step(1);
  await page.evaluate(() => __h.fakeOnline());
  await page.evaluate(() => __h.net({ type: 'adminWelcome', v: 1, seq: 1, keeper: { id: 'keeper', name: 'The Well-keeper', x: 0, z: 0, rotY: 0 }, well: { x: 0, z: 0 }, pending: [], alerts: [] }));
  await page.locator('#invitesButton').click();
  await expect.poll(async () => (await page.evaluate(() => __h.invites())).rows.length).toBe(2);
  expect((await page.evaluate(() => __h.invites())).rows).toEqual([
    { id: 'inv_a', text: 'Wren', meta: expect.stringContaining('used by Wren Ash'), canRevoke: false },
    { id: 'inv_b', text: 'Mo', meta: expect.stringContaining('unused'), canRevoke: true },
  ]);
  // a label is needed
  await page.locator('#inviteMake').click();
  await expect(page.locator('#inviteAdmin .invite-made')).toHaveText('Say who the code is for.');
  await page.locator('#inviteLabel').fill('Fern');
  await page.locator('#inviteDays').fill('7');
  await page.locator('#inviteMake').click();
  await expect(page.locator('#inviteAdmin .invite-new p')).toHaveText("Here's the code for Fern. Copy it now: you won't see it again.");
  await expect(page.locator('#inviteAdmin .invite-code')).toHaveText(CODE);
  expect(made).toEqual([{ label: 'Fern', expiresDays: 7 }]);
  await page.locator('#inviteAdmin .invite-new .copy').click();
  await expect(page.locator('#inviteAdmin .invite-new .copy')).toHaveText('Copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(CODE);
  await expect.poll(async () => (await page.evaluate(() => __h.invites())).rows.length).toBe(3);
  // revoke Mo's
  await page.locator('#inviteAdmin [data-invite="inv_b"] .revoke').click();
  await expect.poll(async () => (await page.evaluate(() => __h.invites())).rows.find((r) => r.id === 'inv_b')).toMatchObject({ canRevoke: false, meta: expect.stringContaining('revoked') });
  expect(revoked).toEqual(['/admin/invites/inv_b']);
  // closed and opened again: the code is gone for good
  await page.keyboard.press('Escape');
  await page.locator('#invitesButton').click();
  await expect.poll(async () => (await page.evaluate(() => __h.invites())).rows.length).toBe(3);
  await expect(page.locator('#inviteAdmin .invite-code')).toHaveCount(0);
  expect(await page.content()).not.toContain(CODE);
  expect(errors).toEqual([]);
});
