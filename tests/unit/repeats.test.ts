// Not repeating a bit, and not winding down while the player is still there (Azia's playtest, 2026-12-16).
import { describe, expect, it } from 'vitest';
import {
  dropFillerOpener,
  dropRepeats,
  dropWindDown,
  openingFiller,
  overlap,
  sentences,
} from '../../src/sim/repeats.ts';
import { makeTown, reply } from './harness.ts';
import { FIRST_NPC } from '../../src/sim/cast.ts';
import type { TransportRequest } from '../../server/llm/types.ts';

const rabbit = "Keep your voice down, the rabbit's asleep by the fire.";

describe('repeats', () => {
  it('splits sentences and measures how much of one is in another', () => {
    expect(sentences('Hm. Look at that! Is it raining?')).toEqual(['Hm.', 'Look at that!', 'Is it raining?']);
    expect(overlap("Quiet now, the rabbit's asleep by the fire.", rabbit)).toBeGreaterThanOrEqual(0.6);
    expect(overlap('Where did you sleep last night?', rabbit)).toBeLessThan(0.3);
    expect(overlap('Hm-hm.', 'Hm-hm.')).toBe(0); // tics aren't "repeats"
  });

  it('drops a remark already made this conversation, keeps the new part', () => {
    const r = dropRepeats(
      "Keep your voice down, rabbit's asleep by the fire. So where did you walk from today?",
      [rabbit],
    );
    expect(r).toEqual({ text: 'So where did you walk from today?', dropped: 1 });
    expect(dropRepeats('The willow cord holds better than grass. Want to try?', [rabbit]).dropped).toBe(0);
  });

  it('strips winding-down lines unless the player is leaving', () => {
    expect(dropWindDown('Good knot. That’ll do for tonight. Go easy.', 'look at my knot').text).toBe(
      'Good knot.',
    );
    expect(dropWindDown("That'll do for tonight. Go easy.", 'ok I have to go, goodnight').dropped).toBe(0);
  });
});

describe('the NPC turn never repeats itself', () => {
  it('earlier lines are in the prompt as "already said"; a pure repeat is retried once; the new reply is used', async () => {
    const calls: TransportRequest[] = [];
    let n = 0;
    const t = makeTown({
      busy: {},
      script: async (req) => {
        calls.push(req);
        n++;
        if (n === 1) return reply({ say: `${rabbit} What brings you by?`, intent: false });
        if (n === 2) return reply({ say: `Hm. ${rabbit}`, intent: false }); // only the old bit again
        return reply({ say: 'You set that snare yourself? Show me the knot.', intent: false });
      },
    });
    const kip = t.join('Kip');
    await t.talk(kip, 'Hello Hank');
    const id = await t.talk(kip, 'I made a snare today');
    expect(t.said(id)[0]?.text).toBe('You set that snare yourself? Show me the knot.');
    expect(calls).toHaveLength(3);
    expect(calls[1]?.user).toContain("rabbit's asleep"); // the earlier line is in context
    expect(calls[2]?.user).toContain('only repeated things');
  });

  it('a reply with one repeated sentence just loses that sentence (no extra call)', async () => {
    let n = 0;
    const t = makeTown({
      busy: {},
      script: async () =>
        reply({
          say: n++ === 0 ? rabbit : `${rabbit} Did the rain find your tent last night?`,
          intent: false,
        }),
    });
    const kip = t.join('Kip');
    await t.talk(kip, 'Hi');
    const id = await t.talk(kip, 'Rough night');
    expect(t.said(id)[0]?.text).toBe('Did the rain find your tent last night?');
    expect(n).toBe(2);
  });
});

describe('filler openers (Conversation manners; Azia: "annoying")', () => {
  it('a filler may open one reply a conversation; after that it is stripped', () => {
    expect(dropFillerOpener('Hm. The river is high.', []).text).toBe('Hm. The river is high.');
    expect(dropFillerOpener('Hm. The river is high.', ['Mm, good question. Where from?'])).toEqual({
      text: 'The river is high.',
      dropped: true,
    });
    expect(dropFillerOpener('Hmm... well, that snare, then?', ['Hm. Hello.']).text).toBe(
      'Well, that snare, then?',
    );
  });

  it("one the NPC never opens with (Hank's Hm-hm) is always stripped", () => {
    expect(dropFillerOpener('Hm-hm. Not bad for a first knot.', [], ['Hm-hm']).text).toBe(
      'Not bad for a first knot.',
    );
    expect(dropFillerOpener('Hm. Not bad.', [], ['Hm-hm']).dropped).toBe(false);
    for (const r of ['Hm. Not bad.', 'hm, not bad.', 'Hmm… not bad.', 'HMMM. Not bad.'])
      expect(dropFillerOpener(r, [], ['Hm']).text).toBe('Not bad.');
  });

  it('never strips words that only start like a filler, or a reply that is only the filler', () => {
    expect(openingFiller('Ahead of the rain, then.')).toBeNull();
    expect(openingFiller('Okra grows by the river.')).toBeNull();
    expect(dropFillerOpener('Hm.', ['Mm. Hi.']).text).toBe('Hm.');
  });

  it('in the turn: the second "Mm." opener in a conversation is gone (a filler no voice rules out)', async () => {
    const t = makeTown({
      busy: {},
      script: async (req) =>
        reply({
          say: req.user.includes('east bank')
            ? 'Mm. The east bank floods. Did your tent stay dry?'
            : 'Mm. Where did you walk in from?',
          intent: false,
        }),
    });
    const kip = t.join('Kip');
    const a = await t.talk(kip, 'Hello');
    const b = await t.talk(kip, 'From the east bank');
    expect(t.said(a)[0]?.text).toBe('Mm. Where did you walk in from?');
    expect(t.said(b)[0]?.text).toBe('The east bank floods. Did your tent stay dry?');
  });

  // Data-driven: runs once the NPC's voice file lists a filler it never opens with (Hank: "Hm-hm", "Hm"; #148).
  const never = FIRST_NPC.voice.neverOpensWith[0];
  it.skipIf(!never)(
    `in the turn: ${FIRST_NPC.id}'s "${never}" is stripped even from the first reply`,
    async () => {
      const t = makeTown({
        busy: {},
        script: async () => reply({ say: `${never}. Where did you walk in from?`, intent: false }),
      });
      const id = await t.talk(t.join('Kip'), 'Hello');
      expect(t.said(id)[0]?.text).toBe('Where did you walk in from?');
    },
  );
});
