// NPCs who saw a mushroom's effect (plan B5): the data, who counts as a witness, the memory they keep, and the line
// they owe the settler the next time they meet (once, prewritten, no AI call).
import { describe, expect, it } from 'vitest';
import effectsJson from '../../content/rules/effects.json' with { type: 'json' };
import witnessJson from '../../content/cast/witness/v1.json' with { type: 'json' };
import { CAST } from '../../src/sim/cast.ts';
import { parseEffects, WITNESS_SIGHTS } from '../../src/sim/effects.ts';
import { WitnessFile, witnessLine } from '../../src/sim/witness.ts';
import type { PlayerSurvival } from '../../src/sim/survival.ts';
import { Witness } from '../../server/core/witness.ts';
import { makeTown, reply } from './harness.ts';

const LINES = WitnessFile.parse(witnessJson).lines;
const FX = parseEffects(effectsJson);

describe('the data', () => {
  it('every town NPC has a line for every kind of sight; each has the settler in it', () => {
    for (const c of CAST) {
      for (const s of WITNESS_SIGHTS) {
        const l = witnessLine(LINES, c.id, s, 'Kip');
        expect(l, `${c.id}/${s}`).toBeTruthy();
        expect(l).toContain('Kip');
      }
    }
  });

  it('visible effects have a sight, private ones none; the name is never read as a pattern', () => {
    for (const e of FX.byId.values()) expect(Boolean(e.witness), e.id).toBe(e.visible);
    expect(witnessLine(LINES, 'hank', 'light', '$&')).toContain('$&');
  });
});

describe('on the server', () => {
  const town = () =>
    makeTown({
      busy: {},
      script: async () =>
        reply({
          say: 'Mm.',
          intent: false,
          scores: { relevance: 2, recognition: 1, continuity: 1, warmth: 2 },
          flags: [],
          reason: 'fine',
        }),
    });
  const give = (t: ReturnType<typeof town>, who: string, item: string) => {
    const p = t.core.survival.get(who);
    const items: PlayerSurvival['bag']['items'] = [
      { item: 'knife', qty: 1 },
      { item, qty: 1, madeAt: t.clock.now() },
    ];
    t.core.survival.save(who, { ...p, bag: { ...p.bag, items } }, t.clock.now());
    return items.findIndex((i) => i.item === item);
  };
  const use = (t: ReturnType<typeof town>, who: string, slot: number) =>
    t.core.act(who, {
      type: 'act',
      v: 1,
      msgId: `u-${Math.random()}`,
      seqAck: 0,
      action: { type: 'use', slot },
    });
  const owed = (t: ReturnType<typeof town>, npc: string) =>
    t.sql.all<{ sight: string; done: number }>('SELECT sight, done FROM follow_ups WHERE npc_id = ?', npc);

  it('Hank, standing close, saw it: remembers, and says so once when they next meet', async () => {
    const t = town();
    const kip = t.join('Kip'); // joins by Hank
    use(t, kip, give(t, kip, 'glowcap'));
    expect(owed(t, 'hank')).toEqual([{ sight: 'light', done: 0 }]);
    expect(
      t.sql.one<{ n: number }>("SELECT COUNT(*) AS n FROM episodes WHERE kind = 'sight'")?.n,
    ).toBeGreaterThan(0);
    // walk off and back: the encounter resets, and his opener is the line
    t.clock.advance(60_000);
    await t.walkUp(kip, 12);
    const said = t.openers().map((m) => m.text);
    expect(said.some((x) => x === witnessLine(LINES, 'hank', 'light', 'Kip'))).toBe(true);
    expect(owed(t, 'hank')).toEqual([{ sight: 'light', done: 1 }]);
  });

  it('a private effect is seen by nobody', () => {
    const t = town();
    const kip = t.join('Kip');
    use(t, kip, give(t, kip, 'veil-lace'));
    expect(t.sql.one<{ n: number }>('SELECT COUNT(*) AS n FROM follow_ups')?.n).toBe(0);
  });

  it('twice in the quiet time is one line owed; a day later it can be owed again', () => {
    const t = town();
    const w = new Witness(t.sql, t.clock);
    const ev = (id: string) => ({
      id,
      playerId: 'p',
      effect: 'glow',
      species: 'glowcap',
      place: null,
      x: 0,
      z: 0,
    });
    expect(w.saw(ev('a'), [{ npcId: 'hank' }], 'light')).toEqual(['hank']);
    expect(w.saw(ev('b'), [{ npcId: 'hank' }], 'light')).toEqual([]);
    expect(w.due('hank', 'p')).toBe('light');
    expect(w.due('hank', 'p')).toBeUndefined(); // said once
    t.clock.advance(3 * 3_600_000);
    expect(w.saw(ev('c'), [{ npcId: 'hank' }], 'giddy')).toEqual(['hank']);
    t.clock.advance(25 * 3_600_000);
    expect(w.due('hank', 'p')).toBeUndefined(); // lapsed
  });
});
