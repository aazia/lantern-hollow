// Azia's answers of 2026-12-16: a quiet settler gets nudged (from the NPC's bank, at most twice a talk, never the same
// line twice, never after a care turn, at the bedside or with a deal open); each NPC has something on its mind it
// brings up once per settler; town news is passed on by friendship, per NPC and per subject. Mind and news reach the
// turn only once the v5 prompt is recorded (TURN_EXTRAS.enabled).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ServerMessage } from '../../shared/messages.ts';
import { CastFile } from '../../shared/cast.ts';
import { FIRST_NPC } from '../../src/sim/cast.ts';
import { CONVERSATION, nudgeLine, shouldNudge } from '../../src/sim/conversation.ts';
import { TURN_EXTRAS } from '../../src/sim/config.ts';
import { shareThreshold, sharesGossip } from '../../src/sim/gossip.ts';
import { mindKey, onMindToday } from '../../src/sim/mind.ts';
import { makeTown, reply } from './harness.ts';

type Say = Extract<ServerMessage, { type: 'npcSay' }>;
const BANK = { first: ['You went quiet on me.', 'Still with me?'], second: ['Kettle is warm.', 'No hurry.'] };
const cast = FIRST_NPC.cast;
const saved = { nudges: cast.nudges, onMind: cast.onMind, gossip: cast.gossip };

beforeEach(() => {
  cast.nudges = BANK;
});
afterEach(() => {
  cast.nudges = saved.nudges;
  cast.onMind = saved.onMind;
  cast.gossip = saved.gossip;
  TURN_EXTRAS.enabled = false;
});

/** Kip talking with the first NPC; returns the nudges sent so far. */
async function talking() {
  const t = makeTown({ busy: {}, script: async () => reply({ say: 'Evening to you.', intent: false }) });
  const kip = t.join('Kip');
  await t.talk(kip, 'Hello there.');
  const nudges = () =>
    t.sent.filter(
      (s): s is { to: string; m: Say } => s.m.type === 'npcSay' && s.m.replyTo.startsWith('nudge:'),
    );
  const wait = (ms: number) => {
    for (let left = ms; left > 0; left -= 5_000) {
      t.clock.advance(Math.min(5_000, left));
      t.core.tick();
    }
  };
  const with_ = () =>
    t.sql.one<{ b: string | null }>('SELECT busy_with AS b FROM npc_state WHERE id = ?', FIRST_NPC.id)?.b ??
    null;
  return { ...t, kip, nudges, wait, with: with_ };
}

describe('silence nudges (pure)', () => {
  const base = { now: 0, lastActivity: 0, turnInFlight: false, nudges: 0, lastNudgeAt: 0, quiet: false };
  it('after 75 s of silence, again 75 s after that, at most twice, never once the goodbye is due', () => {
    expect(shouldNudge({ ...base, now: 74_000 })).toBe(false);
    expect(shouldNudge({ ...base, now: 75_000 })).toBe(true);
    expect(shouldNudge({ ...base, now: 100_000, nudges: 1, lastNudgeAt: 75_000 })).toBe(false);
    expect(shouldNudge({ ...base, now: 150_000, nudges: 1, lastNudgeAt: 75_000 })).toBe(true);
    expect(shouldNudge({ ...base, now: 170_000, nudges: 2, lastNudgeAt: 150_000 })).toBe(false);
    expect(shouldNudge({ ...base, now: CONVERSATION.idleMs })).toBe(false);
    expect(shouldNudge({ ...base, now: 80_000, quiet: true })).toBe(false);
    expect(shouldNudge({ ...base, now: 80_000, turnInFlight: true })).toBe(false);
  });
  it('the first nudge comes from the first beat, the second from the second, then none', () => {
    expect(nudgeLine(BANK, 0, 0)).toBe('You went quiet on me.');
    expect(nudgeLine(BANK, 0, 0.99)).toBe('Still with me?');
    expect(BANK.second).toContain(nudgeLine(BANK, 1, 0.5));
    expect(nudgeLine(BANK, 2, 0.5)).toBeNull();
  });
});

describe('silence nudges (server)', () => {
  it('a quiet settler is nudged twice from the bank, different lines, then the idle goodbye still comes', async () => {
    const t = await talking();
    t.wait(70_000);
    expect(t.nudges()).toHaveLength(0);
    t.wait(10_000);
    expect(t.nudges()).toHaveLength(1);
    t.wait(75_000);
    const said = t.nudges().map((n) => n.m.text);
    expect(said).toHaveLength(2);
    expect(new Set(said).size).toBe(2);
    expect(BANK.first).toContain(said[0]);
    expect(BANK.second).toContain(said[1]);
    expect(t.with()).toBe(t.kip); // still talking; nudges don't end it
    t.wait(CONVERSATION.idleMs);
    expect(t.nudges()).toHaveLength(2);
    expect(t.with()).toBeNull();
  });

  it('speaking again starts a fresh silence, but the cap is per talk', async () => {
    const t = await talking();
    t.wait(80_000);
    await t.talk(t.kip, 'Sorry, I was thinking.');
    t.wait(80_000);
    await t.talk(t.kip, 'Where was I.');
    t.wait(80_000);
    expect(t.nudges()).toHaveLength(2);
  });

  it('no nudge without a bank, after a care turn, or while a deal may be open', async () => {
    cast.nudges = undefined;
    const a = await talking();
    a.wait(100_000);
    expect(a.nudges()).toHaveLength(0);

    cast.nudges = BANK;
    const b = await talking();
    b.core.deal(b.kip, {
      type: 'deal',
      v: 1,
      msgId: 'w1',
      seqAck: 0,
      action: { type: 'wares', npcId: FIRST_NPC.id },
    });
    b.wait(100_000);
    expect(b.nudges()).toHaveLength(0);
  });
});

