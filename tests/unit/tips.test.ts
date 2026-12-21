// Simone's tip (plan B6): the words, and on the server: only after you have found a mushroom, a real spot that is
// showing now for something you haven't found, never its name, once a day, never the same species twice, and the place
// goes into your guide as told by her.
import { describe, expect, it } from 'vitest';
import tipsJson from '../../content/cast/tips/v1.json' with { type: 'json' };
import { survivalContent } from '../../server/core/survival-content.ts';
import { tipLine, TipsFile } from '../../src/sim/tips.ts';
import { makeTown, reply } from './harness.ts';

const RULES = TipsFile.parse(tipsJson);

describe('the words', () => {
  it('timed and untimed; every slot filled in one pass', () => {
    const v = { name: '$&', where: 'on the riverbank', look: 'a violet cap' };
    expect(tipLine(RULES, v)).toContain('$&,');
    expect(tipLine(RULES, v)).not.toContain('{');
    const timed = tipLine(RULES, { ...v, when: 'at dusk' });
    expect(timed).toContain('at dusk');
    expect(timed).not.toContain('{');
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
  type Core = { tipFor(p: string, name: string, now: number): string | undefined };
  const FG = survivalContent().fungi!;
  const put = (species: string) => {
    const s = FG.spots.find((q) => q.species === species)!;
    const had = s.at;
    (s as { at?: unknown }).at = { world: 'land', x: 3, z: 3 };
    return () => ((s as { at?: unknown }).at = had);
  };

  it('nothing until you have found one; then a real tip, once a day, never twice for one species', () => {
    const t = town();
    const kip = t.join('Kip');
    const core = t.core as unknown as Core;
    // spots all unplaced except pockmark (in season in December, any time)
    const saved = FG.spots.map((s) => [s, s.at] as const);
    for (const s of FG.spots) delete (s as { at?: unknown }).at;
    const undo = put('pockmark');
    try {
      expect(core.tipFor(kip, 'Kip', t.clock.now())).toBeUndefined(); // found nothing yet
      t.sql.run('INSERT INTO field_guide (player_id, species, found_at) VALUES (?, ?, ?)', kip, 'glowcap', 1);
      const line = core.tipFor(kip, 'Kip', t.clock.now())!;
      expect(line).toContain('Kip');
      expect(line).toContain(FG.species.get('pockmark')!.unknown);
      expect(line.toLowerCase()).not.toContain('pockmark');
      // it's in the guide, as told by Simone, unconfirmed
      const row = t.sql.one<{ told_by: string; confirmed: number }>(
        "SELECT told_by, confirmed FROM field_guide_facts WHERE player_id = ? AND species = 'pockmark' AND fact LIKE 'place:%'",
        kip,
      );
      expect(row).toEqual({ told_by: 'simone', confirmed: 0 });
      // not again today
      expect(core.tipFor(kip, 'Kip', t.clock.now() + 3_600_000)).toBeUndefined();
      // tomorrow: that species is done, and nothing else is placed
      expect(core.tipFor(kip, 'Kip', t.clock.now() + 25 * 3_600_000)).toBeUndefined();
    } finally {
      undo();
      for (const [s, at] of saved) (s as { at?: unknown }).at = at;
    }
  });
});
