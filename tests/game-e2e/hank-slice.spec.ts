// The v1 slice, end to end (CLAUDE.md §0, the first milestone): arrival → first settler → the tent that already stands →
// the first session (frog: move, view, map; Simone: pick, bag, the pair, one offer; the frog's farewell) → one deep talk
// with Hank, in the real game against wrangler dev with mock AI (no live calls, blank secrets: playwright.game.config.mjs). Each stage runs even if one before it broke, so
// one run reports every step; what broke is printed as SLICE lines at the end, and the test fails if anything did.
import { expect, test, type Page } from '@playwright/test';
import { planRoutes } from '../../src/sim/paths.ts';
import { COLLIDERS, PLAYER_RADIUS } from '../../shared/colliders.ts';

type Slot = { item: string; qty: number };
type H = {
  P: { x: number; z: number };
  set(x: number, z: number, yaw: number, pitch: number): void;
  pushMove(): void;
  spotProblem(x: number, z: number, shape: string): string | null;
  step(dt: number, draw: boolean): void;
  yaw(): number;
  ui(): string;
  bag(): { capacity: number; items: Slot[] };
  townsfolk(): { id: string; name: string; x: number; z: number; tx: number; tz: number }[];
  wild(): { id: string; species: string; x: number; z: number; gone: string | null }[];
  talk(): { open: boolean; lines: string[]; waiting: string[]; deep: string[] };
  camps(): unknown;
  lesson(): { step: string | null; card: boolean; say: string | null };
  map(): { open: boolean };
  clock(): { targets: string[] };
  fungiAt(): { id: string; x: number; z: number }[];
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
    // put away whatever this stage left open (the pitch preview, a menu, a talk), so the next stage starts clean
    if (pageRef && !pageRef.isClosed())
      for (let i = 0; i < 3 && (await hk(pageRef, (h) => h.ui()).catch(() => 'none')) !== 'none'; i++)
        await pageRef.keyboard.press('Escape');
    return false;
  }
}

