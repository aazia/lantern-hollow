// Embodiment (survival.md §16.6) and the skill loss on coming back.
import { describe, expect, it } from 'vitest';
import { SURVIVAL } from '../../src/sim/config.ts';
import { embodimentStep, practiseEmbodiment } from '../../src/sim/skills/embodiment.ts';
import { level, loseSkills, practise, xpFor } from '../../src/sim/skills/skills.ts';

const E = SURVIVAL.embodiment;

describe('embodiment', () => {
  it('walks touch → nudge → hold → use → embodied over about 2 hours of attempts', () => {
    expect(embodimentStep(0)).toBe('touch');
    expect(embodimentStep(E.attempts * 0.2)).toBe('nudge');
    expect(embodimentStep(E.attempts * 0.5)).toBe('hold');
    expect(embodimentStep(E.attempts * 0.8)).toBe('use');
    expect(embodimentStep(E.attempts)).toBe('embodied');
    expect((E.attempts * E.attemptEveryS) / 3600).toBeCloseTo(2, 1);
  });

  it('one attempt per attemptEveryS counts; spamming does not', () => {
    let e = { attempts: 0, last: 0 };
    const seen: string[] = [];
    for (let t = 1000; t < 3 * 3600_000; t += 1000) {
      const r = practiseEmbodiment(e, t);
      e = { attempts: r.attempts, last: r.last };
      if (r.stepUp) seen.push(r.step);
    }
    expect(seen).toEqual(['nudge', 'hold', 'use', 'embodied']);
    const fast = practiseEmbodiment({ attempts: 5, last: 10_000 }, 10_500);
    expect(fast).toMatchObject({ counted: false, attempts: 5 });
  });
});

describe('coming back loses 20% of each skill', () => {
  it('level drops by a fifth, the peak is kept', () => {
    const now = 1_800_000_000_000;
    const { skill } = practise(undefined, xpFor(50), now);
    const out = loseSkills({ hunting: skill }, now);
    expect(level(out.hunting, now)).toBe(40);
    expect(out.hunting?.peak).toBe(50);
    expect(loseSkills({}, now)).toEqual({});
  });
});
