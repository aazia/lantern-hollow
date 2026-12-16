// NPCs start conversations when you run into them, if they feel like it (npcs.md §5.5f).
import { describe, expect, it } from 'vitest';
import { decideOpener, Encounters, OPENER, type Temperament } from '../../src/sim/openers.ts';
import { createRng } from '../../src/sim/rng.ts';
import { linesFor } from '../../src/sim/npcTurn.ts';
import { FIRST_NPC } from '../../src/sim/cast.ts';

const LINES = linesFor(FIRST_NPC);
import { TransportError } from '../../server/llm/types.ts';
import { makeTown, reply } from './harness.ts';

const always: Temperament = { sociability: 1, moodByPhase: { dawn: 1, day: 1, dusk: 1, night: 1 } };
const never: Temperament = { sociability: 0, moodByPhase: { dawn: 1, day: 1, dusk: 1, night: 1 } };
const free = {
  phase: 'night' as const,
  npcBusyWithOther: false,
  msSinceLastOpener: Infinity,
  msSinceLastTalk: Infinity,
};

/** A settler who already has a knife, so Hank's welcome gift (which always opens) doesn't come into it. */
function armed(t: ReturnType<typeof makeTown>, playerId: string): string {
  const p = t.core.survival.get(playerId);
  t.core.survival.save(
    playerId,
    { ...p, bag: { ...p.bag, items: [{ item: 'knife', qty: 1 }] } },
    t.clock.now(),
  );
  return playerId;
}

describe('decideOpener', () => {
  it('follows mood: sociable NPCs open, unsociable ones never', () => {
    expect(decideOpener(always, free, createRng('a'))).toEqual({ open: true });
    expect(decideOpener(never, free, createRng('a'))).toEqual({ open: false, why: 'not_in_the_mood' });
  });
  it('a sociability of 0.6 opens roughly 60% of the time, less when the mood is low', () => {
    const t: Temperament = { sociability: 0.6, moodByPhase: { dawn: 1, day: 1, dusk: 0.5, night: 1 } };
    const rate = (phase: 'night' | 'dusk') => {
      const r = createRng('rate');
      let n = 0;
      for (let i = 0; i < 2000; i++) if (decideOpener(t, { ...free, phase }, r).open) n++;
      return n / 2000;
    };
    expect(rate('night')).toBeGreaterThan(0.55);
    expect(rate('night')).toBeLessThan(0.65);
    expect(rate('dusk')).toBeLessThan(0.35);
  });
  it('never when busy with someone else, recently greeted, or just talking', () => {
    const r = createRng('b');
    expect(decideOpener(always, { ...free, npcBusyWithOther: true }, r)).toMatchObject({ why: 'busy' });
    expect(decideOpener(always, { ...free, msSinceLastOpener: OPENER.cooldownMs - 1 }, r)).toMatchObject({
      why: 'cooldown',
    });
    expect(decideOpener(always, { ...free, msSinceLastTalk: 1000 }, r)).toMatchObject({ why: 'just_talked' });
  });
});

describe('encounters', () => {
  it('one decision per encounter; walk 6 m away to reset', () => {
    const e = new Encounters();
    expect(e.entered('k', 10)).toBe(false);
    expect(e.entered('k', 2.9)).toBe(true);
    expect(e.entered('k', 1)).toBe(false); // still the same encounter
    expect(e.entered('k', 5)).toBe(false); // not far enough to reset
    expect(e.entered('k', 2)).toBe(false);
    expect(e.entered('k', 7)).toBe(false); // reset
    expect(e.entered('k', 2)).toBe(true);
  });
});

