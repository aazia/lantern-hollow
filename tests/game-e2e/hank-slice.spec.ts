// The Hank slice, end to end (CLAUDE.md §0, the first milestone): arrival → first settler → tent → Hank's knife →
// one hunt → (cook: TODO until #359) → one meal → one deep talk with Hank, in the real game against wrangler dev with
// mock AI (no live calls, blank secrets: playwright.game.config.mjs). Each stage runs even if one before it broke, so
// one run reports every step; what broke is printed as SLICE lines at the end, and the test fails if anything did.
import { expect, test, type Page } from '@playwright/test';
import { planRoutes } from '../../src/sim/paths.ts';
import { COLLIDERS, PLAYER_RADIUS } from '../../shared/colliders.ts';
import HARVESTS from '../../content/rules/harvests.json' with { type: 'json' };

const HUNTABLE = new Set(HARVESTS.hunt.map((h) => h.species));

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

test('the Hank slice: arrive, settle, pitch, Hank brings the knife, hunt, eat, a deep talk with Hank', async ({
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

  await stage('3 the welcome: a tent kit in the bag', async () => {
    await expect.poll(() => has(page, 'tent-kit').then((s) => s.length), { timeout: 20_000 }).toBe(1);
  });

  await stage('4 tent: A → pitch → mark the spot → a claim that stands at dawn', async () => {
    // a little way off the arrival bank, on open ground
    // the nearest ground the game itself would take for any tent shape (no clearing, river, place, camp, or crowding);
    // the preview stands 2.8 m ahead of you (src/ui/pitch.ts AHEAD), so stand that far short of it, facing it
    const spot = await hk(page, (h) => {
      const ok = (x: number, z: number) => ['ridge', 'dome', 'lean-to'].every((t) => h.spotProblem(x, z, t) === null);
      for (let r = 4; r <= 24; r += 1)
        for (let k = 0; k < 24; k++) {
          const a = (k / 24) * Math.PI * 2;
          const x = h.P.x + r * Math.cos(a), z = h.P.z + r * Math.sin(a);
          if (ok(x, z)) return { x, z, sx: h.P.x + (r - 2.8) * Math.cos(a), sz: h.P.z + (r - 2.8) * Math.sin(a) };
        }
      return null;
    });
    if (!spot) throw new Error('no ground a tent can take within 24 m of the arrival');
    await walkTo(page, { x: spot.sx, z: spot.sz }, 0.15);
    await face(page, spot);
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
    // stay put; he comes to you (survival.md §16.7 step 6). How long depends on how fast the tent went up: past 30 s
    // another townsperson walks over to welcome you first, and Hank waits out their talk (about 200 s if you say
    // nothing, as here), so the knife can be five or six minutes after arriving. A wall-clock deadline, not a count
    for (const end = Date.now() + 420_000; Date.now() < end && (await has(page, 'knife')).length === 0; ) {
      await hk(page, (h) => (h.step(1 / 60, false), h.pushMove()));
      await page.waitForTimeout(500);
    }
    const where = await hk(page, (h) => ({ me: { x: h.P.x, z: h.P.z }, hank: h.townsfolk().find((t) => t.id === 'hank') }));
    expect((await has(page, 'knife')).length, `no knife after 7 minutes; ${JSON.stringify(where)}`).toBe(1);
    // his greeting is an opener: a bubble over him (waiting for Space) while the box is closed, or a line in it
    const t = await hk(page, (h) => h.talk());
    expect(t.lines.length + (t.waiting.includes('hank') ? 1 : 0), 'Hank gave the knife without a word').toBeGreaterThan(0);
  });

  await stage('6 hunt: walk to a creature, A → Hunt → meat in the bag', async () => {
    const meat = async () =>
      (await hk(page, (h) => h.bag().items)).filter((s) => s.item.endsWith('-meat')).length;
    const before = await meat();
    const refusals: string[] = [];
    const tried = new Set<string>();
    for (let tries = 0; tries < 8 && (await meat()) <= before; tries++) {
      const me = await hk(page, (h) => ({ x: h.P.x, z: h.P.z }));
      const prey = (await hk(page, (h) => h.wild()))
        .filter((w) => !w.gone && HUNTABLE.has(w.species) && !tried.has(w.id))
        .sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0];
      if (!prey) throw new Error('no huntable creature out anywhere near');
      tried.add(prey.id);
      // h.wild() is where each creature is drawn, which trails where it is (what A → Hunt goes by) until frames are
      // stepped, and on a slow machine by metres: let the drawing catch up before walking, and follow one that moved
      const caughtUp = async () => {
        await hk(page, (h) => {
          for (let i = 0; i < 60; i++) h.step(1 / 60, false);
        });
        return (await hk(page, (h) => h.wild())).find((c) => c.id === prey.id);
      };
      const hunt = action(page, /Hunt /);
      let why = `no Hunt offered by the ${prey.species}`;
      let offered = false;
      for (let go = 0; go < 3 && !offered; go++) {
        try {
          await walkTo(page, (await caughtUp()) ?? prey, 1.2);
        } catch {
          why = `couldn't reach the ${prey.species}`;
          break;
        }
        const d = await caughtUp();
        await face(page, d ?? prey);
        await page.keyboard.press('KeyA');
        offered = (await hunt.count()) > 0;
        if (offered) break;
        const at = await hk(page, (h) => ({ x: h.P.x, z: h.P.z, ui: h.ui() }));
        why = `no Hunt offered by the ${prey.species} at ${d ? Math.hypot(d.x - at.x, d.z - at.z).toFixed(1) + ' m' : '(gone)'}, ui ${at.ui}`;
        await page.keyboard.press('Escape');
      }
      if (!offered) {
        refusals.push(why);
        continue;
      }
      const notesBefore = (await hk(page, (h) => h.notes())).length;
      await hunt.click();
      // meat, or the server's word on why not (a note): whichever comes first
      await expect
        .poll(async () => (await meat()) > before || (await hk(page, (h) => h.notes())).length > notesBefore, {
          timeout: 20_000,
          message: `no meat and no word from the server after Hunt; the socket: ${wire.slice(-8).join(', ')}`,
        })
        .toBe(true);
      if ((await meat()) <= before) refusals.push((await hk(page, (h) => h.notes())).slice(notesBefore).join(' / '));
    }
    if (refusals.length) console.log(`SLICE-NOTE 6 hunt refused before it worked: ${refusals.join(' | ')}`);
    expect(await meat(), `no meat after 6 tries; the server said: ${refusals.join(' | ')}`).toBeGreaterThan(before);
  });
  await stage('6b cook: walk to the town fire, A → Cook → the roast in the bag', async () => {
    await walkTo(page, { x: -15.5, z: 99 }, 0.5);
    await face(page, { x: -15.5, z: 97 });
    await page.keyboard.press('KeyA');
    await choose(page, /Cook /);
    await expect
      .poll(async () => (await hk(page, (h) => h.bag().items)).some((s) => /roast|grilled/.test(s.item)), {
        timeout: 20_000,
        message: 'nothing cooked came off the fire',
      })
      .toBe(true);
  });

  await stage('7 eat: A → Eat → the stomach fills', async () => {
    // a new settler starts fed, so the stomach's word may not move: the server's "ate" note is the sign
    await page.keyboard.press('KeyA');
    await choose(page, /Eat /);
    await expect
      .poll(() => hk(page, (h) => h.notes().some((n) => /^You eat /.test(n))), { timeout: 20_000, message: 'no "You eat" note' })
      .toBe(true);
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
      'Thank you for the knife, Hank. I used it on my very first hunt today.',
      'It was harder than I thought it would be, taking a life just for a meal.',
      'You said a good knife is a kind of promise. What did you mean by that?',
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

