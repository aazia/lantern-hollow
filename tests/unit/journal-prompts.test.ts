// The buddy's daily prompt (arcs.md §6.1, J3): one per New York day, from the buddy's bank, in the journal; yesterday's
// lapses; a bank of n never repeats within n - 1 days (60 days for a bank over 60).
import { describe, expect, it } from 'vitest';
import type { ServerMessage } from '../../shared/messages.ts';
import { JOURNAL, pickPrompt } from '../../src/sim/journal.ts';
import { JOURNAL_BANKS } from '../../src/sim/journal-banks.ts';
import { makeTown, reply } from './harness.ts';

type Of<T extends ServerMessage['type']> = Extract<ServerMessage, { type: T }>;
const DAY = 86_400_000;

describe('pickPrompt (pure)', () => {
  it('never one of the last size - 1 given: a shuffled cycle through a bank of 20', () => {
    const given: number[] = [];
    for (let d = 0; d < 200; d++)
      given.unshift(pickPrompt(20, given.slice(0, JOURNAL.noRepeatDays), (d * 0.618) % 1));
    for (let d = 0; d + 20 <= given.length; d++) expect(new Set(given.slice(d, d + 20)).size).toBe(20);
  });
  it('a bank over 60: no repeat within 60 days', () => {
    const given: number[] = [];
    for (let d = 0; d < 300; d++)
      given.unshift(pickPrompt(80, given.slice(0, JOURNAL.noRepeatDays), (d * 0.381) % 1));
    for (let d = 0; d + 61 <= given.length; d++) expect(new Set(given.slice(d, d + 61)).size).toBe(61);
  });
});

describe('the daily prompt (J3)', () => {
  it('one per New York day from the buddy’s bank; yesterday’s lapses; nothing without a journal', () => {
    const t = makeTown({ journal: true, busy: {}, script: async () => reply({ say: 'Mm.', intent: false }) });
    const kip = t.join('Kip');
    const journal = () =>
      (t.sent.filter((s) => s.m.type === 'journal' && s.to === kip).at(-1)?.m as Of<'journal'> | undefined)
        ?.journal;
    t.core.sendJournal(kip);
    expect(journal()).toBeUndefined();
    t.core.journal.give(kip, 'hank');
    t.core.sendJournal(kip);
    const first = journal()?.prompt;
    expect(JOURNAL_BANKS.get('hank')?.prompts.map((p) => p.text)).toContain(first?.text);
    t.core.sendJournal(kip); // same day: the same prompt
    expect(journal()?.prompt).toEqual(first);
    t.clock.advance(DAY);
    t.core.sendJournal(kip);
    const second = journal()?.prompt;
    expect(second?.dayKey).not.toBe(first?.dayKey);
    expect(second?.text).not.toBe(first?.text);
    expect(
      t.sql.one<{ status: string }>('SELECT status FROM journal_prompts WHERE id = ?', first?.id ?? '')
        ?.status,
    ).toBe('lapsed');
  });
});
