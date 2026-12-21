// Waking from near death (survival.md §16.2): you wake in bed with someone sitting by you; after a few turns they
// feed you (you eat it yourself); closing or walking away still leaves the food (never trapped); then you're weak
// for a while. The scene note never asks the NPC to push for reassurance (§16.10).
import { describe, expect, it } from 'vitest';
import type { JudgeScores } from '../../shared/judge.ts';
import type { ServerMessage } from '../../shared/messages.ts';
import { WORLD } from '../../shared/world.ts';
import {
  afterTurn,
  BEDSIDE,
  BEDSIDE_PLACEHOLDER,
  BEDSIDE_SCENE,
  chooseVisitor,
  newVisit,
  weakMaxSpeed,
} from '../../src/sim/bedside.ts';
import { makeTown, reply } from './harness.ts';
import { npcById } from '../../src/sim/cast.ts';

/** The visitor's own bedside words (characters' cast file), or the placeholders while it has none. */
const wordsOf = (npcId: string | undefined) => npcById(npcId ?? '')?.cast.bedside ?? BEDSIDE_PLACEHOLDER;
import { NearDeathWords } from '../../shared/cast.ts';
import words from '../../content/cast/near-death/words.json' with { type: 'json' };

type Of<T extends ServerMessage['type']> = Extract<ServerMessage, { type: T }>;
const DAY = 86_400_000;
const plain: JudgeScores = { relevance: 2, recognition: 1, continuity: 1, warmth: 1 };
const warm: JudgeScores = { relevance: 2, recognition: 2, continuity: 1, warmth: 3 };
const judgement = (scores: JudgeScores, flags: ('rude' | 'low_effort')[] = []) => ({
  scores,
  flags,
  reason: 'r',
  topics: [],
  quote_used: null,
});

describe('the bedside rules (pure)', () => {
  it('whoever likes you most sits with you; nobody: the most caring; everyone busy: nobody', () => {
    expect(
      chooseVisitor([
        { id: 'hank', bond: 10, free: true },
        { id: 'lune', bond: 30, free: true },
        { id: 'simone', bond: 50, free: false },
      ]),
    ).toBe('lune');
    expect(
      chooseVisitor([
        { id: 'hank', bond: 0, free: true },
        { id: 'bernardo', bond: 0, free: true },
        { id: 'augie', bond: 0, free: true },
      ]),
    ).toBe('bernardo'); // characters' caring order until the cast files carry it
    expect(
      chooseVisitor([
        { id: 'augie', bond: 0, free: true, caring: 1 },
        { id: 'bernardo', bond: 0, free: true },
      ]),
    ).toBe('augie');
    expect(chooseVisitor([{ id: 'hank', bond: 90, free: false }])).toBeNull();
  });

  it('three turns, two if warm; a cold answer adds two; never more than the cap', () => {
    const run = (js: (ReturnType<typeof judgement> | null)[]) => {
      let v = newVisit();
      for (const [i, j] of js.entries()) {
        const r = afterTurn(v, j);
        v = r.visit;
        if (r.feed) return i + 1;
      }
      return null;
    };
    expect(run([judgement(plain), judgement(plain), judgement(plain)])).toBe(3);
    expect(run([judgement(warm), judgement(warm)])).toBe(2);
    expect(run([null, null, null])).toBe(3); // AI down: turns still count
    const cold = judgement(plain, ['rude']);
    expect(run([cold, cold, cold, cold, cold, cold, cold])).toBe(BEDSIDE.maxTurns);
  });

  it('weak: walking pace at first, easing back to normal over ten minutes', () => {
    expect(weakMaxSpeed(0, 0)).toBe(BEDSIDE.weakMaxSpeed);
    expect(weakMaxSpeed(0, BEDSIDE.weakMs / 2)).toBeCloseTo((BEDSIDE.weakMaxSpeed + WORLD.maxSpeed) / 2);
    expect(weakMaxSpeed(0, BEDSIDE.weakMs)).toBe(WORLD.maxSpeed);
    expect(weakMaxSpeed(null, 0)).toBe(WORLD.maxSpeed);
  });

  it("the words around death (characters' file) fit their schema", () => {
    expect(NearDeathWords.safeParse(words).success).toBe(true);
  });

  it('the ghost lines keep their blanks: daysLeft {days}, unheard {name}', () => {
    const ok = (extra: Record<string, string>) => NearDeathWords.safeParse({ ...words, ...extra }).success;
    expect(
      ok({ daysLeft: '{days} days to find your way back.', unheard: '{name} looks right through you.' }),
    ).toBe(true);
    expect(ok({ daysLeft: 'A few days to find your way back.' })).toBe(false);
    expect(ok({ unheard: 'They look right through you.' })).toBe(false);
  });

  it('the scene note never asks for reassurance or a promise (§16.10)', () => {
    expect(BEDSIDE_SCENE).toMatch(/Never press for reassurance/);
    expect(BEDSIDE_SCENE).toMatch(/never ask them to promise/);
    expect(BEDSIDE_SCENE).not.toMatch(/convince|make them (say|promise)|until they/i);
  });
});

