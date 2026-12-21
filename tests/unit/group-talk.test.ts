// Group conversations (multiplayer.md §12): two or more settlers talk with one NPC together. One AI call per turn,
// one turn at a time, each player's lines judged for that player, private things never crossing, and a care turn
// (§16.10) answered privately with nothing showing to the others.
import { describe, expect, it } from 'vitest';
import type { TransportRequest } from '../../server/llm/types.ts';
import type { ServerMessage } from '../../shared/messages.ts';
import { FIRST_NPC } from '../../src/sim/cast.ts';
import { CONVERSATION } from '../../src/sim/conversation.ts';
import { buildDialogue, buildFarewell, linesFor } from '../../src/sim/npcTurn.ts';
import { createRng } from '../../src/sim/rng.ts';
import { makeTown, reply } from './harness.ts';

const HANK = FIRST_NPC.id;
type Sent = { to: string | null; m: ServerMessage }[];
type Heard = Extract<ServerMessage, { type: 'talkHeard' }>;
type Group = Extract<ServerMessage, { type: 'talkGroup' }>;

const heardBy = (sent: Sent, id: string): Heard[] =>
  sent.filter((s) => s.to === id && s.m.type === 'talkHeard').map((s) => s.m as Heard);
const groupsTo = (sent: Sent, id: string): Group[] =>
  sent.filter((s) => s.to === id && s.m.type === 'talkGroup').map((s) => s.m as Group);
const errors = (sent: Sent, id: string) =>
  sent.filter((s) => s.to === id && s.m.type === 'error').map((s) => (s.m as { code: string }).code);
const host = (t: ReturnType<typeof makeTown>) =>
  t.sql.one<{ busy_with: string | null }>('SELECT busy_with FROM npc_state WHERE id = ?', HANK)?.busy_with;

/** The reply names the settler whose line it answers, so tests can tell turns apart. */
const echo = async (req: TransportRequest) => {
  const tail = req.user.split('just said to you:')[1] ?? '';
  const said =
    tail
      .replace(/<[^>]*>/g, '')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)[0] ?? '';
  return reply({ say: `Answering: ${said.slice(0, 60)}`, intent: false });
};

/** Advance the clock and run ticks (5 s each) plus due jobs. */
async function wait(t: ReturnType<typeof makeTown>, ms: number) {
  for (let left = ms; left > 0; left -= 5_000) {
    t.clock.advance(Math.min(5_000, left));
    t.core.tick();
    await t.core.jobs.runDue();
  }
}

/** Walk a player away from Hank at a legal pace, to `metres` off. */
function walkOff(t: ReturnType<typeof makeTown>, playerId: string, metres = 12) {
  const n = t.core.npcPose();
  for (let d = 2; d <= metres; d += 1) {
    t.clock.advance(250);
    t.core.move(playerId, {
      type: 'move',
      v: 1,
      msgId: `off-${d}`,
      seqAck: 0,
      x: n.x + d,
      y: 0,
      z: n.z,
      rotY: 0,
    });
  }
}

