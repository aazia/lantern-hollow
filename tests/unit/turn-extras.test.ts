// 3b C: quotes (npcs.md §5.2), guidance (§5.3a) and banned phrases (§14.8a) in Hank's turn.
import { describe, expect, it } from 'vitest';
import type { TransportRequest } from '../../server/llm/types.ts';
import { makeTown, reply } from './harness.ts';
import { BANK_ERRORS, BANK_LINES } from '../../server/core/quote-bank.ts';
import { pickQuotes, quotesSection } from '../../src/sim/quotes.ts';
import { coin, GUIDANCE, guidanceOn, pickNudges } from '../../src/sim/guidance.ts';
import { dropBanned } from '../../src/sim/repeats.ts';
import { FIRST_NPC } from '../../src/sim/cast.ts';
import { TOWN_BANNED } from '../../shared/cast.ts';

const turnOf = (calls: TransportRequest[]) =>
  calls.filter((c) => c.user.includes('just said to you')).at(-1)?.user ?? '';

describe('quotes', () => {
  it('the banks load cleanly in the server, and only matching lines of this NPC are offered', () => {
    expect(BANK_ERRORS).toEqual([]);
    const picked = pickQuotes(
      BANK_LINES,
      'hank',
      'Do you think most people live lives of quiet desperation?',
    );
    expect(picked[0]?.id).toBe('hank.walden-desperation');
    expect(picked.every((l) => l.npc === 'hank')).toBe(true);
    expect(pickQuotes(BANK_LINES, 'hank', 'zzz qqq')).toEqual([]);
    expect(quotesSection([])).toBe('');
  });

  it('paraphrase lines are marked paraphrase-only, never as quotations', () => {
    const para = BANK_LINES.find((l) => l.npc === 'hank' && l.kind === 'paraphrase');
    if (para) expect(quotesSection([para])).toContain('PARAPHRASE ONLY');
  });

  it('in the turn: matching lines are offered with their ids; a quote_used that was not offered is never trusted', async () => {
    const calls: TransportRequest[] = [];
    const logs: Record<string, unknown>[] = [];
    const t = makeTown({
      busy: {},
      log: (e) => logs.push(e),
      script: async (req) => {
        calls.push(req);
        return reply({
          say: 'Thoreau had a word for that. What made you think of it?',
          intent: false,
          quote_used: 'hank.invented',
        });
      },
    });
    await t.talk(t.join('Kip'), 'Most people live lives of quiet desperation, right?');
    expect(turnOf(calls)).toContain('[hank.walden-desperation]');
    expect(logs.some((e) => e['ev'] === 'quote_unoffered')).toBe(true);
  });
});

describe('guidance', () => {
  it('always in the first five conversations; then about half; never once the talk runs deep', () => {
    for (let n = 0; n < GUIDANCE.alwaysFirst; n++)
      expect(guidanceOn({ conversationsBefore: n, conversationKey: `k${n}`, depth: [] })).toBe(true);
    const later = Array.from({ length: 400 }, (_, i) =>
      guidanceOn({ conversationsBefore: 9, conversationKey: `hank:p:${i}`, depth: [] }),
    );
    const share = later.filter(Boolean).length / later.length;
    expect(share).toBeGreaterThan(0.4);
    expect(share).toBeLessThan(0.6);
    expect(guidanceOn({ conversationsBefore: 0, conversationKey: 'k', depth: [5, 4, 6] })).toBe(false);
    expect(guidanceOn({ conversationsBefore: 0, conversationKey: 'k', depth: [5, 4] })).toBe(true); // too soon to tell
    expect(coin('same')).toBe(coin('same'));
  });

  it('nudges are the ones that fit what is being said', () => {
    expect(pickNudges(FIRST_NPC, 'I have no knife, how do I get one?')[0]).toMatch(/knife/);
  });

  it('in the turn: a new player gets the guidance line; deep talk switches it off for the rest of the conversation', async () => {
    const calls: TransportRequest[] = [];
    const deep = { relevance: 3, recognition: 3, continuity: 3, warmth: 3 };
    const t = makeTown({
      busy: {},
      script: async (req) => {
        calls.push(req);
        return reply({
          say: 'Go on. What else?',
          intent: false,
          scores: deep,
          flags: [],
          reason: 'They see me.',
          topics: [],
          quote_used: null,
        });
      },
    });
    const kip = t.join('Kip');
    await t.talk(kip, 'Hello');
    expect(turnOf(calls)).toContain('you may give them one practical pointer');
    for (const line of [
      'The trap line made me think',
      'about what we owe the animals',
      'and what Thoreau meant',
    ])
      await t.talk(kip, line);
    expect(turnOf(calls)).toContain('No gameplay tips in this conversation');
  });
});

describe('banned phrases', () => {
  it('a sentence with a banned word is dropped; the rest stays; words that only contain it are fine', () => {
    const r = dropBanned('What a tapestry of stars. Did you sleep?', TOWN_BANNED);
    expect(r).toEqual({ text: 'Did you sleep?', dropped: 1 });
    expect(dropBanned('Liminal spaces, eh? Odd word.', ['liminal']).text).toBe('Odd word.');
    expect(dropBanned('The tapestrymaker came by.', ['tapestry']).dropped).toBe(0);
  });

  it('in the turn: a banned phrase never reaches the player', async () => {
    const t = makeTown({
      busy: {},
      script: async () =>
        reply({ say: 'What a profound question. Where did you camp last night?', intent: false }),
    });
    const id = await t.talk(t.join('Kip'), 'Why is the river loud?');
    expect(t.said(id)[0]?.text).toBe('Where did you camp last night?');
  });
});
