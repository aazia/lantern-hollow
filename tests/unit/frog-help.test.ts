import { describe, expect, it } from 'vitest';
import { ENTRIES, findAnswer, noMatch, topics } from '../../src/ui/frogHelp.ts';

describe('the tent frog finds its answers (no AI)', () => {
  it('every question it was written to hear finds an entry that lists that question', () => {
    for (const e of ENTRIES)
      for (const q of e.questions) {
        const got = findAnswer(q);
        expect(got, q).not.toBeNull();
        expect(
          got?.questions.map((x) => x.toLowerCase()),
          `${q} → ${got?.id}`,
        ).toContain(q.toLowerCase());
      }
  });
  it('a question in other words still finds the right topic', () => {
    expect(findAnswer('where do I put my tent?')?.menu).toBe('Your tent');
    expect(findAnswer('I am so hungry, what can I eat')?.menu).toBe('Survival and food');
    expect(findAnswer('how do i whisper to someone')?.id).toBe('whisper');
  });
  it("nonsense, or nothing, and it admits it doesn't know", () => {
    expect(findAnswer('zxqv wibble plonk')).toBeNull();
    expect(findAnswer('')).toBeNull();
    expect(findAnswer('???')).toBeNull();
    expect(noMatch('Hank')).toBe("Ribbit. Don't know that one. Ask Hank.");
  });
  it('topics come in the design order, every entry in exactly one', () => {
    const t = topics();
    expect(t[0]?.menu).toBe('The basics');
    expect(t[1]?.menu).toBe('Controls');
    expect(t.flatMap((x) => x.entries).length).toBe(ENTRIES.length);
  });
});
