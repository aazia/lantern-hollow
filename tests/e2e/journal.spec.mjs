// The journal's writing pages (arcs.md §6.1; backend1's J1), without a server: the server's `journal`,
// `journalSaved` and `error journal_refused` are fed through __h.net as the socket would deliver them;
// __h.sent().journal records what the game would send. Drafts are private: never in a bug report or localStorage.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

const BUDDY = { npcId: 'hank', name: 'Hank Walden' };
const ent = (id, over = {}) => ({
  id, title: '', body: '', promptId: null, createdAt: 1, updatedAt: Date.UTC(2026, 11, 16), sharedAt: null, response: null, ...over,
});
const journal = (entries = [], prompt = null) => ({ buddy: BUDDY, prompt, entries });
let seq = 100;
const net = (page, m) => page.evaluate((m) => __h.net(m), { v: 1, seq: ++seq, ...m });
const feed = (page, j) => net(page, { type: 'journal', journal: j });
const saved = (page, replyTo, entryId, updatedAt) => net(page, { type: 'journalSaved', replyTo, entryId, updatedAt });
const refused = (page, replyTo, reason) => net(page, { type: 'error', code: 'journal_refused', replyTo, reason });
const sent = async (page) => (await page.evaluate(() => __h.sent())).journal;
const st = (page) => page.evaluate(() => __h.journal.state());

async function start(page, step) {
  await step(1);
  await page.evaluate(() => __h.fakeOnline());
}

test('hidden until a journal arrives; then J lists the pages, newest first, with the prompt', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await start(page, step);
  await expect(page.locator('#bookBtn')).toBeHidden();
  await feed(page, journal([ent('e1', { title: 'First' }), ent('e2', { body: 'the river at night\nand more', sharedAt: 5 })], { id: 'pr1', npcId: 'hank', dayKey: 'd', text: 'What did you <b>hunt</b>?' }));
  await expect(page.locator('#bookBtn')).toHaveText('Journal (J)');
  await page.keyboard.press('KeyJ');
  await expect(page.locator('#journal .journal-list .piece')).toHaveText(['the river at night', 'First']);
  await expect(page.locator('#journal .journal-list .shared')).toHaveCount(1);
  await expect(page.locator('#journal .journal-prompt p')).toHaveText('What did you <b>hunt</b>?'); // text, never HTML
  expect(errors).toEqual([]);
});

test('a new page: typing autosaves after a pause (one save at a time); the id comes back; Save and closing save', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await start(page, step);
  await feed(page, journal());
  await page.keyboard.press('KeyJ');
  await page.click('#journal .new-page');
  await page.fill('#journal input.title', 'Dawn');
  await page.locator('#journal textarea.body').fill('The moths came back.');
  await step(60); // 1 s: still a pause too short
  expect(await sent(page)).toEqual([]);
  await expect(page.locator('#journal .status')).toHaveText('Not saved yet.');
  await step(300); // 5 s
  expect(await sent(page)).toEqual([{ op: 'save', title: 'Dawn', body: 'The moths came back.' }]);
  // typing while it's out: nothing more goes until it lands
  await page.locator('#journal textarea.body').press('End');
  await page.keyboard.type(' All of them.');
  await step(400);
  expect(await sent(page)).toHaveLength(1);
  await saved(page, 'journal1', 'e9', 2);
  await step(2);
  expect((await sent(page)).at(-1)).toEqual({ op: 'save', entryId: 'e9', title: 'Dawn', body: 'The moths came back. All of them.' });
  await saved(page, 'journal2', 'e9', 3);
  await expect(page.locator('#journal .status')).toHaveText('Saved.');
  // Save, then closing with J, each send what's new
  await page.keyboard.type('!');
  await page.click('#journal .acts .save');
  expect((await sent(page)).at(-1).body).toBe('The moths came back. All of them.!');
  await saved(page, 'journal3', 'e9', 4);
  await page.locator('#journal textarea.body').press('End');
  await page.keyboard.type('?');
  await page.mouse.click(5, 5); // a click outside closes it
  expect((await sent(page)).at(-1).body).toBe('The moths came back. All of them.!?');
  expect(await page.evaluate(() => __h.ui())).toBe('none');
  // the body is capped at 20,000 characters and the title at 120
  await page.keyboard.press('KeyJ');
  await page.click('#journal .new-page');
  expect(await page.locator('#journal textarea.body').getAttribute('maxlength')).toBe('20000');
  expect(await page.locator('#journal input.title').getAttribute('maxlength')).toBe('120');
  expect(errors).toEqual([]);
});

