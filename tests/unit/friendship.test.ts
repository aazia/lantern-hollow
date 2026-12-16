// Friendship by recognition (npcs.md §5.3, Azia 2026-12-15): the judge's output schema, each NPC's r, the delta code
// computes, and the calibration cases' maths.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { DialogueTurn, Judgement, JUDGE_SCORES, type JudgeScores } from '../../shared/judge.ts';
import {
  FRIENDSHIP,
  NPC_R,
  checkValues,
  friendshipDelta,
  recognitionR,
  rFor,
  valueScore,
} from '../../src/sim/friendship.ts';
import { loadCases, corner, REQUIRED_KINDS, EXTRA_KINDS, type CalibrationCase } from '../judge/cases.ts';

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

  it('has exactly the four §5.3 scores, each an integer 0–3', () => {
    expect([...JUDGE_SCORES]).toEqual(['relevance', 'recognition', 'continuity', 'warmth']);
    const missing: Partial<JudgeScores> = scores(2);
    delete missing.warmth;
    expect(Judgement.safeParse({ ...judgement, scores: missing }).success).toBe(false);
    expect(Judgement.safeParse({ ...judgement, scores: scores(2, { warmth: 4 as never }) }).success).toBe(
      false,
    );
    expect(
      Judgement.safeParse({ ...judgement, scores: scores(2, { recognition: 1.5 as never }) }).success,
    ).toBe(false);
    // The old scores are gone: a judge that still sends them is rejected.
    expect(Judgement.safeParse({ ...judgement, scores: { ...scores(2), insight: 3 } }).success).toBe(false);
  });

  it('knows show_off; rejects unknown or repeated flags', () => {
    expect(Judgement.safeParse({ ...judgement, flags: ['show_off'] }).success).toBe(true);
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

describe('each NPC’s r', () => {
  it('comes from recognition.json (Azia 2026-12-15)', () => {
    expect(NPC_R).toEqual({ bagel: 0.75, simone: 0.6, hank: 0.6, bernardo: 0.6, augie: 0.75, lune: 0.6 });
    expect(() => recognitionR({ npcs: { x: { r: 1.5 } } })).toThrow();
    expect(rFor('stranger')).toBe(FRIENDSHIP.defaultR);
  });

  it('value = r·recognition + (1 − r)·warmth', () => {
    expect(valueScore(scores(0, { recognition: 3, warmth: 1 }), 0.75)).toBe(2.5);
    expect(valueScore(scores(0, { recognition: 0, warmth: 3 }), 0.6)).toBeCloseTo(1.2);
  });

  it('recognition counts more with Bagel than with Simone, warmth the other way', () => {
    const d = (s: JudgeScores, npc: string) => friendshipDelta({ scores: s, flags: [] }, rFor(npc)).delta;
    const seen = scores(1, { recognition: 3, warmth: 0 });
    const warm = scores(1, { recognition: 0, warmth: 3 });
    expect(d(seen, 'bagel')).toBeGreaterThan(d(seen, 'simone'));
    expect(d(warm, 'simone')).toBeGreaterThan(d(warm, 'bagel'));
  });

  it('cast files state weights as { recognition: r, warmth: 1 − r } (shared/cast.ts values)', () => {
    expect(checkValues({ recognition: 0.75, warmth: 0.25 })).toEqual([]);
    expect(checkValues({ recognition: 0.5 }).join()).toMatch(/sum to 0.5/);
    expect(checkValues({ insight: 1 } as never).join()).toMatch(/not a value score/);
  });
});

describe('friendship delta (computed in code)', () => {
  it('matches the §5.3 formula: (relevance + 3·value + 2·continuity) / 4 − 1', () => {
    // all 3 → (3 + 9 + 6) / 4 − 1 = 3.5; all 0 → −1
    expect(friendshipDelta({ scores: scores(3), flags: [] }, 0.6)).toEqual({
      delta: 3.5,
      value: 3,
      raw: 3.5,
    });
    expect(friendshipDelta({ scores: scores(0), flags: [] }, 0.6).delta).toBe(-1);
    // relevance 2, recognition 2, warmth 2 (value 2), continuity 0 → (2 + 6 + 0) / 4 − 1 = 1
    expect(friendshipDelta({ scores: scores(2, { continuity: 0 }), flags: [] }, 0.75).delta).toBe(1);
  });

  it('each flag costs 2, counted once, and the result is clamped −3…+5', () => {
    expect(friendshipDelta({ scores: scores(3), flags: ['flattery'] }, 0.6).delta).toBe(1.5);
    expect(friendshipDelta({ scores: scores(3), flags: ['show_off', 'show_off'] }, 0.6).delta).toBe(1.5);
    expect(friendshipDelta({ scores: scores(0), flags: ['rude', 'off_topic'] }, 0.6).delta).toBe(
      FRIENDSHIP.min,
    );
  });
});

describe('calibration cases (tests/judge/calibration.jsonl)', () => {
  const cases = loadCases();
  const byId = new Map(cases.map((c) => [c.id, c]));
  const delta = (c: CalibrationCase, end: 0 | 1) =>
    friendshipDelta({ scores: corner(c, end), flags: c.expect.flags ?? [] }, rFor(c.npc)).delta;

  it('have unique ids', () => {
    expect(byId.size).toBe(cases.length);
  });

  it.each(Object.keys(NPC_R))('%s has every required kind', (npc) => {
    const kinds = new Set(cases.filter((c) => c.npc === npc).map((c) => c.category));
    for (const k of REQUIRED_KINDS) expect(kinds.has(k), k).toBe(true);
  });

  it('every extra kind appears at least twice across the cast', () => {
    for (const k of EXTRA_KINDS)
      expect(cases.filter((c) => c.category === k).length, k).toBeGreaterThanOrEqual(2);
  });

  it.each(cases.map((c) => [c.id, c] as const))(
    '%s: the delta stays in its band across the expected scores',
    (_id, c) => {
      const [lo, hi] = c.expect.delta;
      for (const end of [0, 1] as const) {
        expect(delta(c, end), `${end ? 'highest' : 'lowest'} scores`).toBeGreaterThanOrEqual(lo);
        expect(delta(c, end), `${end ? 'highest' : 'lowest'} scores`).toBeLessThanOrEqual(hi);
      }
    },
  );

  it.each(Object.keys(NPC_R))('%s: one beautiful sentence beats a lecture, always', (npc) => {
    const of = (k: string) => cases.filter((c) => c.npc === npc && c.category === k);
    for (const s of of('beautiful sentence'))
      for (const l of of('lecture')) expect(delta(s, 0)).toBeGreaterThan(delta(l, 1));
  });

  it('quiet company and first conversations always deepen friendship', () => {
    for (const c of cases.filter((x) => x.category === 'silence' || x.category === 'first conversation'))
      expect(delta(c, 0), c.id).toBeGreaterThan(0);
  });

  it('non-native English expects exactly what its fluent twin expects', () => {
    const nn = cases.filter((c) => c.category === 'non-native English');
    for (const npc of Object.keys(NPC_R))
      expect(
        nn.some((c) => c.npc === npc),
        npc,
      ).toBe(true);
    for (const c of nn) {
      const twin = byId.get(c.twin ?? '');
      expect(twin?.category, c.id).toBe('recognised');
      expect(c.expect, c.id).toEqual(twin?.expect);
    }
  });
});

// cast-profiles.md (characters' doc) states each r too ("Recognised by … Recognition r / warmth w"). It isn't on every
// branch; when it is, they must match recognition.json.
const PROFILES = 'docs/design/cast-profiles.md';
describe.skipIf(!fs.existsSync(PROFILES))('r matches cast-profiles.md', () => {
  it('each NPC’s "Recognised by … Recognition r / warmth 1 − r" equals NPC_R', () => {
    const md = fs.readFileSync(PROFILES, 'utf8');
    const found: Record<string, number> = {};
    for (const section of md.split(/^## /m).slice(1)) {
      const id = /^[^\n]*\(`([a-z]+)`/.exec(section)?.[1];
      // The bullet and its indented continuation lines.
      const line = /^- Recognised by(.*(?:\n {2,}.*)*)/m.exec(section)?.[1];
      const m =
        line && /Recognition (0\.\d+|1(?:\.0)?) \/ warmth (0\.\d+|1(?:\.0)?)/.exec(line.replace(/\s+/g, ' '));
      if (!id || !m) continue;
      expect(Number(m[1]) + Number(m[2]), id).toBeCloseTo(1);
      found[id] = Number(m[1]);
    }
    expect(found).toEqual(NPC_R);
  });
});