describe('joining a talk', () => {
  it('a second settler joins instead of getting npc_busy; each hears the other and the answers', async () => {
    const t = makeTown({ busy: {}, script: echo });
    const kip = t.join('Kip');
    const mo = t.join('Mo', 1.5);
    await t.talk(kip, 'The river sounds louder tonight.');
    await t.talk(mo, 'I heard it from my tent, too.', 'mo-1');
    expect(errors(t.sent, mo)).toEqual([]);
    expect(t.said('mo-1')[0]?.text).toContain('I heard it from my tent');
    // Both are told who's in it.
    expect(
      groupsTo(t.sent, kip)
        .at(-1)
        ?.members.map((m) => m.name),
    ).toEqual(['Kip', 'Mo']);
    expect(
      groupsTo(t.sent, mo)
        .at(-1)
        ?.members.map((m) => m.name),
    ).toEqual(['Kip', 'Mo']);
    // Kip hears Mo's line and Hank's answer to Mo; Mo hears nothing of a turn from before they joined.
    expect(heardBy(t.sent, kip).map((h) => [h.kind, h.speakerName])).toEqual([
      ['player', 'Mo'],
      ['npc', FIRST_NPC.name],
    ]);
    expect(heardBy(t.sent, kip)[1]?.toPlayerId).toBe(mo);
    await t.talk(kip, 'Mo, did it wake you?');
    expect(heardBy(t.sent, mo).map((h) => h.speakerName)).toEqual(['Kip', FIRST_NPC.name]);
    expect(host(t)).toBe(kip); // the first one keeps the lease
  });

  it(`at most ${CONVERSATION.groupMax} together; the next one gets npc_busy`, async () => {
    const t = makeTown({ busy: {}, script: echo });
    const ids = ['A', 'B', 'C', 'D', 'E'].map((n, i) => t.join(n, 1 + i * 0.3));
    for (const id of ids) await t.talk(id, 'hello there, everyone');
    expect(ids.slice(0, 4).map((id) => errors(t.sent, id))).toEqual([[], [], [], []]);
    expect(errors(t.sent, ids[4]!)).toEqual(['npc_busy']);
  });

  it('a talk that took the care path (§16.10) is private: nobody joins it', async () => {
    const t = makeTown({
      busy: {},
      script: async (req) =>
        req.user.includes('no reason to go on')
          ? reply({ say: "I'm here. Sit with me a minute.", intent: true })
          : reply({ say: 'Mm.', intent: false }),
    });
    const kip = t.join('Kip');
    const mo = t.join('Mo', 1.5);
    await t.talk(kip, "I don't think there's no reason to go on anymore.");
    await t.talk(mo, 'Evening, Hank!');
    expect(errors(t.sent, mo)).toEqual(['npc_busy']);
    expect(groupsTo(t.sent, kip)).toEqual([]);
  });
});

describe('turns', () => {
  it('one at a time: a line that arrives mid-reply waits for it, then gets its own call', async () => {
    const calls: TransportRequest[] = [];
    let release: (() => void) | undefined;
    const t = makeTown({
      busy: {},
      script: (req) => {
        calls.push(req);
        if (calls.length === 1)
          return new Promise((r) => (release = () => r(reply({ say: 'First answer.', intent: false }))));
        return echo(req);
      },
    });
    const kip = t.join('Kip');
    const mo = t.join('Mo', 1.5);
    const first = t.talk(kip, 'hello');
    for (let i = 0; i < 400 && !release; i++) await new Promise((r) => setTimeout(r, 5));
    if (!release) throw new Error('the first reply never started');
    const second = t.talk(mo, 'me too', 'mo-1');
    await new Promise((r) => setTimeout(r, 30));
    expect(calls.length).toBe(1); // Mo waits; no second AI call yet, and no npc_busy
    release();
    await Promise.all([first, second]);
    expect(calls.length).toBe(2);
    expect(errors(t.sent, mo)).toEqual([]);
    expect(t.said('mo-1')[0]?.text).toContain('me too');
    // Mo's turn saw Kip's line and Hank's answer to it.
    expect(calls[1]?.user).toContain('hello');
    expect(calls[1]?.user).toContain('First answer.');
  });

  it('the group prompt names who is listening and carries both settlers lines; one-to-one has no such line', async () => {
    const calls: TransportRequest[] = [];
    const t = makeTown({ busy: {}, script: async (req) => (calls.push(req), echo(req)) });
    const kip = t.join('Kip');
    await t.talk(kip, 'Just me for now.');
    expect(calls[0]?.user).not.toContain('Also here, listening');
    const mo = t.join('Mo', 1.5);
    await t.talk(mo, 'Room for one more?');
    expect(calls[1]?.user).toContain('Also here, listening: Kip (settlers)');
    await t.talk(kip, 'Always.');
    expect(calls[2]?.user).toContain('Also here, listening: Mo (settlers)');
    expect(calls[2]?.user).toContain('Room for one more?'); // Mo's line is in Kip's turn's history
  });

  it('the one-to-one prompt is byte-identical with no listeners', () => {
    const said = {
      id: 'l1',
      source: 'player' as const,
      speakerId: 'p1',
      speakerName: 'Kip',
      kind: 'said' as const,
      taint: true,
      flagged: false,
      text: 'hello',
    };
    const a = buildDialogue(FIRST_NPC, [], said, createRng('7'), undefined, undefined, [], false);
    const b = buildDialogue(FIRST_NPC, [], said, createRng('7'), undefined, undefined, [], false, []);
    expect(b).toEqual(a);
  });

  it("each player's line is judged for that player only", async () => {
    const scores = { relevance: 3, recognition: 3, continuity: 2, warmth: 3 };
    const t = makeTown({
      busy: {},
      script: async (req) =>
        reply({
          say: 'Good eye.',
          intent: false,
          ...(req.user.includes('limping') && {
            scores,
            flags: [],
            reason: 'They read the track.',
            topics: [],
            quote_used: null,
          }),
        }),
    });
    const kip = t.join('Kip');
    const mo = t.join('Mo', 1.5);
    await t.talk(kip, 'Evening.');
    await t.talk(mo, 'The prints by the reeds are deeper on the left. Something limping?');
    const bond = (id: string) => t.core.memory.bond(HANK, { kind: 'player', id });
    expect(bond(mo)).toBeGreaterThan(0);
    expect(bond(kip)).toBe(0);
  });
});