/** Walk there at walking pace (the server checks the speed), round trees. */
async function walkTo(page: Page, to: { x: number; z: number }, near = 0.3): Promise<void> {
  let via: { x: number; z: number }[] = [];
  // stuck (against something the plan didn't see, or a goal inside a collider): give up after 80 steps without getting
  // 0.5 m closer, rather than walking into it for the whole budget
  let best = Infinity,
    since = 0;
  for (let i = 0; i < 900; i++) {
    const me = await hk(page, (h) => ({ x: h.P.x, z: h.P.z }));
    const left = Math.hypot(to.x - me.x, to.z - me.z);
    if (left < near) return;
    if (left < best - 0.5) {
      best = left;
      since = 0;
    } else if (++since > 80) break;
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
/** Click an action; if it isn't listed, say what was on screen, so a red run on CI tells why. */
async function choose(page: Page, text: RegExp): Promise<void> {
  try {
    await action(page, text).click();
  } catch {
    const seen = await hk(page, (h) => ({ x: h.P.x.toFixed(1), z: h.P.z.toFixed(1), ui: h.ui(), bag: h.bag().items.map((s) => s.item) }));
    const listed = await page.locator('#actions button span').allTextContents();
    throw new Error(`no ${text.source} action; ${JSON.stringify({ ...seen, listed })}`);
  }
}

test('the v1 slice: arrive, settle, the first session end to end, a deep talk with Hank', async ({
  page,
}) => {
  test.setTimeout(1_200_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const name = `Slice${Date.now() % 100000}`;
  pageRef = page;
  // the socket's traffic about acts, for a finding that needs it (types, codes and reasons only; no player text)
  const wire: string[] = [];
  /** Hank's pose as the server last sent it (welcome/snap npcs), to compare with where he's drawn. */
  let hankWire: { x: number; z: number; pausedAt?: unknown; errand?: unknown } | null = null;
  page.on('websocket', (ws) => {
    const keep = (dir: string, raw: string | Buffer) => {
      const s = String(raw);
      if (dir === '←' && s.includes('"hank"') && /"type":"(snap|welcome)"/.test(s))
        try {
          const n = (JSON.parse(s) as { npcs?: { id: string; x: number; z: number; pausedAt?: unknown; errand?: unknown }[] })
            .npcs?.find((x) => x.id === 'hank');
          if (n) hankWire = { x: n.x, z: n.z, pausedAt: n.pausedAt, errand: n.errand };
        } catch {}
      if (!/"type":"(act|survival|error|actDone|talk|npcSay)"/.test(s)) return;
      try {
        const m = JSON.parse(s) as Record<string, unknown>;
        const a = m.action as Record<string, unknown> | undefined;
        wire.push(
          `${dir} ${String(m.type)}${a ? `:${String(a.type)}` : ''}${m.code ? ` ${String(m.code)}` : ''}${m.reason ? ` (${String(m.reason)})` : ''}${typeof m.text === 'string' ? ` [${m.text.length} ch]` : ''}${m.replyTo ? ` re ${String(m.replyTo).slice(0, 8)}` : ''}${m.deep ? ' DEEP' : ''}`,
        );
      } catch {}
      if (wire.length > 40) wire.shift();
    };
    ws.on('framesent', (f) => keep('→', f.payload));
    ws.on('framereceived', (f) => keep('←', f.payload));
  });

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
    while ((await hk(page, (h) => h.creation.state().step)) < 5) await page.click('#creation .nav .skip');
    // settler names are letters, spaces and hyphens: digits spelt as letters
    const settler = 'Slice ' + [...String(Date.now() % 100000)].map((d) => 'abcdefghij'[Number(d)]).join('');
    await page.fill('#creation .step .field input', settler);
    await page.click('#creation .nav .enter');
    await expect
      .poll(() => hk(page, (h) => JSON.stringify(h.firstSettler())), { timeout: 20_000, message: 'never settled' })
      .toBe(JSON.stringify({ held: false, asking: false }));
    await expect(page.locator('#intro')).toHaveClass(/off/);
  });

  // ---- the v1 first session (docs/design/drafts/first-session-v1.md): the tent stands at once, the frog leads through
  // moving, the view and the map, Simone through picking, the bag and the pair, and one offer ends it ----
  const lesson = () => hk(page, (h) => h.lesson());
  const stepIs = (step: string, why: string) =>
    expect.poll(async () => (await lesson()).step, { timeout: 60_000, message: why }).toBe(step);
  const simonePos = async () => {
    const s = (await hk(page, (h) => h.townsfolk())).find((t) => t.id === 'simone');
    if (!s) throw new Error('Simone is not in town');
    return { x: s.tx, z: s.tz };
  };

  await stage('3 the welcome: a tent already stands, a tent kit in the bag, the frog speaks, the objective is to move', async () => {
    await expect.poll(() => has(page, 'tent-kit').then((s) => s.length), { timeout: 20_000 }).toBe(1);
    await expect.poll(() => hk(page, (h) => JSON.stringify(h.camps())), { timeout: 20_000 }).toMatch(/"tent":true/);
    await stepIs('move', 'the lesson card never started');
    await expect(page.locator('#lessonCard h2')).toHaveText('Try moving!');
    await expect(page.locator('#sayCard')).toContainText('Go on, then');
  });

  await stage('4 move: walk forward and turn both ways, and the card moves on to the view', async () => {
    const at = await hk(page, (h) => ({ x: h.P.x, z: h.P.z, yaw: h.yaw() }));
    // forward: the server counts metres it saw you walk; turning: it counts the turn between your moves
    await walkTo(page, { x: at.x - Math.sin(at.yaw) * -3, z: at.z + Math.cos(at.yaw) * 3 }, 0.3).catch(() => {});
    for (const turn of [1.2, -1.2, 0, 1.2, -1.2]) {
      await hk(page, (h) => h.pushMove());
      await page.evaluate(`(() => { const h = window.__h; h.set(h.P.x, h.P.z, h.yaw() + ${turn}, 0); h.step(1/60, false); h.pushMove(); })()`);
      await page.waitForTimeout(300);
    }
    await stepIs('view', 'walking and turning never moved the lesson on');
  });

  await stage('5 view: V changes the view, then the map step', async () => {
    await page.keyboard.press('KeyV');
    await stepIs('map', 'pressing V was not enough for the lesson');
  });

  await stage('6 map: M opens and closes it, then find Simone (the map marks her)', async () => {
    await page.keyboard.press('KeyM');
    await expect.poll(() => hk(page, (h) => h.map().open)).toBe(true);
    await page.keyboard.press('KeyM');
    await expect.poll(() => hk(page, (h) => h.map().open)).toBe(false);
    await stepIs('findSimone', 'opening and closing the map was not enough');
    await expect(page.locator('#minimap')).toBeVisible();
    // the minimap redraws a few times a second as frames go by (?shot steps them by hand)
    await expect
      .poll(() => hk(page, (h) => (h.step(0.3, false), h.clock().targets)))
      .toContain('Simone de Bouquet');
  });

  await stage('7 find Simone: walk towards her; she notices you and comes over', async () => {
    const s = await simonePos();
    await walkTo(page, s, 9).catch(() => {});
    // she walks over by herself (within about 10 m); standing still, wait for the step to move on
    for (const end = Date.now() + 120_000; Date.now() < end && (await lesson()).step === 'findSimone'; ) {
      await hk(page, (h) => (h.step(1 / 60, false), h.pushMove()));
      const now = await simonePos();
      const me = await hk(page, (h) => ({ x: h.P.x, z: h.P.z }));
      if (Math.hypot(now.x - me.x, now.z - me.z) > 3) await walkTo(page, now, 2.5).catch(() => {});
      await page.waitForTimeout(500);
    }
    await stepIs('pick', 'meeting Simone did not start the picking lesson');
  });

  await stage('8 pick: A → Pick the mushroom that is coming up', async () => {
    const spot = (await hk(page, (h) => h.fungiAt())).find((f) => f.id.startsWith('lesson-demo'));
    if (!spot) throw new Error('no tutorial mushroom in the ground');
    await walkTo(page, spot, 1.5);
    await face(page, spot);
    await page.keyboard.press('KeyA');
    await choose(page, /Pick /);
    await stepIs('bag', 'picking the mushroom did not move the lesson on');
  });

  await stage('9 bag: I opens the bag, I closes it', async () => {
    await page.keyboard.press('KeyI');
    await expect.poll(() => hk(page, (h) => h.ui())).toBe('inventory');
    await page.keyboard.press('KeyI');
    await stepIs('pair', 'opening and closing the bag did not move the lesson on');
  });

  await stage('10 pair: find the two lacepipes (the count goes 1 / 2, 2 / 2)', async () => {
    for (let n = 1; n <= 2; n++) {
      const spot = (await hk(page, (h) => h.fungiAt())).find((f) => f.id.startsWith('lesson-pair'));
      if (!spot) throw new Error(`no lacepipe in the ground for number ${n}`);
      await walkTo(page, spot, 1.5);
      await face(page, spot);
      await page.keyboard.press('KeyA');
      await choose(page, /Pick /);
      if (n === 1) await expect(page.locator('#lessonCard .lesson-count')).toHaveText('1 / 2', { timeout: 20_000 });
      await hk(page, (h) => h.step(1 / 60, false));
    }
    await stepIs('offer', 'two lacepipes did not move the lesson on');
  });

  await stage('11 offer: near Simone, A → Offer, her thanks, then the frog\'s farewell', async () => {
    for (const end = Date.now() + 60_000; Date.now() < end; ) {
      const s = await simonePos();
      const me = await hk(page, (h) => ({ x: h.P.x, z: h.P.z }));
      if (Math.hypot(s.x - me.x, s.z - me.z) <= 2.5) break;
      await walkTo(page, s, 2).catch(() => {});
    }
    await page.keyboard.press('KeyA');
    await choose(page, /Offer /);
    await stepIs('farewell', 'the offer did not end the lessons');
    await expect(page.locator('#sayCard')).toContainText('You know where I am');
    await page.locator('#sayCard .say-close').click();
    await expect.poll(async () => (await lesson()).card, { timeout: 30_000, message: 'the card stayed after the farewell' }).toBe(false);
  });

  await stage('8 a deep talk with Hank: walk up, Space, five turns, he answers each', async () => {
    const hank = (await hk(page, (h) => h.townsfolk())).find((t) => t.id === 'hank');
    expect(hank, 'Hank is not in town').toBeTruthy();
    if (!hank) return;
    // up to him, within talk range (3 m); he may still be walking home after the knife, so keep re-reading where he is.
    // Go by where the server has him (tx, tz): in ?shot the drawn body only eases on when the test steps a frame.
    // Done again before every line: his day goes by real New York time, so on some runs he walks on mid-talk
    const settle = () => hk(page, (h) => { for (let i = 0; i < 180; i++) h.step(1 / 60, false); });
    const gap = async () => {
      const now = (await hk(page, (h) => h.townsfolk())).find((t) => t.id === 'hank') ?? hank;
      const me = await hk(page, (h) => ({ x: h.P.x, z: h.P.z }));
      return { now, m: Math.hypot(now.tx - me.x, now.tz - me.z) };
    };
    const talking = () => hk(page, (h) => h.talk().open);
    const approach = async () => {
      if ((await gap()).m < 3 && (await talking())) return;
      for (let i = 0; i < 20; i++) {
        // walking keys are off while the talk box has the focus: close it first
        if (await talking()) await page.keyboard.press('Escape');
        const { now, m } = await gap();
        if (m >= 2.2) {
          await walkTo(page, { x: now.tx, z: now.tz }, 2.0).catch(() => {});
          continue;
        }
        await settle();
        await face(page, { x: now.tx, z: now.tz });
        await page.keyboard.press('Space');
        // he may have stepped out of reach meanwhile: then follow again
        for (let w = 0; w < 6; w++) {
          if (await talking()) return;
          await page.waitForTimeout(500);
        }
      }
      throw new Error(`no talk opened with Hank; ${JSON.stringify((await gap()).now)}`);
    };
    // in mock, a turn of 60+ characters is judged deep enough (backend2's #462): three in a row run the talk deep
    const said = [
      'Hello, Hank. I only got here today, and the frog and Simone have been showing me round.',
      'It is stranger than I thought it would be, to start again somewhere with nobody who knows me.',
      'Somebody told me you know the mushrooms here. What would you want a newcomer to learn first?',
      'I lost someone before I came here, and I still talk to them.',
      'Do you ever miss where you came from?',
    ];
    for (const [i, line] of said.entries()) {
      // a person types for a while between lines (the server takes three quickly, then one every 5 s: src/sim/config.ts)
      if (i > 0) await page.waitForTimeout(5_500);
      await approach();
      const n = (await hk(page, (h) => h.talk().lines)).length;
      await page.locator('#npcTalk input').first().fill(line);
      await page.keyboard.press('Enter');
      // Hank's own answer (a refusal or a note is a line too, but not an answer)
      const answered = async () =>
        (await hk(page, (h) => h.talk().lines)).slice(n + 1).some((l) => l.startsWith('Hank Walden: '));
      for (let w = 0; w < 120 && !(await answered()); w++) await page.waitForTimeout(500);
      if (!(await answered()))
        throw new Error(
          `Hank didn't answer "${line.slice(0, 30)}…"; where: ${JSON.stringify(await hk(page, (h) => ({ me: { x: h.P.x, z: h.P.z }, drawn: h.townsfolk().find((t) => t.id === 'hank') })))} vs the server's last ${JSON.stringify(hankWire)}; the box: ${(await hk(page, (h) => h.talk().lines)).slice(-3).join(' / ')}; the socket: ${wire.slice(-6).join(', ')}`,
        );
    }
    // the depth the server judged (test builds only send it): the talk with Hank ran deep
    expect(
      await hk(page, (h) => h.talk().deep),
      `the talk with Hank never ran deep; the socket: ${wire.slice(-16).join(', ')}`,
    ).toContain('hank');
  });

  expect.soft(errors, 'console errors').toEqual([]);
  for (const f of findings) console.log(`SLICE ${f}`);
  expect(findings).toEqual([]);
});