test('private: a draft is never in a bug report, localStorage or the console', async ({ page }) => {
  const logs = [];
  page.on('console', (m) => logs.push(m.text()));
  const { errors, step } = await openGame(page);
  await start(page, step);
  await feed(page, journal());
  await page.keyboard.press('KeyJ');
  await page.click('#journal .new-page');
  await page.locator('#journal textarea.body').fill('SECRET-DRAFT-WORDS');
  await step(400);
  const ctx = await page.evaluate(() => JSON.stringify(__h.bugContext()));
  expect(ctx).not.toContain('SECRET');
  expect(JSON.parse(ctx).ui).toBe('journal');
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage }))).not.toContain('SECRET');
  expect(logs.join('\n')).not.toContain('SECRET');
  expect(JSON.stringify(await st(page))).not.toContain('SECRET'); // the test hook gives only its length
  expect(errors).toEqual([]);
});

test("a shared page is final and shows the buddy's answer; share and delete each ask first; a refusal is one plain line", async ({ page }) => {
  const { errors, step } = await openGame(page);
  await start(page, step);
  await feed(page, journal([ent('e1', { title: 'Kept', body: 'mine' }), ent('e2', { title: 'Sent', body: 'for you', sharedAt: 5, response: 'Good <i>tracking</i>.' })]));
  await page.keyboard.press('KeyJ');
  await page.locator('#journal .piece[data-entry="e2"]').click();
  await expect(page.locator('#journal textarea')).toHaveCount(0);
  await expect(page.locator('#journal .journal-answer p')).toHaveText('Good <i>tracking</i>.');
  await page.click('#journal .back');
  await page.locator('#journal .piece[data-entry="e1"]').click();
  await page.click('#journal .acts .share');
  await expect(page.locator('#journal .confirm p')).toContainText('Only this page goes to Hank Walden');
  await page.click('#journal .confirm .no');
  expect(await sent(page)).toEqual([]);
  await page.click('#journal .acts .share');
  await page.click('#journal .confirm .yes');
  expect(await sent(page)).toEqual([{ op: 'share', entryId: 'e1' }]);
  // the server refuses an edit to a shared page: one plain line, the draft kept
  await page.locator('#journal textarea.body').fill('changed');
  await page.click('#journal .acts .save');
  await refused(page, 'journal2', 'not_found');
  await expect(page.locator('#journal .status')).toHaveText('This page is shared, so it stays as it is. Start a new one to keep going.');
  expect((await st(page)).dirty).toBe(true);
  await page.click('#journal .acts .delete');
  await page.click('#journal .confirm .yes');
  expect((await sent(page)).at(-1)).toEqual({ op: 'delete', entryId: 'e1' });
  await expect(page.locator('#journal .journal-list')).toBeVisible();
  expect(errors).toEqual([]);
});

const npc = (id, name, x, z) => ({ id, name, x, y: 0, z, rotY: 0, routeOffsetMs: 0, pausedAt: 1, spots: [] });
const welcome = (page, npcs = []) =>
  net(page, { type: 'welcome', playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, players: [], npcs });
const journalNotes = async (page) => (await page.evaluate(() => __h.notes())).filter((n) => /journal/i.test(n));

test('on joining, the journal you already had comes with no line', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await start(page, step);
  await welcome(page);
  await feed(page, journal());
  await expect(page.locator('#bookBtn')).toHaveText('Journal (J)');
  expect(await journalNotes(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test('a journal given while you talk with your buddy: they hand it over (characters\' line)', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await start(page, step);
  const me = await page.evaluate(() => (__h.set(__h.P.x, __h.P.z, 0, 0), { x: __h.P.x, z: __h.P.z }));
  await welcome(page, [npc('hank', 'Hank Walden', me.x, me.z - 2)]);
  await step(90);
  await page.waitForTimeout(3100); // a gift comes long after the burst that follows a welcome
  await page.keyboard.press('Space');
  await expect.poll(() => page.evaluate(() => __h.talk().open)).toBe(true);
  await feed(page, journal());
  expect(await journalNotes(page)).toEqual(['Hank Walden gives you a journal. Press J to write in it.']);
  expect(errors).toEqual([]);
});

test('a journal arriving outside a talk with your buddy: a line of its own', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await start(page, step);
  await feed(page, journal());
  expect(await journalNotes(page)).toEqual(['A journal, yours to keep. Press J to write in it.']);
  expect(errors).toEqual([]);
});