describe('NPC starts a conversation', () => {
  it('walking up to a sociable NPC: it speaks first, with the AI, and remembers it', async () => {
    const t = makeTown({
      temperament: always,
      script: async () => reply({ say: 'Oh! Hello, Kip. Mind the wick.', intent: false }),
    });
    const kip = t.join('Kip', 10);
    expect(await t.walkUp(kip)).toBe(true);
    expect(t.openers()).toHaveLength(1);
    expect(t.openers()[0]).toMatchObject({ text: 'Oh! Hello, Kip. Mind the wick.', fallback: false });
    expect(t.calls[0]?.user).toContain('just walked up');
    expect(t.sql.one<{ n: number }>("SELECT COUNT(*) AS n FROM lines WHERE source = 'npc'")?.n).toBe(1);
  });

  it('an unsociable NPC lets you pass', async () => {
    const t = makeTown({ temperament: never, script: async () => reply({ say: 'x', intent: false }) });
    expect(await t.walkUp(armed(t, t.join('Kip', 10)))).toBe(false);
    expect(t.calls).toHaveLength(0);
  });

  it('does not greet the same player again within the cooldown, even across encounters', async () => {
    const t = makeTown({
      temperament: always,
      script: async () => reply({ say: 'Hello again.', intent: false }),
    });
    const kip = t.join('Kip', 10);
    await t.walkUp(kip);
    t.clock.advance(3_000);
    // walk away (> 6 m) and back
    const n = t.core.snapshot().npcs[0]!;
    for (let d = 1; d <= 9; d++) {
      t.clock.advance(200);
      t.core.move(kip, { type: 'move', v: 1, msgId: `a${d}`, seqAck: 0, x: n.x + d, y: 0, z: n.z, rotY: 0 });
    }
    t.core.tick();
    t.clock.advance(61_000);
    t.core.tick(); // lease expires
    await t.walkUp(kip, 9);
    expect(t.openers()).toHaveLength(1);
  });

  it('AI down: a pre-written greeting stands in', async () => {
    const t = makeTown({
      temperament: always,
      script: async () => {
        throw new TransportError('down', 'server');
      },
    });
    await t.walkUp(armed(t, t.join('Kip', 10)));
    expect(LINES.greet).toContain(t.openers()[0]?.text);
    expect(t.openers()[0]?.fallback).toBe(true);
  });

  it('if the player walks off while the line is being written, the NPC says nothing and frees up', async () => {
    let finish!: () => void;
    let started!: () => void;
    const inFlight = new Promise<void>((r) => (started = r));
    const t = makeTown({
      temperament: always,
      script: () => {
        started();
        return new Promise((r) => (finish = () => r(reply({ say: 'Hello!', intent: false }))));
      },
    });
    const kip = t.join('Kip', 4);
    const n = t.core.snapshot().npcs[0]!;
    t.clock.advance(200);
    const r = t.core.move(kip, {
      type: 'move',
      v: 1,
      msgId: 'in',
      seqAck: 0,
      x: n.x + 2,
      y: 0,
      z: n.z,
      rotY: 0,
    });
    await inFlight; // the AI call is now in flight
    for (let d = 3; d <= 12; d += 3) {
      t.clock.advance(300);
      t.core.move(kip, {
        type: 'move',
        v: 1,
        msgId: `out${d}`,
        seqAck: 0,
        x: n.x + d,
        y: 0,
        z: n.z,
        rotY: 0,
      });
    }
    finish();
    expect(await r?.opener).toBe(false);
    expect(t.openers()).toHaveLength(0);
    expect(t.sql.one<{ busy_with: string | null }>('SELECT busy_with FROM npc_state')?.busy_with).toBeNull();
  });

  it('never opens on someone while busy talking with another player', async () => {
    let finish!: () => void;
    // Resolves once the reply call has really started (no fixed wait: under load it starts late).
    let started!: () => void;
    const callStarted = new Promise<void>((r) => (started = r));
    const t = makeTown({
      temperament: always,
      script: () =>
        new Promise((r) => {
          finish = () => r(reply({ say: 'hm', intent: false }));
          started();
        }),
    });
    const wren = t.join('Wren');
    const talking = t.talk(wren, 'hello');
    await callStarted;
    expect(await t.walkUp(t.join('Kip', 10))).toBe(false);
    finish();
    await talking;
  });
});
