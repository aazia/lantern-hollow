// The journal is given (arcs.md §6.1, J2): during a conversation that runs deep enough (recognition + continuity over
// the last turns, no intimacy bonus) with friendship at least 40, by the first NPC to get there, with one of its offer
// lines right after its reply. Characters' banks: every prompt on one of that NPC's journal themes, at least 20 each.
import { describe, expect, it } from 'vitest';
import type { ServerMessage } from '../../shared/messages.ts';
import { CastFile } from '../../shared/cast.ts';
import { JOURNAL_BANKS } from '../../src/sim/journal-banks.ts';
import { journalDepth } from '../../src/sim/journal.ts';
import { GATES } from '../../src/sim/config.ts';
import { makeTown, reply } from './harness.ts';
import augie from '../../content/cast/augie.json' with { type: 'json' };
import bagel from '../../content/cast/bagel.json' with { type: 'json' };
import bernardo from '../../content/cast/bernardo.json' with { type: 'json' };
import hank from '../../content/cast/hank.json' with { type: 'json' };
import lune from '../../content/cast/lune.json' with { type: 'json' };
import simone from '../../content/cast/simone.json' with { type: 'json' };

type Of<T extends ServerMessage['type']> = Extract<ServerMessage, { type: T }>;
const CASTS = new Map([augie, bagel, bernardo, hank, lune, simone].map((c) => [c.id, CastFile.parse(c)]));

describe("characters' journal banks", () => {
  it('one per NPC; every prompt on that NPC’s journal themes, all themes used, at least 20 prompts', () => {
    expect([...JOURNAL_BANKS.keys()].sort()).toEqual([...CASTS.keys()].sort());
    for (const [id, bank] of JOURNAL_BANKS) {
      const themes = CASTS.get(id)?.journalThemes ?? [];
      expect(bank.prompts.length, id).toBeGreaterThanOrEqual(20);
      for (const p of bank.prompts) expect(themes, `${id}: ${p.theme}`).toContain(p.theme);
      expect(new Set(bank.prompts.map((p) => p.theme)), id).toEqual(new Set(themes));
    }
  });
});

describe('journal depth (pure)', () => {
  it('the average of the last window turns, none before minTurns', () => {
    const { window, minTurns } = GATES.depth;
    expect(journalDepth(Array(minTurns - 1).fill(6))).toBeNull();
    expect(journalDepth([0, 0, ...Array(window).fill(4)])).toBe(4);
  });
});

const deep = { relevance: 2, recognition: 3, continuity: 2, warmth: 2 };
const shallow = { relevance: 2, recognition: 1, continuity: 0, warmth: 2 };

function town(scores: typeof deep) {
  const t = makeTown({
    journal: true,
    busy: {},
    script: async () =>
      reply({
        say: 'Mm.',
        intent: false,
        scores,
        flags: [],
        reason: 'listening',
        topics: [],
        quote_used: null,
      }),
  });
  const kip = t.join('Kip');
  const friends = (v: number) =>
    t.sql.run(
      "INSERT OR REPLACE INTO bonds (npc_id, other_kind, other_id, value, updated_at) VALUES ('hank', 'player', ?, ?, 0)",
      kip,
      v,
    );
  const journal = () =>
    (t.sent.filter((s) => s.m.type === 'journal' && s.to === kip).at(-1)?.m as Of<'journal'> | undefined)
      ?.journal;
  const says = () =>
    t.sent.filter((s) => s.to === kip && s.m.type === 'npcSay').map((s) => (s.m as Of<'npcSay'>).text);
  return { ...t, kip, friends, journal, says };
}

describe('the journal is given (J2)', () => {
  it('deep talk with a friend of 40+: Hank says an offer line after his reply, and the journal arrives', async () => {
    const t = town(deep);
    t.friends(45);
    for (let i = 0; i < GATES.depth.minTurns; i++) await t.talk(t.kip, `the river and my brother, part ${i}`);
    expect(t.journal()?.buddy).toEqual({ npcId: 'hank', name: 'Hank Walden' });
    const said = t.says();
    expect(JOURNAL_BANKS.get('hank')?.offer).toContain(said.at(-1));
    expect(said.at(-2)).toBe('Mm.'); // his reply first, then the offer
    // Once: more deep talk gives nothing more.
    await t.talk(t.kip, 'and again');
    expect(t.sent.filter((s) => s.m.type === 'journal').length).toBe(1);
  });

  it('not yet: too shallow, or not friends enough', async () => {
    const a = town(shallow);
    a.friends(80);
    for (let i = 0; i < 5; i++) await a.talk(a.kip, `small talk ${i}`);
    expect(a.journal()).toBeUndefined();
    const b = town(deep);
    b.friends(10);
    for (let i = 0; i < 5; i++) await b.talk(b.kip, `deep talk ${i}`);
    expect(b.core.memory.bond('hank', { kind: 'player', id: b.kip })).toBeLessThan(40); // deep talk raised it, not enough
    expect(b.journal()).toBeUndefined();
  });
});
