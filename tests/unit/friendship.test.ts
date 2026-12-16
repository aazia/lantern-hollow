// Friendship judge (npcs.md §5.3): the output schema, per-NPC value weights, and the delta code computes from it.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { DialogueTurn, Judgement, JUDGE_SCORES, VALUE_SCORES, type JudgeScores } from '../../shared/judge.ts';
import {
  FRIENDSHIP,
  NPC_VALUES,
  recognitionValues,
  DEFAULT_VALUES,
  checkValues,
  friendshipDelta,
  valueScore,
  valuesFor,
} from '../../src/sim/friendship.ts';
import { loadCases, corner } from '../judge/cases.ts';

const scores = (n: number, over: Partial<JudgeScores> = {}): JudgeScores => ({
  ...(Object.fromEntries(JUDGE_SCORES.map((k) => [k, n])) as JudgeScores),
  ...over,
});
const judgement = {
  scores: scores(2),
  flags: [],
  reason: 'You gave me a reason.',
  topics: ['home'],
  quote_used: null,
};

describe('judge output schema', () => {
  it('accepts a full judgement and a dialogue turn', () => {
    expect(Judgement.safeParse(judgement).success).toBe(true);
    expect(DialogueTurn.safeParse({ ...judgement, reply: 'Hm. Go on.' }).success).toBe(true);
  });

  it('needs all ten scores, each an integer 0–3', () => {
    const missing: Partial<JudgeScores> = scores(2);
    delete missing.vision;
    expect(Judgement.safeParse({ ...judgement, scores: missing }).success).toBe(false);
    expect(Judgement.safeParse({ ...judgement, scores: scores(2, { warmth: 4 }) }).success).toBe(false);
    expect(Judgement.safeParse({ ...judgement, scores: scores(2, { clarity: 1.5 }) }).success).toBe(false);
  });

  it('rejects unknown or repeated flags', () => {
    expect(Judgement.safeParse({ ...judgement, flags: ['boring'] }).success).toBe(false);
    expect(Judgement.safeParse({ ...judgement, flags: ['rude', 'rude'] }).success).toBe(false);
  });

  it('the AI cannot send a friendship change: unknown fields are rejected', () => {
    expect(Judgement.safeParse({ ...judgement, delta: 5 }).success).toBe(false);
    expect(Judgement.safeParse({ ...judgement, scores: { ...scores(2), friendship: 3 } }).success).toBe(
      false,
    );
  });
});

describe('per-NPC values', () => {
  it('every NPC’s weights are value scores that sum to 1', () => {
    for (const [npc, v] of Object.entries(NPC_VALUES)) expect(checkValues(v), npc).toEqual([]);
    expect(checkValues(DEFAULT_VALUES)).toEqual([]);
  });

  it('rejects bad weights', () => {
    expect(checkValues({ insight: 0.5 }).join()).toMatch(/sum to 0.5/);
    expect(checkValues({ insight: 1.2, warmth: -0.2 }).join()).toMatch(/≥ 0/);
    expect(checkValues({ relevance: 1 } as never).join()).toMatch(/not a value score/);
  });

  it('every NPC weighs recognition r against warmth 1 − r, from recognition.json (Azia 2026-12-15)', () => {
    expect(NPC_VALUES).toEqual({
      bagel: { recognition: 0.75, warmth: 0.25 },
      simone: { recognition: 0.6, warmth: 0.4 },
      hank: { recognition: 0.6, warmth: 0.4 },
      bernardo: { recognition: 0.6, warmth: 0.4 },
      augie: { recognition: 0.75, warmth: 0.25 },
      lune: { recognition: 0.6, warmth: 0.4 },
    });
    expect(() => recognitionValues({ npcs: { x: { r: 1.5 } } })).toThrow();
  });

  it('an NPC not in recognition.json weighs both equally; insight and the old character values count for nothing', () => {
    expect(valuesFor('stranger')).toBe(DEFAULT_VALUES);
    expect(valueScore(scores(0, { insight: 3, practice: 3, clarity: 3, vision: 3 }), valuesFor('hank'))).toBe(
      0,
    );
    expect(valueScore(scores(0, { recognition: 3, warmth: 1 }), DEFAULT_VALUES)).toBe(2);
  });

  it('recognition counts more with Bagel than with Simone, warmth the other way', () => {
    const seen = scores(1, { recognition: 3, warmth: 0 });
    const warm = scores(1, { recognition: 0, warmth: 3 });
    const d = (s: JudgeScores, npc: string) =>
      friendshipDelta({ scores: s, flags: [] }, valuesFor(npc)).delta;
    expect(d(seen, 'bagel')).toBeGreaterThan(d(seen, 'simone'));
    expect(d(warm, 'simone')).toBeGreaterThan(d(warm, 'bagel'));
  });
});