/** A settler who joined, left, and stayed away until near death; then comes back. */
function nearDeath(script: NonNullable<Parameters<typeof makeTown>[0]>['script']) {
  const t = makeTown({ busy: {}, ...(script && { script }) });
  const kip = t.joinAt('Kip', { x: 30, z: 20 });
  t.core.leave(kip);
  t.online.delete(kip);
  t.clock.advance(5 * DAY);
  t.sent.length = 0;
  t.joinAt('Kip', { x: 30, z: 20 });
  const visit = t.sent.find((s) => s.to === kip && s.m.type === 'bedside')?.m as Of<'bedside'> | undefined;
  const say = (text: string, msgId = `b-${Math.random().toString(36).slice(2, 10)}`) =>
    t.core.talk(kip, { type: 'talk', v: 1, msgId, seqAck: 0, npcId: visit?.npcId ?? '', text });
  const gifts = () =>
    t.sent
      .filter((s) => s.to === kip && s.m.type === 'survival')
      .flatMap((s) => (s.m as Of<'survival'>).events)
      .filter((e) => e.kind === 'gift');
  return { ...t, kip, visit, say, gifts };
}

const judgedReply =
  (scores: JudgeScores, calls: string[] = []) =>
  async (req: { system: string; user: string }) => {
    calls.push(req.user);
    return reply({
      say: 'There you are.',
      intent: false,
      scores,
      flags: [],
      reason: 'r',
      topics: [],
      quote_used: null,
    });
  };

