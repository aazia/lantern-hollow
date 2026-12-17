// The Hank slice, end to end (CLAUDE.md §0, the first milestone): arrival → first settler → tent → Hank's knife →
// one hunt → (cook: TODO until #359) → one meal → one deep talk with Hank, in the real game against wrangler dev with
// mock AI (no live calls, blank secrets: playwright.game.config.mjs). Each stage runs even if one before it broke, so
// one run reports every step; what broke is printed as SLICE lines at the end, and the test fails if anything did.
import { expect, test, type Page } from '@playwright/test';
import { planRoutes } from '../../src/sim/paths.ts';
import { COLLIDERS, PLAYER_RADIUS } from '../../shared/colliders.ts';

type Slot = { item: string; qty: number };
type H = {
  P: { x: number; z: number };
  set(x: number, z: number, yaw: number, pitch: number): void;
  pushMove(): void;
  step(dt: number, draw: boolean): void;
  yaw(): number;
  ui(): string;
  bag(): { capacity: number; items: Slot[] };
  townsfolk(): { id: string; name: string; x: number; z: number; tx: number; tz: number }[];
  wild(): { id: string; species: string; x: number; z: number; gone: string | null }[];
  talk(): { open: boolean; lines: string[] };
  camps(): unknown;
  tentPitch(): { choosing: boolean };
  firstSettler(): { held: boolean; asking: boolean };
  creation: { state(): { open: boolean; step: number } };
  notices(): { open: boolean };
  survival(): { stomach: string; notes: string[] };
  notes(): string[];
};
const hk = <T>(page: Page, f: (h: H) => T): Promise<T> =>
  page.evaluate(`(${f.toString()})(window.__h)`) as Promise<T>;

