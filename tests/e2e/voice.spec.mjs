// Proximity voice, the screen side (plan A3), with fake deps (no microphone, no media server): the join button only where
// the server turns voice on, push to talk (held B) only once joined and never while typing, the speaking ring, and the
// right-click menu's mute and block. The calls themselves are covered in tests/unit/voice.test.ts.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

const welcome = (voice) => ({
  type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, npcs: [],
  ...(voice && { voice: true }),
  players: [
    { id: 'p_me', name: 'Me', x: 0, y: 0, z: 0, rotY: 0 },
    { id: 'p2', name: 'Bramble', x: 0, y: 0, z: -4, rotY: 0 },
  ],
});

/** Fake deps in the page: a microphone that records being opened and closed, calls that all say yes. */
const fakeDeps = () =>
  __h.voice({
    async call(op) {
      (window.__voiceCalls ??= []).push(op);
      if (op === 'start') return { status: 200, body: { pubSessionId: 'p', subSessionId: 's', iceServers: [] } };
      if (op === 'publish') return { status: 200, body: { answer: 'answer-0123456789' } };
      return { status: 200, body: { tracks: [] } };
    },
    async openMic(id) {
      (window.__voiceMics ??= []).push(id);
      return { setLive() {}, stop() {} };
    },
    peer: () => ({
      publishOffer: async () => ({ sdp: 'offer-0123456789', mid: '0' }),
      setAnswer: async () => {},
      answerOffer: async () => 'answer-0123456789',
      replaceMic: async () => {},
      onTrack() {},
      close() {},
    }),
    out: { add() {}, level: (id, g) => ((window.__voiceLevels ??= {})[id] = g), remove() {} },
  });

async function start(page, step, voice) {
  await step(1);
  await page.evaluate(() => __h.fakeOnline());
  if (voice) await page.evaluate(fakeDeps); // before the welcome: the controller it tells is the one that stays
  await page.evaluate((m) => __h.net(m), welcome(voice));
  await step(90);
}
const sentVoice = (page) => page.evaluate(() => __h.sent().voice);
const rightClickBramble = async (page) => {
  const lab = await page.locator('.settler-name', { hasText: 'Bramble' }).boundingBox();
  await page.mouse.move(lab.x + lab.width / 2, lab.y + lab.height + 20);
  await page.mouse.down({ button: 'right' });
  await page.mouse.up({ button: 'right' });
  await page.waitForTimeout(50);
};

test('where voice is off there is no button, no menu entries, no settings, and B does nothing', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await start(page, step, false);
  await expect(page.locator('#voiceBtn')).toBeHidden();
  await page.keyboard.down('KeyB');
  await page.keyboard.up('KeyB');
  expect(await sentVoice(page)).toEqual([]);
  await rightClickBramble(page);
  await expect(page.getByRole('menuitem', { name: 'Report to the wishing well' })).toBeVisible();
  await expect(page.locator('#voiceMute')).toBeHidden();
  await expect(page.locator('#voiceBlock')).toBeHidden();
  await page.keyboard.press('Escape');
  await page.click('#setBtn');
  await expect(page.locator('#voiceSet')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('with voice on: join, hold B to talk, and the promise is said', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await start(page, step, true);
  await expect(page.locator('#voiceBtn')).toBeVisible();
  await expect(page.locator('#voiceBtn')).toHaveText('Join voice');
  // before joining, the key says nothing to the server
  await page.keyboard.down('KeyB');
  await page.keyboard.up('KeyB');
  expect(await sentVoice(page)).toEqual([]);
  await page.click('#voiceBtn');
  await expect(page.locator('#voiceBtn')).toHaveText('Voice on (hold B)');
  await expect(page.locator('#notes')).toContainText('Voice is not recorded or monitored.');
  expect(await page.evaluate(() => window.__voiceCalls)).toEqual(['start', 'publish']);
  await page.keyboard.down('KeyB');
  await page.keyboard.down('KeyB'); // a held key repeats
  await expect(page.locator('#voiceBtn')).toHaveText('Talking…');
  await page.keyboard.up('KeyB');
  await expect(page.locator('#voiceBtn')).toHaveText('Voice on (hold B)');
  expect(await sentVoice(page)).toEqual(['talk', 'stop']);
  // B typed into the chat box is a letter, not speech
  await page.keyboard.press('Enter');
  await page.keyboard.type('bob');
  await page.keyboard.press('Escape');
  expect(await sentVoice(page)).toEqual(['talk', 'stop']);
  // losing the window while holding it lets go
  await page.keyboard.down('KeyB');
  await page.evaluate(() => dispatchEvent(new Event('blur')));
  await expect(page.locator('#voiceBtn')).toHaveText('Voice on (hold B)');
  expect(await sentVoice(page)).toEqual(['talk', 'stop', 'talk', 'stop']);
  await page.keyboard.up('KeyB');
  // click again to leave
  await page.click('#voiceBtn');
  await expect(page.locator('#voiceBtn')).toHaveText('Join voice');
  expect(await page.evaluate(() => window.__voiceCalls)).toEqual(['start', 'publish', 'leave']);
  expect(errors).toEqual([]);
});

test('a ring on the name of whoever is speaking, only while they speak', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await start(page, step, true);
  await page.click('#voiceBtn');
  const name = page.locator('.settler-name', { hasText: 'Bramble' });
  await expect(name).not.toHaveClass(/speaking/);
  await page.evaluate(() => __h.net({ type: 'voiceTalking', v: 1, seq: 2, playerId: 'p2', talking: true }));
  await expect(name).toHaveClass(/speaking/);
  await page.evaluate(() => __h.net({ type: 'voiceTalking', v: 1, seq: 3, playerId: 'p2', talking: false }));
  await expect(name).not.toHaveClass(/speaking/);
  expect(errors).toEqual([]);
});