describe('friendship delta (computed in code)', () => {
  const v = DEFAULT_VALUES;
  it('matches the §5.3 formula', () => {
    // (3 + 2·3 + 3 + 3 + 2·3) / 4 − 1 = 4.25
    expect(friendshipDelta({ scores: scores(3), flags: [] }, v)).toEqual({
      delta: 4.25,
      value: 3,
      raw: 4.25,
    });
    expect(friendshipDelta({ scores: scores(0), flags: [] }, v).delta).toBe(-1);
    // relevance 2, value 1 (recognition 1, warmth 1), curiosity 0, specificity 1, continuity 3 → (2 + 2 + 0 + 1 + 6) / 4 − 1
    const s = scores(0, { relevance: 2, recognition: 1, warmth: 1, specificity: 1, continuity: 3 });
    expect(friendshipDelta({ scores: s, flags: [] }, v).delta).toBe(1.75);
  });

  it('each flag costs 2, counted once, and the result is clamped', () => {
    expect(friendshipDelta({ scores: scores(3), flags: ['flattery'] }, v).delta).toBe(
      4.25 - FRIENDSHIP.flagPenalty,
    );
    expect(friendshipDelta({ scores: scores(0), flags: ['rude', 'off_topic'] }, v).delta).toBe(
      FRIENDSHIP.min,
    );
    expect(friendshipDelta({ scores: scores(3), flags: ['rude', 'rude'] }, v).delta).toBe(2.25);
  });

  it('weights are only value scores', () => {
    expect([...VALUE_SCORES]).toEqual(['recognition', 'warmth', 'insight', 'practice', 'clarity', 'vision']);
  });
});

describe('calibration cases (tests/judge/calibration.jsonl)', () => {
  const cases = loadCases();

  it('parse, have unique ids, and cover every NPC and the key categories', () => {
    expect(new Set(cases.map((c) => c.id)).size).toBe(cases.length);
    for (const npc of Object.keys(NPC_VALUES))
      expect(
        cases.some((c) => c.npc === npc),
        npc,
      ).toBe(true);
    for (const cat of ['practice', 'clarity', 'vision', 'warmth', 'flattery', 'non-native English']) {
      expect(cases.filter((c) => c.category === cat).length, cat).toBeGreaterThanOrEqual(2);
    }
  });

  it.each(loadCases().map((c) => [c.id, c] as const))(
    '%s: the delta stays in the expected band across the expected scores',
    (_id, c) => {
      const flags = c.expect.flags ?? [];
      const [lo, hi] = c.expect.delta;
      for (const end of [0, 1] as const) {
        const { delta } = friendshipDelta({ scores: corner(c, end), flags }, valuesFor(c.npc));
        expect(delta, `${end ? 'highest' : 'lowest'} scores`).toBeGreaterThanOrEqual(lo);
        expect(delta, `${end ? 'highest' : 'lowest'} scores`).toBeLessThanOrEqual(hi);
      }
    },
  );
});

// The weights come from recognition.json; cast-profiles.md (characters' doc) states them too ("Recognised by …
// Recognition r / warmth w"). It isn't on every branch; when it is, they must match.
const PROFILES = 'docs/design/cast-profiles.md';
describe.skipIf(!fs.existsSync(PROFILES))('weights match cast-profiles.md', () => {
  it('each NPC’s "Recognised by … Recognition r / warmth w" equals NPC_VALUES', () => {
    const md = fs.readFileSync(PROFILES, 'utf8');
    const found: Record<string, Record<string, number>> = {};
    for (const section of md.split(/^## /m).slice(1)) {
      const id = /^[^\n]*\(`([a-z]+)`/.exec(section)?.[1];
      // The bullet and its indented continuation lines.
      const line = /^- Recognised by(.*(?:\n {2,}.*)*)/m.exec(section)?.[1];
      const m =
        line && /Recognition (0\.\d+|1(?:\.0)?) \/ warmth (0\.\d+|1(?:\.0)?)/.exec(line.replace(/\s+/g, ' '));
      if (!id || !m) continue;
      found[id] = { recognition: Number(m[1]), warmth: Number(m[2]) };
    }
    expect(found).toEqual(NPC_VALUES);
  });
});