describe('§16.10 in a group [DEFAULT, Azia to confirm]', () => {
  it('a care turn is answered privately; the others see nothing of it, not even a leave', async () => {
    const calls: TransportRequest[] = [];
    const t = makeTown({
      busy: {},
      script: async (req) => {
        calls.push(req);
        return req.user.includes('no reason to go on')
          ? reply({ say: "I'm here. Sit with me a minute.", intent: true })
          : echo(req);
      },
    });
    const kip = t.join('Kip');
    const mo = t.join('Mo', 1.5);
    await t.talk(kip, 'Evening, all.');
    await t.talk(mo, 'Evening, Hank.');
    const before = { heard: heardBy(t.sent, kip).length, groups: groupsTo(t.sent, kip).length };
    await t.talk(mo, "Honestly I think there's no reason to go on.", 'care-1');
    expect(t.said('care-1')[0]?.care).toBe(true);
    expect(heardBy(t.sent, kip).length).toBe(before.heard); // nothing of the care turn
    expect(groupsTo(t.sent, kip).length).toBe(before.groups); // no leave, no change
    // Mo talks on with Hank alone: Kip hears none of it, and Kip's turns no longer show Mo's.
    await t.talk(mo, 'Thanks for staying.', 'mo-2');
    expect(heardBy(t.sent, kip).length).toBe(before.heard);
    expect(calls.at(-1)?.user).not.toContain('Also here, listening');
    await t.talk(kip, 'Anyone want tea?');
    const kipTurn = calls.at(-1)?.user ?? '';
    expect(kipTurn).not.toContain('Thanks for staying');
    expect(kipTurn).not.toContain('no reason to go on');
    expect(kipTurn).not.toContain('Also here, listening'); // Mo can't hear Kip's turn now either
    expect(heardBy(t.sent, mo).filter((h) => h.speakerName === 'Kip')).toEqual([]); // Mo hears Kip no more
  });
});