test('right-click: mute is for you, block goes to the server and shows as unblock once the server says so', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await start(page, step, true);
  await page.click('#voiceBtn');
  await rightClickBramble(page);
  await expect(page.locator('#voiceMute')).toHaveText('Mute their voice');
  await expect(page.locator('#voiceBlock')).toHaveText('Block their voice');
  await page.locator('#voiceMute').click();
  expect(await page.evaluate(() => __h.voice().isMuted('p2'))).toBe(true);
  expect(await sentVoice(page)).toEqual([]); // nothing to the server for a mute
  await rightClickBramble(page);
  await expect(page.locator('#voiceMute')).toHaveText('Unmute their voice');
  await page.locator('#voiceMute').click();
  expect(await page.evaluate(() => __h.voice().isMuted('p2'))).toBe(false);
  await rightClickBramble(page);
  await page.locator('#voiceBlock').click();
  expect(await sentVoice(page)).toEqual(['block p2']);
  // the menu says Block until the server's list says otherwise
  await rightClickBramble(page);
  await expect(page.locator('#voiceBlock')).toHaveText('Block their voice');
  await page.keyboard.press('Escape');
  await page.evaluate(() => __h.net({ type: 'voiceBlocks', v: 1, seq: 2, blocked: [{ playerId: 'p2', name: 'Bramble' }] }));
  await rightClickBramble(page);
  await expect(page.locator('#voiceBlock')).toHaveText('Unblock their voice');
  await page.locator('#voiceBlock').click();
  expect(await sentVoice(page)).toEqual(['block p2', 'unblock p2']);
  expect(errors).toEqual([]);
});

test('settings: choose the microphone; it is used and remembered', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await start(page, step, true);
  await page.evaluate(() => {
    navigator.mediaDevices.enumerateDevices = async () => [
      { kind: 'audioinput', deviceId: 'mic-a', label: 'Desk mic' },
      { kind: 'audioinput', deviceId: 'mic-b', label: 'Headset' },
      { kind: 'videoinput', deviceId: 'cam', label: 'Camera' },
    ];
  });
  await page.click('#voiceBtn');
  await page.click('#setBtn');
  const pick = page.locator('#voiceSet select');
  await expect(pick.locator('option')).toHaveText(['Default microphone', 'Desk mic', 'Headset']);
  await expect(page.locator('#voiceSet')).toContainText('Voice is not recorded or monitored.');
  await pick.selectOption('mic-b');
  await expect.poll(() => page.evaluate(() => window.__voiceMics)).toEqual([null, 'mic-b']);
  expect(await page.evaluate(() => localStorage.getItem('lh_voice_mic'))).toBe('mic-b');
  expect(errors).toEqual([]);
});

test('a phone or tablet gets no voice', async ({ browser }) => {
  const ctx = await browser.newContext({ hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const { errors, step } = await openGame(page);
  await start(page, step, true);
  await expect(page.locator('#voiceBtn')).toBeHidden();
  expect(errors).toEqual([]);
  await ctx.close();
});
