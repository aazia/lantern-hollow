// The welcome (survival.md §16.7 step 2): about 30 s after a new settler arrives, the most active free NPC nearby walks
// over and says its pre-written welcome (characters' lines), then talk goes on as usual. Hank's knife waits for the
// welcome and the settler's claim; if Hank is the welcomer, his welcome carries the knife.
import { describe, expect, it } from 'vitest';
import { PLACES } from '../../shared/places.ts';
import { CAST } from '../../src/sim/cast.ts';
import { KNIFE_VISIT, SIM_CONFIG, WELCOME } from '../../src/sim/config.ts';
import { chooseWelcomer, fillWelcome, freePlace } from '../../src/sim/welcome.ts';
import { makeTown, reply } from './harness.ts';

const settle = async () => {
  for (let i = 0; i < 10; i++) await new Promise((r) => setTimeout(r, 0));
};
function town(opts: Parameters<typeof makeTown>[0] = {}) {
  return makeTown({ busy: {}, script: async () => reply({ say: 'Mm.', intent: false }), ...opts });
}
type Town = ReturnType<typeof town>;
async function run(t: Town, ms: number, stepMs: number = SIM_CONFIG.tickMs) {
  for (let left = ms; left > 0; left -= stepMs) {
    t.clock.advance(Math.min(stepMs, left));
    t.core.tick();
    await settle();
  }
}
/** Make an NPC the liveliest: director events in the last week. */
function lively(t: Town, npcId: string, n = 5) {
  for (let i = 0; i < n; i++)
    t.sql.run(
      "INSERT INTO director_log (kind, actors, at, near_players) VALUES ('npcTalk', ?, ?, 0)",
      JSON.stringify([npcId, 'nobody']),
      t.clock.now() - i * 3_600_000,
    );
}
const visitOf = (t: Town, npcId: string) => {
  const e = t.core.errands.get(npcId);
  return e?.kind === 'visit' && e.leg === 'out' ? e : undefined;
};
const welcomedAt = (t: Town, playerId: string) =>
  t.sql.one<{ value: string }>('SELECT value FROM meta WHERE key = ?', `welcomed:${playerId}`)?.value;
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Is `text` one of this NPC's welcome lines, with `name` and some place filled in? */
const isWelcome = (npcId: string, name: string, text: string | undefined) =>
  !!text &&
  (CAST.find((n) => n.id === npcId)?.cast.welcome?.lines ?? []).some((l) =>
    new RegExp(`^${escape(l).replace('\\{name\\}', escape(name)).replace('\\{place\\}', '.+')}$`).test(text),
  );
/** Where to stand: 40 m from every NPC's spot now isn't possible in a small hollow; 30 m from the welcomer is enough. */
const awayFrom = (t: Town, npcId: string, m: number) => {
  const n = t.core.npcPose(npcId);
  return { x: n.x + (n.x > 0 ? -m : m), z: n.z };
};

describe('who welcomes, and the words (pure)', () => {
  it('the most active nearby; nobody near: the most active anywhere; ties to the nearer; nobody free: null', () => {
    const c = [
      { id: 'bagel', distM: 20, score: 3 },
      { id: 'bagel', distM: 50, score: 7 },
      { id: 'hank', distM: 200, score: 20 },
    ];
    expect(chooseWelcomer(c, 80)).toBe('bagel');
    expect(chooseWelcomer(c, 10)).toBe('hank');
    expect(chooseWelcomer([c[0]!, { id: 'simone', distM: 5, score: 3 }], 80)).toBe('simone');
    expect(chooseWelcomer([], 80)).toBeNull();
  });

  it('{place} is the nearest named ground with no camp near it, read inside a sentence', () => {
    const glade = PLACES.find((p) => p.id === 'fairy-glade');
    expect(glade).toBeDefined();
    const at = { x: glade?.x ?? 0, z: glade?.z ?? 0 };
    expect(freePlace(at, PLACES, [], 15)).toBe('the fairy glade');
    expect(freePlace(at, PLACES, [at], 15)).not.toBe('the fairy glade'); // a camp there: the next one
    const river = PLACES.find((p) => p.id === 'river');
    expect(freePlace({ x: river?.x ?? 0, z: river?.z ?? 0 }, PLACES, [], 15)).not.toMatch(/river|reef/); // not water
  });

  it('a name is put in as it is, never read as a pattern or a slot', () => {
    expect(fillWelcome('Hi {name}, by {place}.', '$& {place}', 'the dance ground')).toBe(
      'Hi $& {place}, by the dance ground.',
    );
  });

  it("every NPC has characters' welcome: Simone invites a talk, the rest send you to her, Hank's gives the knife", () => {
    for (const n of CAST) {
      const lines = n.cast.welcome?.lines ?? [];
      expect(lines.length, n.id).toBeGreaterThanOrEqual(2);
      for (const l of lines) {
        expect(l, n.id).toMatch(/Pitch your tent here/);
        if (n.id === 'simone') expect(l).not.toMatch(/find Simone/);
        else expect(l, n.id).toMatch(/Simone/);
        if (n.id === 'hank') expect(l).toMatch(/yours now/i);
      }
    }
  });
});