describe('leaving', () => {
  it('a member who walks away is out; the talk goes on one-to-one', async () => {
    const t = makeTown({ busy: {}, script: echo });
    const kip = t.join('Kip');
    const mo = t.join('Mo', 1.5);
    await t.talk(kip, 'hello');
    await t.talk(mo, 'hi both');
    walkOff(t, mo);
    await wait(t, 5_000);
    expect(groupsTo(t.sent, kip).at(-1)?.members).toEqual([]); // one-to-one again
    expect(groupsTo(t.sent, mo).at(-1)?.members).toEqual([]);
    expect(host(t)).toBe(kip);
    expect(t.sql.one<{ n: number }>('SELECT COUNT(*) AS n FROM npc_group')?.n).toBe(0);
  });

  it('when the host leaves, the longest-standing member holds the talk', async () => {
    const t = makeTown({ busy: {}, script: echo });
    const kip = t.join('Kip');
    const mo = t.join('Mo', 1.5);
    const ana = t.join('Ana', 2);
    await t.talk(kip, 'hello');
    await t.talk(mo, 'hi');
    await t.talk(ana, 'hey');
    t.core.leave(kip);
    expect(host(t)).toBe(mo);
    expect(
      groupsTo(t.sent, mo)
        .at(-1)
        ?.members.map((m) => m.name),
    ).toEqual(['Mo', 'Ana']);
    await t.talk(mo, 'just us now', 'mo-2');
    expect(errors(t.sent, mo)).toEqual([]);
    expect(heardBy(t.sent, ana).at(-1)?.toPlayerId).toBe(mo);
  });

  it('the goodbye after a lull is said once, and everyone hears it', async () => {
    const t = makeTown({ busy: {}, script: echo });
    const kip = t.join('Kip');
    const mo = t.join('Mo', 1.5);
    await t.talk(kip, 'hello');
    await t.talk(mo, 'hi');
    await wait(t, CONVERSATION.idleMs + 10_000);
    const byes = t.sent.filter((s) => s.m.type === 'npcSay' && s.m.replyTo.startsWith('bye:'));
    expect(byes.map((s) => s.to)).toEqual([kip]);
    const heard = heardBy(t.sent, mo).at(-1);
    expect(heard?.kind).toBe('npc');
    expect(heard?.text).toBe((byes[0]?.m as { text: string }).text);
    expect(groupsTo(t.sent, mo).at(-1)?.members).toEqual([]);
    expect(host(t)).toBeNull();
  });

  it('talkHeard never reaches anyone outside the group', async () => {
    const t = makeTown({ busy: {}, script: echo });
    const kip = t.join('Kip');
    const mo = t.join('Mo', 1.5);
    const far = t.join('Far', 2.5);
    walkOff(t, far, 8);
    await t.talk(kip, 'hello');
    await t.talk(mo, 'hi');
    expect(heardBy(t.sent, far)).toEqual([]);
    expect(t.sent.some((s) => s.to === null && s.m.type === 'talkHeard')).toBe(false);
  });
});