test.use({ actionTimeout: 15_000 });
const SHOTS = process.env.SLICE_SHOTS ?? '';
let pageRef: Page | null = null;
const findings: string[] = [];
async function stage(name: string, run: () => Promise<void>): Promise<boolean> {
  try {
    await test.step(name, run);
    return true;
  } catch (e) {
    const msg = (e as Error).message.replace(/\u001b\[[0-9;]*m/g, '').split('\n').filter((l) => l.trim()).slice(0, 6).join(' | ');
    findings.push(`${name}: ${msg}`);
    if (SHOTS && pageRef && !pageRef.isClosed())
      await pageRef.screenshot({ path: `${SHOTS}/slice-${name.split(' ')[0]}.png` }).catch(() => {});
    return false;
  }
}

/** Walk there at walking pace (the server checks the speed), round trees. */
async function walkTo(page: Page, to: { x: number; z: number }, near = 0.3): Promise<void> {
  let via: { x: number; z: number }[] = [];
  for (let i = 0; i < 900; i++) {
    const me = await hk(page, (h) => ({ x: h.P.x, z: h.P.z }));
    if (Math.hypot(to.x - me.x, to.z - me.z) < near) return;
    if (i % 40 === 0) via = [...(planRoutes([me, to], COLLIDERS, PLAYER_RADIUS).legs[0] ?? [])];
    while (via[0] && Math.hypot(via[0].x - me.x, via[0].z - me.z) < 0.3) via.shift();
    const next = via[0] ?? to;
    await page.evaluate(
      `(() => { const h = window.__h, t = ${JSON.stringify(next)}; const dx = t.x - h.P.x, dz = t.z - h.P.z, d = Math.hypot(dx, dz);
        const s = Math.min(d, 0.5); if (d > 0.01) h.set(h.P.x + dx / d * s, h.P.z + dz / d * s, Math.atan2(-dx, -dz), 0);
        h.step(1 / 60, false); h.pushMove(); })()`,
    );
    await page.waitForTimeout(120);
  }
  throw new Error(`could not walk to (${to.x.toFixed(1)}, ${to.z.toFixed(1)})`);
}
/** Face a point (yaw: forward is (−sin, −cos)). */
const face = (page: Page, t: { x: number; z: number }) =>
  page.evaluate(
    `(() => { const h = window.__h, t = ${JSON.stringify(t)}; h.set(h.P.x, h.P.z, Math.atan2(-(t.x - h.P.x), -(t.z - h.P.z)), 0); h.step(1/60, false); h.pushMove(); })()`,
  );
const has = (page: Page, item: string) => hk(page, (h) => h.bag().items).then((s) => s.filter((x) => x.item === item));
const action = (page: Page, text: RegExp) => page.locator('#actions button', { hasText: text });

test('the Hank slice: arrive, settle, pitch, Hank brings the knife, hunt, eat, a deep talk with Hank', async ({
  page,
}) => {
  test.setTimeout(900_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const name = `Slice${Date.now() % 100000}`;
  pageRef = page;

  await stage('1 arrival: the page loads and connects', async () => {
    await page.goto(`/index.html?shot&as=${name}&create=1`);
    await page.waitForFunction(() => (window as unknown as { __ready?: number }).__ready === 1, null, {
      timeout: 240_000,
    });
    await expect(page.locator('#netStatus')).toHaveText('Online', { timeout: 30_000 });
  });

  await stage('2 first settler: notices, creation, settle, in', async () => {
    await expect
      .poll(() => hk(page, (h) => h.firstSettler().held), { timeout: 20_000, message: 'welcome never said needsSettler' })
      .toBe(true);
    while (await hk(page, (h) => h.notices().open))
      await page.locator('#noticesCard button', { hasText: 'Continue' }).click();
    await expect.poll(() => hk(page, (h) => h.creation.state().open), { message: 'creation did not open' }).toBe(true);
    await page.click('#creation .surprise');
    while ((await hk(page, (h) => h.creation.state().step)) < 9) await page.click('#creation .nav .skip');
    await page.fill('#creation .field input >> nth=0', name);
    await page.click('#creation .nav .next');
    await page.click('#creation .nav .enter');
    await expect
      .poll(() => hk(page, (h) => JSON.stringify(h.firstSettler())), { timeout: 20_000, message: 'never settled' })
      .toBe(JSON.stringify({ held: false, asking: false }));
    await expect(page.locator('#intro')).toHaveClass(/off/);
  });

  await stage('3 the welcome: a tent kit in the bag', async () => {
    await expect.poll(() => has(page, 'tent-kit').then((s) => s.length), { timeout: 20_000 }).toBe(1);
  });

  await stage('4 tent: A → pitch → mark the spot → a claim that stands at dawn', async () => {
    // a little way off the arrival bank, on open ground
    const me = await hk(page, (h) => ({ x: h.P.x, z: h.P.z }));
    await walkTo(page, { x: me.x - 4, z: me.z - 6 });
    await page.keyboard.press('KeyA');
    await action(page, /Pitch your tent here/).click();
    await expect.poll(() => hk(page, (h) => h.tentPitch().choosing)).toBe(true);
    await page.keyboard.press('Enter');
    await expect
      .poll(() => hk(page, (h) => JSON.stringify(h.camps())), { timeout: 20_000 })
      .toMatch(/claim|tent/);
  });

  await stage("5 Hank's knife: he walks over, greets you, and the knife is in your bag", async () => {
    await expect.poll(() => hk(page, (h) => h.townsfolk().some((t) => t.id === 'hank')), { timeout: 30_000 }).toBe(true);
    // stay put; he comes to you (survival.md §16.7 step 6), up to a few minutes
    for (let i = 0; i < 360 && (await has(page, 'knife')).length === 0; i++) {
      await hk(page, (h) => (h.step(1 / 60, false), h.pushMove()));
      await page.waitForTimeout(500);
    }
    expect((await has(page, 'knife')).length, 'no knife after 3 minutes').toBe(1);
    const lines = await hk(page, (h) => h.talk().lines);
    expect(lines.length, 'Hank gave the knife without a word').toBeGreaterThan(0);
  });

  await stage('6 hunt: walk to a creature, A → Hunt → meat in the bag', async () => {
    const meatBefore = (await hk(page, (h) => h.bag().items)).filter((s) => s.item.endsWith('-meat')).length;
    let hunted = false;
    for (let tries = 0; tries < 6 && !hunted; tries++) {
      const me = await hk(page, (h) => ({ x: h.P.x, z: h.P.z }));
      const prey = (await hk(page, (h) => h.wild()))
        .filter((w) => !w.gone)
        .sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0];
      expect(prey, 'no creature out anywhere near').toBeTruthy();
      if (!prey) return;
      await walkTo(page, prey, 1.2);
      await face(page, prey);
      await page.keyboard.press('KeyA');
      const hunt = action(page, /^Hunt /);
      if (await hunt.count()) {
        await hunt.click();
        hunted = true;
      } else await page.keyboard.press('Escape');
    }
    expect(hunted, 'never close enough to a creature for "Hunt"').toBe(true);
    await expect
      .poll(async () => (await hk(page, (h) => h.bag().items)).filter((s) => s.item.endsWith('-meat')).length, {
        timeout: 20_000,
      })
      .toBeGreaterThan(meatBefore);
  });

  // TODO(#359): cook the meat at the town fire (places.json "fire", −15.5, 97) once Cook is on main.
  test.info().annotations.push({ type: 'todo', description: 'cook at the town fire: waits for #359' });

  await stage('7 eat: A → Eat → the stomach fills', async () => {
    const before = await hk(page, (h) => h.survival().stomach);
    await page.keyboard.press('KeyA');
    await action(page, /^Eat /).click();
    await expect.poll(() => hk(page, (h) => h.survival().stomach), { timeout: 20_000 }).not.toBe(before);
  });

  await stage('8 a deep talk with Hank: walk up, Space, five turns, he answers each', async () => {
    const hank = (await hk(page, (h) => h.townsfolk())).find((t) => t.id === 'hank');
    expect(hank, 'Hank is not in town').toBeTruthy();
    if (!hank) return;
    await walkTo(page, { x: hank.tx + 1.5, z: hank.tz }, 0.4);
    await face(page, { x: hank.tx, z: hank.tz });
    if (!(await hk(page, (h) => h.talk().open))) await page.keyboard.press('Space');
    await expect.poll(() => hk(page, (h) => h.talk().open), { timeout: 10_000 }).toBe(true);
    const said = [
      'Thank you for the knife. I used it on my first hunt today.',
      'It was harder than I thought, taking a life for a meal.',
      'You said a good knife is a promise. What did you mean?',
      'I lost someone before I came here, and I still talk to them.',
      'Do you ever miss where you came from?',
    ];
    for (const line of said) {
      const n = (await hk(page, (h) => h.talk().lines)).length;
      await page.locator('#talk input, #talk textarea').first().fill(line);
      await page.keyboard.press('Enter');
      await expect.poll(() => hk(page, (h) => h.talk().lines.length), { timeout: 60_000 }).toBeGreaterThan(n + 1);
    }
    // the depth gate is server-side (src/sim/gates.ts isDeep): the client has no signal for it (yet)
  });

  expect.soft(errors, 'console errors').toEqual([]);
  for (const f of findings) console.log(`SLICE ${f}`);
  expect(findings).toEqual([]);
});

