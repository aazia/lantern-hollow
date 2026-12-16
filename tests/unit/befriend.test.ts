// Friendship by recognition, end to end (npcs.md §5.3, P8 step 3b): Hank judges each turn in the same call as his
// reply; code turns the scores into friendship, caps daily gains, and lets closeness show in the next turns.
import { describe, expect, it } from 'vitest';
import type { TransportRequest } from '../../server/llm/types.ts';
import { makeTown, reply } from './harness.ts';
import type { JudgeScores } from '../../shared/judge.ts';
import { TELLS } from '../../src/sim/tells.ts';
import { relationshipsView } from '../../server/core/relationships.ts';
import { FRIENDSHIP, friendshipDelta, rFor } from '../../src/sim/friendship.ts';
import { FIRST_NPC } from '../../src/sim/cast.ts';
import { STANDING } from '../../src/sim/standing.ts';

const HANK = FIRST_NPC.id;
const great: JudgeScores = { relevance: 3, recognition: 3, continuity: 2, warmth: 3 };
const judged = (scores = great, flags: string[] = []) =>
  reply({
    say: 'You read that track right. Where did you learn it?',
    intent: false,
    scores,
    flags,
    reason: 'They noticed the ground the way I do.',
    topics: ['tracks'],
    quote_used: null,
  });

const bondOf = (t: ReturnType<typeof makeTown>, playerId: string) =>
  t.core.memory.bond(HANK, { kind: 'player', id: playerId });

describe('friendship from the judged turn', () => {
  it('the judge is in the dialogue system prompt; a judged turn moves the bond by the formula, with a reason', async () => {
    const calls: TransportRequest[] = [];
    const t = makeTown({ busy: {}, script: async (req) => (calls.push(req), judged()) });
    const kip = t.join('Kip');
    await t.talk(kip, 'The prints by the reeds are deeper on the left. Something limping?');
    expect(calls[0]?.system).toContain("Judging the player's turn");
    const want = friendshipDelta({ scores: great, flags: [] }, rFor(HANK)).delta;
    expect(bondOf(t, kip)).toBeCloseTo(want);
    const ev = t.core.memory.bondEvents(HANK, { kind: 'player', id: kip })[0];
    expect(ev?.reason).toContain('noticed the ground');
    expect(ev?.reason).toContain('rec 3');
  });

  it('flags cost; gains stop at the daily cap; the next New York day they count again', async () => {
    const t = makeTown({ busy: {}, script: async () => judged() });
    const kip = t.join('Kip');
    for (let i = 0; i < 12; i++) await t.talk(kip, `Thought number ${i} about the river`);
    expect(bondOf(t, kip)).toBeCloseTo(FRIENDSHIP.dailyGainCap);
    t.clock.advance(86_400_000);
    await t.walkUp(kip);
    await t.talk(kip, 'Back again, with the moth count');
    expect(bondOf(t, kip)).toBeGreaterThan(FRIENDSHIP.dailyGainCap);

    const t2 = makeTown({
      busy: {},
      script: async () => judged({ ...great, recognition: 0, warmth: 0 }, ['flattery']),
    });
    const mo = t2.join('Mo');
    await t2.talk(mo, 'You are the wisest goblin ever');
    expect(t2.core.memory.bond(HANK, { kind: 'player', id: mo })).toBe(0); // clamped at 0 from 0
    expect(t2.core.memory.bondEvents(HANK, { kind: 'player', id: mo })[0]?.reason).toContain('flattery');
  });

  it('a missing or malformed judgement never costs the reply; friendship just stays put', async () => {
    const t = makeTown({
      busy: {},
      script: async () => reply({ say: 'Look at that.', intent: false, scores: { relevance: 9 } }),
    });
    const kip = t.join('Kip');
    const id = await t.talk(kip, 'Hello');
    expect(t.said(id)[0]).toMatchObject({ text: 'Look at that.', fallback: false });
    expect(t.core.memory.bondEvents(HANK, { kind: 'player', id: kip })).toHaveLength(0);
  });

  it('a care turn is never judged', async () => {
    const t = makeTown({
      busy: {},
      script: async () =>
        reply({
          say: "I'm right here. Is there someone you trust?",
          intent: true,
          scores: great,
          flags: [],
          reason: 'x',
          topics: [],
          quote_used: null,
        }),
    });
    const kip = t.join('Kip');
    await t.talk(kip, 'I am going to kill myself tonight');
    expect(t.core.memory.bondEvents(HANK, { kind: 'player', id: kip })).toHaveLength(0);
  });

  it('closeness shows in the turn: no stories with a stranger; stories at 40; a secret only past its own threshold; per player', async () => {
    const calls: TransportRequest[] = [];
    const t = makeTown({
      busy: {},
      script: async (req) => (
        calls.push(req),
        judged({ relevance: 1, recognition: 1, continuity: 0, warmth: 1 }) /* moves friendship by 0 */
      ),
    });
    const kip = t.join('Kip');
    const mo = t.join('Mo');
    const last = () => calls.filter((c) => c.user.includes('just said to you')).at(-1)?.user ?? '';
    await t.talk(kip, 'Hi');
    expect(last()).toContain('How you are with Kip right now');
    expect(TELLS.get(HANK)?.bands.stranger.some((x) => last().includes(x.text))).toBe(true);
    expect(last()).not.toContain('Stories of yours');

    const firstStory = FIRST_NPC.cast.stories[0] ?? '';
    const secret = [...FIRST_NPC.cast.secrets].sort((a, b) => a.at - b.at)[0];
    t.core.memory.nudgeBond(HANK, { kind: 'player', id: kip }, STANDING.stories, 'test', null);
    await t.talk(kip, 'Tell me something');
    expect(last()).toContain(firstStory.slice(0, 40));
    if (secret) expect(last()).not.toContain(secret.text.slice(0, 30));

    if (secret) {
      t.core.memory.nudgeBond(HANK, { kind: 'player', id: kip }, secret.at - STANDING.stories, 'test', null);
      await t.talk(kip, 'And something more');
      expect(last()).toContain(secret.text.slice(0, 30));
    }
    t.online.delete(kip);
    t.core.leave(kip);
    await t.talk(mo, 'Hello there');
    expect(last()).toContain('How you are with Mo right now');
    expect(last()).not.toContain(firstStory.slice(0, 40));
  });
});

describe('the relationship panel (admin only)', () => {
  it('shows each pair’s real value, band, and recent changes with the turn, scores, flags and cap', async () => {
    const t = makeTown({ busy: {}, script: async () => judged() });
    const kip = t.join('Kip');
    await t.talk(kip, 'Hello Hank');
    const view = relationshipsView(t.sql, [FIRST_NPC], t.clock.now());
    const pair = view.npcs[0]?.players[0];
    expect(pair).toMatchObject({ playerId: kip, name: 'Kip', band: 'stranger', cooled: null });
    expect(pair?.value).toBeGreaterThan(0);
    expect(pair?.recent[0]).toMatchObject({ kind: 'judge', scores: great, flags: [], capped: false });
    expect(pair?.recent[0]?.turnId).toBeTruthy();
  });
});