describe('PR B: the group goodbye and reports', () => {
  it('the lull goodbye in a group is written for everyone there, from the group lines', async () => {
    const calls: TransportRequest[] = [];
    const t = makeTown({ busy: {}, script: async (req) => (calls.push(req), echo(req)) });
    const kip = t.join('Kip');
    const mo = t.join('Mo', 1.5);
    await t.talk(kip, 'hello');
    await t.talk(mo, 'The ferns are taller this week.');
    await wait(t, CONVERSATION.idleMs + 10_000);
    const bye = calls.map((c) => c.user).find((u) => u.includes('pick this up another time')) ?? '';
    expect(bye).toContain('Kip, Mo are still here with you');
    expect(bye).toContain('The ferns are taller this week.');
    expect(heardBy(t.sent, mo).at(-1)?.kind).toBe('npc');
  });

  it('the one-to-one goodbye prompt is byte-identical with no others', () => {
    const a = buildFarewell(FIRST_NPC, [], 'Kip', 'idle', undefined, createRng('7'));
    const b = buildFarewell(FIRST_NPC, [], 'Kip', 'idle', undefined, createRng('7'), undefined, []);
    expect(b).toEqual(a);
    expect(a.user).toContain('Kip is still nearby but has said nothing');
  });

  it('a host who talks alone (§16.10) gets their own goodbye; the others hear a plain pre-written one', async () => {
    const calls: TransportRequest[] = [];
    const t = makeTown({
      busy: {},
      script: async (req) => {
        calls.push(req);
        return req.user.includes('no reason to go on')
          ? reply({ say: "I'm here. Sit with me a minute.", intent: true })
          : reply({ say: 'Take care of that heart of yours, Kip.', intent: false });
      },
    });
    const kip = t.join('Kip');
    const mo = t.join('Mo', 1.5);
    await t.talk(kip, 'hello');
    await t.talk(mo, 'hi');
    await t.talk(kip, "I think there's no reason to go on.");
    await wait(t, CONVERSATION.idleMs + 10_000);
    const byes = calls.map((c) => c.user).filter((u) => u.includes('pick this up another time'));
    expect(byes).toHaveLength(1);
    expect(byes[0]).toContain('Kip is still nearby'); // Kip's own, one-to-one goodbye
    const moBye = heardBy(t.sent, mo).at(-1);
    expect(moBye?.fallback).toBe(true);
    expect(linesFor(FIRST_NPC).bye).toContain(moBye?.text);
  });

  it("a group line goes into a report's snapshot, as public chat does", async () => {
    const t = makeTown({ busy: {}, script: echo });
    const kip = t.join('Kip');
    const mo = t.join('Mo', 1.5);
    await wait(t, 5_000); // they were near each other
    await t.talk(kip, 'hello');
    await t.talk(mo, 'Kip, your tent is in my way and I will flatten it.');
    t.core.report(kip, { type: 'report', v: 1, msgId: 'rep-1', seqAck: 0, playerId: mo, reason: 'threats' });
    const snap = JSON.parse(
      t.sql.one<{ snapshot: string }>('SELECT snapshot FROM reports')?.snapshot ?? '{}',
    ) as {
      chat: { playerId: string; text: string }[];
    };
    expect(snap.chat.map((c) => c.text)).toContain('Kip, your tent is in my way and I will flatten it.');
  });

  it('a care turn never reaches a report snapshot', async () => {
    const t = makeTown({
      busy: {},
      script: async (req) =>
        req.user.includes('no reason to go on')
          ? reply({ say: "I'm here.", intent: true })
          : reply({ say: 'Mm.', intent: false }),
    });
    const kip = t.join('Kip');
    const mo = t.join('Mo', 1.5);
    await wait(t, 5_000);
    await t.talk(kip, 'hello');
    await t.talk(mo, "There's no reason to go on.");
    expect(
      t.sql.one<{ n: number }>('SELECT COUNT(*) AS n FROM chat_log WHERE text LIKE ?', '%no reason%')?.n,
    ).toBe(0);
  });
});

describe('closing the talk box (talkLeave)', () => {
  it('a member who closes it leaves the group at once; the others see it', async () => {
    const t = makeTown({ busy: {}, script: echo });
    const kip = t.join('Kip');
    const mo = t.join('Mo', 1.5);
    await t.talk(kip, 'hello');
    await t.talk(mo, 'hi both');
    t.core.talkLeave(mo, HANK);
    expect(groupsTo(t.sent, kip).at(-1)?.members).toEqual([]);
    expect(host(t)).toBe(kip);
  });

  it('a host who closes it hands the talk on; one-to-one, the talk just ends', async () => {
    const t = makeTown({ busy: {}, script: echo });
    const kip = t.join('Kip');
    const mo = t.join('Mo', 1.5);
    await t.talk(kip, 'hello');
    await t.talk(mo, 'hi both');
    t.core.talkLeave(kip, HANK);
    expect(host(t)).toBe(mo);
    t.core.talkLeave(mo, HANK);
    expect(host(t)).toBeNull();
    expect(t.core.snapshot().npcs[0]?.pausedAt ?? null).toBeNull(); // back to its day
  });

  it('closing a box you are not in changes nothing', async () => {
    const t = makeTown({ busy: {}, script: echo });
    const kip = t.join('Kip');
    const far = t.join('Far', 2);
    await t.talk(kip, 'hello');
    t.core.talkLeave(far, HANK);
    t.core.talkLeave(kip, 'nobody');
    expect(host(t)).toBe(kip);
  });
});
