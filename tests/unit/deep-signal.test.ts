// npcSay `deep` (test builds only): the reply where a conversation first runs deep (guidance off, npcs.md §5.3a), so
// e2e (the Hank slice) can see it. The live town never sends it: depth is a relationship value (#161).
import { describe, expect, it } from 'vitest';
import { MOCK_DEEP_CHARS } from '../../server/core/dialogue.ts';
import { makeTown, reply } from './harness.ts';

const judged = (recognition: number, continuity: number) =>
  reply({
    say: 'Go on. I am listening.',
    intent: false,
    importance: 3,
    scores: { relevance: 2, recognition, continuity, warmth: 2 },
    flags: [],
    reason: 'test',
    topics: [],
    quote_used: null,
  });

async function fiveTurns(testSignals: boolean) {
  const t = makeTown({ busy: {}, testSignals, script: async () => judged(3, 2) });
  const kip = t.join('Kip');
  const deep: boolean[] = [];
  for (const line of ['One', 'Two', 'Three', 'Four', 'Five']) {
    const id = await t.talk(kip, line);
    deep.push(t.said(id).some((m) => m.deep === true));
  }
  return deep;
}

describe('npcSay deep', { timeout: 30_000 }, () => {
  it('a test build marks only the reply where the talk first runs deep (the third judged turn here)', async () => {
    expect(await fiveTurns(true)).toEqual([false, false, true, false, false]);
  });

  it('the live town never sends it', async () => {
    expect(await fiveTurns(false)).toEqual([false, false, false, false, false]);
  });

  it('shallow turns never get there', async () => {
    const t = makeTown({ busy: {}, testSignals: true, script: async () => judged(1, 1) });
    const kip = t.join('Kip');
    for (const line of ['One', 'Two', 'Three', 'Four', 'Five']) {
      const id = await t.talk(kip, line);
      expect(t.said(id).some((m) => m.deep === true)).toBe(false);
    }
  });

  it(`in mock mode (no AI), turns of ${MOCK_DEEP_CHARS}+ characters reach it on the third; short ones never`, async () => {
    const long = 'I keep thinking about the river at night, and how it sounds like someone breathing.';
    expect(long.length).toBeGreaterThanOrEqual(MOCK_DEEP_CHARS);
    const t = makeTown({ busy: {}, testSignals: true, mode: 'mock' });
    const kip = t.join('Kip');
    const got: boolean[] = [];
    for (let i = 0; i < 4; i++)
      got.push(t.said(await t.talk(kip, `${long} (${i})`)).some((m) => m.deep === true));
    expect(got).toEqual([false, false, true, false]);
    const short = makeTown({ busy: {}, testSignals: true, mode: 'mock' });
    const mo = short.join('Mo');
    for (let i = 0; i < 5; i++)
      expect(short.said(await short.talk(mo, `hello ${i}`)).some((m) => m.deep === true)).toBe(false);
  });
});