describe('the bedside scene on the server', () => {
  it('you wake in bed with a visitor who speaks first; after three turns they feed you; you eat it; then weak', async () => {
    const users: string[] = [];
    const t = nearDeath(judgedReply(plain, users));
    expect(t.visit).toBeDefined();
    const npcId = t.visit?.npcId ?? '';
    // Their first line, as written (no AI call for it).
    const first = t.sent.find((s) => s.to === t.kip && s.m.type === 'npcSay')?.m as Of<'npcSay'>;
    expect(first.npcId).toBe(npcId);
    expect(first.text).toBe(wordsOf(npcId).lines[0]);
    // Sitting by the bed (the arrival bank: Kip has no tent).
    expect(
      Math.hypot(
        t.core.npcPose(npcId).x - (t.core.snapshot().players[0]?.x ?? 0),
        t.core.npcPose(npcId).z - (t.core.snapshot().players[0]?.z ?? 0),
      ),
    ).toBeLessThan(3);

    await t.say('Where am I?');
    await t.say('I was lost in the caps for days.');
    expect(t.gifts()).toEqual([]);
    expect(users.some((u) => u.includes('Never press for reassurance'))).toBe(true); // the scene note is in the turn
    await t.say('Thank you for staying.');
    expect(t.gifts()).toEqual([expect.objectContaining({ kind: 'gift', item: BEDSIDE.food })]);

    // You eat it yourself; near death is over.
    t.core.act(t.kip, {
      type: 'act',
      v: 1,
      msgId: 'eat-1',
      seqAck: 0,
      action: {
        type: 'eat',
        slot: t.core.survival.get(t.kip).bag.items.findIndex((i) => i.item === BEDSIDE.food),
      },
    });
    expect(t.core.survival.get(t.kip).needs.nearDeath).toBeUndefined();
    const needs = t.sent.filter((s) => s.to === t.kip && s.m.type === 'needs').at(-1)?.m as Of<'needs'>;
    expect(needs.weak).toEqual(expect.objectContaining({ speed: BEDSIDE.weakSpeed }));

    // Weak: a 10 m/s step is pulled back to about walking pace.
    const me = t.core.snapshot().players.find((p) => p.id === t.kip);
    t.clock.advance(1000);
    const v = t.core.move(t.kip, {
      type: 'move',
      v: 1,
      msgId: 'mv-1',
      seqAck: 0,
      x: (me?.x ?? 0) + 10,
      y: 0,
      z: me?.z ?? 0,
      rotY: 0,
    });
    expect((v?.pose.x ?? 0) - (me?.x ?? 0)).toBeLessThan(6); // walking pace plus jitter slack; a well settler would cover the full 10 m
  });

  it('warm answers: fed after two turns', async () => {
    const t = nearDeath(judgedReply(warm));
    await t.say('I missed you all.');
    await t.say("I'm all right now. Thank you for sitting here.");
    expect(t.gifts()).toHaveLength(1);
  });

  it("never trapped: logging off (or walking away) before they're ready still leaves the food, with a word", async () => {
    const t = nearDeath(judgedReply(plain));
    const npcId = t.visit?.npcId ?? '';
    await t.say('leave me alone');
    t.core.leave(t.kip);
    expect(t.gifts()).toHaveLength(1);
    expect(t.core.survival.carries(t.kip, BEDSIDE.food)).toBe(1);
    const said = t.sent
      .filter((s) => s.to === t.kip && s.m.type === 'npcSay')
      .map((s) => (s.m as Of<'npcSay'>).text);
    expect(said).toContain(wordsOf(npcId).leave);
    // They go back to their day.
    expect(t.core.bedside.sittingWith(npcId)).toBeUndefined();
  });

  it('afterwards they walk back to their day from the bedside, never snapping to their route (PM, 2026-12-17)', async () => {
    const t = nearDeath(judgedReply(plain));
    const npcId = t.visit?.npcId ?? '';
    const seat = t.core.npcPose(npcId);
    await t.say('thank you for sitting with me');
    t.core.leave(t.kip);
    expect(t.core.bedside.sittingWith(npcId)).toBeUndefined();
    let last = t.core.npcPose(npcId);
    expect(Math.hypot(last.x - seat.x, last.z - seat.z)).toBeLessThan(0.5); // still by the bed as the scene ends
    for (let ms = 0; ms < 300_000; ms += 1_000) {
      t.clock.advance(1_000);
      t.core.tick();
      const p = t.core.npcPose(npcId);
      expect(Math.hypot(p.x - last.x, p.z - last.z)).toBeLessThan(5); // walking, route legs included
      last = p;
    }
    expect(t.core.errands.get(npcId)).toBeUndefined(); // home, and its route walks on
  });

  it('AI down: the visitor speaks their bedside lines, and the turns still count', async () => {
    const t = nearDeath(async () => {
      throw new Error('outage');
    });
    await t.say('hello?');
    const said = t.sent
      .filter((s) => s.to === t.kip && s.m.type === 'npcSay')
      .map((s) => (s.m as Of<'npcSay'>).text);
    expect(said).toContain(wordsOf(t.visit?.npcId).lines[1]);
    await t.say('I am here');
    await t.say('thank you');
    expect(t.gifts()).toHaveLength(1);
  });

  it('a well-fed settler who comes back wakes as usual: no visit', () => {
    const t = makeTown({ busy: {} });
    const kip = t.joinAt('Kip', { x: 30, z: 20 });
    t.core.leave(kip);
    t.clock.advance(DAY);
    t.joinAt('Kip', { x: 30, z: 20 });
    expect(t.sent.some((s) => s.m.type === 'bedside')).toBe(false);
  });
});
