// The judge section of an NPC's dialogue prompt (src/sim/prompts/judge.v3.ts, npcs.md §5.3).
import { describe, it, expect } from 'vitest';
import { judgeSection, RecognitionCriteria } from '../../src/sim/prompts/judge.v3.ts';
import { JUDGE_SCORES, JudgeFlag } from '../../shared/judge.ts';
import recognition from '../../content/cast/friendship/recognition.json' with { type: 'json' };

const npcs = RecognitionCriteria.parse(recognition).npcs;

describe('judgeSection', () => {
  it.each(Object.keys(npcs))('%s: carries its own lines and no other NPC’s', (id) => {
    const text = judgeSection(id, recognition);
    const me = npcs[id];
    expect(me).toBeDefined();
    for (const l of [...(me?.recognised_when ?? []), ...(me?.falls_flat_when ?? [])])
      expect(text).toContain(l);
    for (const [other, e] of Object.entries(npcs))
      if (other !== id)
        for (const l of e.recognised_when.filter((x) => !me?.recognised_when.includes(x)))
          expect(text).not.toContain(l);
  });

  it('names every score and flag, and asks for no friendship number', () => {
    const text = judgeSection('hank', recognition);
    for (const k of JUDGE_SCORES) expect(text).toContain(`"${k}"`);
    for (const f of JudgeFlag.options) expect(text).toContain(`"${f}"`);
    expect(text).toMatch(/Never give a friendship number/);
  });

  it('states the §5.3 fairness rules', () => {
    const text = judgeSection('bagel', recognition);
    expect(text).toMatch(/never polish/i);
    expect(text).toMatch(/second language/);
    expect(text).toMatch(/single beautiful sentence/);
    expect(text).toMatch(/Silence/);
    expect(text).toMatch(/never "low_effort"/);
    expect(text).toMatch(/disagreement scores at least as well/i);
  });

  it('refuses an NPC with no entry, and is pure (no placeholders for player text)', () => {
    expect(() => judgeSection('nobody', recognition)).toThrow(/no recognition entry/);
    expect(judgeSection('lune', recognition)).not.toMatch(/\$\{|<player|nonce/i);
  });
});