describe("what's on their mind", () => {
  const items = [
    { text: 'Whether a river remembers its old course.', why: 'Hank has been mapping the bank.' },
    { text: 'What makes a good knot.', why: 'Mending nets all week.' },
  ];
  it('one a day, stable all day; never again to someone who heard it; nothing once all are heard', () => {
    const c = { id: 'hank', onMind: items };
    const a = onMindToday(c, '2026-12-16', new Set());
    expect(onMindToday(c, '2026-12-16', new Set())).toEqual(a);
    const k0 = mindKey(items[0]!);
    const k1 = mindKey(items[1]!);
    expect(onMindToday(c, '2026-12-16', new Set([k0]))?.key).toBe(k1);
    expect(onMindToday(c, '2026-12-16', new Set([k0, k1]))).toBeNull();
    expect(onMindToday({ id: 'hank' }, '2026-12-16', new Set())).toBeNull();
  });

  it('off until v5: the turn carries no mind and no news; on: it does, and raising it records it', async () => {
    cast.onMind = items;
    const t = makeTown({
      busy: {},
      script: async () => reply({ say: 'A thought I keep having.', intent: false, raisedMind: true }),
    });
    const kip = t.join('Kip');
    await t.talk(kip, 'Hello.');
    expect(t.calls.at(-1)?.user).not.toMatch(/On your mind today/);
    expect(t.sql.all('SELECT * FROM npc_mind_heard')).toHaveLength(0); // never offered, so never recorded

    TURN_EXTRAS.enabled = true;
    await t.talk(kip, 'What are you thinking about?');
    expect(t.calls.at(-1)?.user).toMatch(/On your mind today/);
    expect(t.sql.all('SELECT * FROM npc_mind_heard')).toHaveLength(1);
    await t.talk(kip, 'And now?');
    const second = t.calls.at(-1)?.user ?? '';
    const heard = t.sql.one<{ item_key: string }>('SELECT item_key FROM npc_mind_heard');
    const told = items.find((m) => mindKey(m) === heard?.item_key);
    expect(second).not.toContain(told?.text);
  });
});

describe('passing town news on', () => {
  const g = (gossip: Partial<CastFile['gossip']>) => ({
    id: 'simone',
    gossip: { disposition: 'gossip' as const, considersGossips: [], ...gossip },
  });
  it('per NPC and per subject, clamped at 0; discreet and disdainful pass nothing on without a shareAt', () => {
    expect(shareThreshold(g({}), { kind: 'npc', id: 'hank' })).toBe(20);
    expect(shareThreshold(g({ shareAt: 5 }), { kind: 'npc', id: 'hank' })).toBe(5);
    expect(shareThreshold(g({ shareAt: 5, subjects: { hank: -20 } }), { kind: 'npc', id: 'hank' })).toBe(0);
    expect(shareThreshold(g({ subjects: { self: 30 } }), { kind: 'npc', id: 'simone' })).toBe(50);
    expect(shareThreshold(g({ subjects: { players: 10 } }), { kind: 'player' })).toBe(30);
    expect(sharesGossip(g({ shareAt: 5 }), { kind: 'npc', id: 'hank' }, 4)).toBe(false);
    expect(sharesGossip(g({ shareAt: 5 }), { kind: 'npc', id: 'hank' }, 5)).toBe(true);
    const discreet = { id: 'hank', gossip: { disposition: 'discreet' as const, considersGossips: [] } };
    expect(sharesGossip(discreet, { kind: 'npc', id: 'bagel' }, 100)).toBe(false);
    expect(
      sharesGossip(
        { ...discreet, gossip: { ...discreet.gossip, shareAt: 60 } },
        { kind: 'npc', id: 'bagel' },
        60,
      ),
    ).toBe(true);
  });

  it('the schema: onMind at most 2, subjects are deltas, "self" not their own id', () => {
    const base = structuredClone(FIRST_NPC.cast);
    expect(CastFile.safeParse({ ...base, onMind: [{ text: 'a', why: 'b' }] }).success).toBe(true);
    const three = [1, 2, 3].map((k) => ({ text: `t${k}`, why: 'w' }));
    expect(CastFile.safeParse({ ...base, onMind: three }).success).toBe(false);
    expect(
      CastFile.safeParse({ ...base, gossip: { ...base.gossip, shareAt: 10, subjects: { self: 5 } } }).success,
    ).toBe(true);
    expect(
      CastFile.safeParse({ ...base, gossip: { ...base.gossip, subjects: { [base.id]: 5 } } }).success,
    ).toBe(false);
    expect(CastFile.safeParse({ ...base, nudges: { first: ['one'], second: [] } }).success).toBe(false);
    expect(CastFile.safeParse({ ...base, nudges: BANK }).success).toBe(true);
  });
});

describe("NPCs' dream banks (content/cast/dreams, characters')", () => {
  it('every file fits its schema and is named after a real NPC', async () => {
    const { readdirSync, readFileSync } = await import('node:fs');
    const { DreamsFile } = await import('../../shared/cast.ts');
    const { npcById } = await import('../../src/sim/cast.ts');
    const dir = new URL('../../content/cast/dreams/', import.meta.url);
    const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) {
      const d = DreamsFile.parse(JSON.parse(readFileSync(new URL(f, dir), 'utf8')));
      expect(d.npc).toBe(f.replace(/\.json$/, ''));
      expect(npcById(d.npc)).toBeDefined();
    }
  });
});