describe('the welcome (server)', () => {
  it('at 30 s the liveliest walks over and says its own line, once; then talk goes on with the AI', async () => {
    const t = town();
    lively(t, 'bagel');
    const kip = t.joinAt('Kip', awayFrom(t, 'bagel', 30));
    await run(t, WELCOME.afterMs - SIM_CONFIG.tickMs);
    expect(visitOf(t, 'bagel')).toBeUndefined();
    await run(t, 2 * SIM_CONFIG.tickMs);
    expect(visitOf(t, 'bagel')?.playerId).toBe(kip);
    const callsBefore = t.calls.length;
    await run(t, 40_000);
    const said = t.openers().filter((m) => m.npcId === 'bagel');
    expect(said).toHaveLength(1);
    expect(isWelcome('bagel', 'Kip', said[0]?.text)).toBe(true);
    expect(said[0]?.fallback).toBe(false);
    expect(t.calls.length).toBe(callsBefore); // pre-written: no AI call for the welcome itself
    expect(welcomedAt(t, kip)).toBeDefined();
    expect(t.core.survival.carries(kip, 'knife')).toBe(0); // the knife is Hank's to bring, later

    // The settler answers: an ordinary AI turn, with the welcome in the history.
    await t.core.talk(kip, {
      type: 'talk',
      v: 1,
      msgId: 'w-1',
      seqAck: 0,
      npcId: 'bagel',
      text: 'Thank you!',
    });
    await settle();
    expect(t.calls.length).toBeGreaterThan(callsBefore);
    expect(t.calls.at(-1)?.user ?? '').toContain('free ground');

    await run(t, 30 * 60_000, 60_000);
    expect(t.openers().filter((m) => m.npcId === 'bagel' && isWelcome('bagel', 'Kip', m.text))).toHaveLength(
      1,
    );
  });

  it('the knife waits: not before the claim, not straight after the welcome; then Hank comes', async () => {
    const t = town();
    lively(t, 'bagel');
    const at = awayFrom(t, 'bagel', 30);
    const kip = t.joinAt('Kip', at);
    await run(t, WELCOME.afterMs + 60_000); // welcomed by now
    expect(welcomedAt(t, kip)).toBeDefined();
    await run(t, SIM_CONFIG.npc.conversationLeaseMs + 10_000, 30_000); // Bagel's talk over
    expect(visitOf(t, 'hank')).toBeUndefined(); // no claim yet
    t.core.camps.claim(kip, { x: at.x, z: at.z + 6, shape: 'dome', colour: '#c06040' });
    await run(t, 2 * SIM_CONFIG.tickMs);
    expect(visitOf(t, 'hank')?.playerId).toBe(kip);
    expect(KNIFE_VISIT.afterMs).toBeGreaterThan(WELCOME.afterMs);
  });

  it('when Hank is the liveliest, his welcome is the knife visit: one walk, his line, the knife', async () => {
    const t = town();
    lively(t, 'hank', 9);
    const n = t.core.npcPose('hank');
    const kip = t.joinAt('Kip', { x: n.x + (n.x > 0 ? -30 : 30), z: n.z });
    await run(t, WELCOME.afterMs + SIM_CONFIG.tickMs);
    expect(visitOf(t, 'hank')?.playerId).toBe(kip);
    await run(t, 40_000);
    const said = t.openers().filter((m) => m.npcId === 'hank');
    expect(said).toHaveLength(1);
    expect(isWelcome('hank', 'Kip', said[0]?.text)).toBe(true);
    expect(t.core.survival.carries(kip, 'knife')).toBe(1);
  });

  it('no welcome for a settler with a camp already, or one who has already talked with someone', async () => {
    const camped = town();
    lively(camped, 'bagel');
    const at = awayFrom(camped, 'bagel', 30);
    const mo = camped.joinAt('Mo', at);
    camped.core.camps.claim(mo, { x: at.x, z: at.z + 6, shape: 'dome', colour: '#c06040' });
    await run(camped, WELCOME.afterMs + 2 * SIM_CONFIG.tickMs);
    expect(visitOf(camped, 'bagel')).toBeUndefined();
    expect(welcomedAt(camped, mo)).toBe('0');

    const chatty = town();
    lively(chatty, 'bagel');
    const bo = chatty.join('Bo', 2); // by Hank
    await chatty.talk(bo, 'Hello.');
    await run(chatty, SIM_CONFIG.npc.conversationLeaseMs + 2 * SIM_CONFIG.tickMs, 30_000); // the talk over
    expect(visitOf(chatty, 'bagel')).toBeUndefined();
    expect(welcomedAt(chatty, bo)).toBe('0');
  });

  it('with the AI down the welcome is the same pre-written line', async () => {
    const t = town({ script: async () => Promise.reject(new Error('down')) });
    lively(t, 'bagel');
    t.joinAt('Kip', awayFrom(t, 'bagel', 30));
    await run(t, WELCOME.afterMs + 40_000 + SIM_CONFIG.tickMs);
    const said = t.openers().filter((m) => m.npcId === 'bagel');
    expect(isWelcome('bagel', 'Kip', said[0]?.text)).toBe(true);
  });
});
