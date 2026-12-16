// NPCs stay put while talking and end conversations themselves (npcs.md §5.5g).
import { describe, expect, it } from 'vitest';
import type { ServerMessage } from '../../shared/messages.ts';
import { CONVERSATION, shouldWrapUp } from '../../src/sim/conversation.ts';
import { linesFor } from '../../src/sim/npcTurn.ts';
import { FIRST_NPC } from '../../src/sim/cast.ts';

const LINES = linesFor(FIRST_NPC);
import { TransportError } from '../../server/llm/types.ts';
import { makeTown, reply } from './harness.ts';

const notBusy = {};
const ok = async () => reply({ say: 'The lamps drink moonlight, mostly.', intent: false });
const byes = (sent: { m: ServerMessage }[]) =>
  sent
    .map((s) => s.m)
    .filter(
      (m): m is Extract<ServerMessage, { type: 'npcSay' }> =>
        m.type === 'npcSay' && m.replyTo.startsWith('bye:'),
    );

/** Advance the clock and run ticks (5 s each) plus due jobs. */
async function wait(t: ReturnType<typeof makeTown>, ms: number) {
  for (let left = ms; left > 0; left -= 5_000) {
    t.clock.advance(Math.min(5_000, left));
    t.core.tick();
    await t.core.jobs.runDue();
  }
}

describe('shouldWrapUp', () => {
  const base = { now: 100_000, lastActivity: 100_000, exchanges: 0, busy: false, turnInFlight: false };
  it('a 20 s lull, not before', () => {
    expect(shouldWrapUp({ ...base, now: base.lastActivity + CONVERSATION.lullMs - 1 })).toBeNull();
    expect(shouldWrapUp({ ...base, now: base.lastActivity + CONVERSATION.lullMs })).toBe('lull');
  });
  it('busy: after a couple of exchanges, once the reply has been read', () => {
    expect(shouldWrapUp({ ...base, busy: true, exchanges: 2, now: base.now + 1000 })).toBeNull();
    expect(shouldWrapUp({ ...base, busy: true, exchanges: 2, now: base.now + 4000 })).toBe('busy');
    expect(shouldWrapUp({ ...base, busy: true, exchanges: 1, now: base.now + 4000 })).toBeNull();
  });
  it('never while a reply is being written', () => {
    expect(shouldWrapUp({ ...base, now: base.now + 60_000, turnInFlight: true })).toBeNull();
  });
});

describe('the NPC holds a conversation', () => {
  it('stops walking and faces you while you talk, then picks the route up where it left off', async () => {
    const t = makeTown({ script: ok, busy: notBusy });
    const kip = t.join('Kip');
    await t.talk(kip, 'Hello there');
    const stopped = t.core.npcPose();
    t.clock.advance(8_000);
    t.core.tick();
    const still = t.core.npcPose();
    expect([still.x, still.z]).toEqual([stopped.x, stopped.z]);
    const me = t.core.snapshot().players[0]!;
    expect(still.rotY).toBeCloseTo(Math.atan2(me.x - still.x, me.z - still.z));
    expect(t.core.snapshot().npcs[0]?.pausedAt).not.toBeNull();

    await wait(t, 25_000); // lull: goodbye, then walking again
    expect(t.core.snapshot().npcs[0]?.pausedAt).toBeNull();
    // resumed from the same spot, not teleported ahead along the route
    const after = t.core.npcPose();
    expect(Math.hypot(after.x - stopped.x, after.z - stopped.z)).toBeLessThan(6);
  });

  it('after a 20 s lull it says one goodbye (AI-written) and the conversation is over', async () => {
    const t = makeTown({
      busy: notBusy,
      script: async (req) =>
        req.user.includes('gone quiet')
          ? reply({ say: 'Well, the river calls. Goodnight, Kip.', intent: false })
          : reply({ say: 'Mm, yes.', intent: false }),
    });
    const kip = t.join('Kip');
    await t.talk(kip, 'Nice night');
    await wait(t, 15_000);
    expect(byes(t.sent)).toHaveLength(0);
    await wait(t, 10_000);
    expect(byes(t.sent)).toHaveLength(1);
    expect(byes(t.sent)[0]?.text).toBe('Well, the river calls. Goodnight, Kip.');
    expect(t.core.resident().conv.with(t.clock.now())).toBeNull();
    await wait(t, 30_000);
    expect(byes(t.sent)).toHaveLength(1);
  });

  it('saying something at 15 s resets the lull', async () => {
    const t = makeTown({ script: ok, busy: notBusy });
    const kip = t.join('Kip');
    await t.talk(kip, 'Nice night');
    await wait(t, 15_000);
    await t.talk(kip, 'Still here');
    await wait(t, 15_000);
    expect(byes(t.sent)).toHaveLength(0);
    await wait(t, 10_000);
    expect(byes(t.sent)).toHaveLength(1);
  });

  it('when busy it says so and wraps up after a couple of exchanges', async () => {
    const t = makeTown({ script: ok, busy: { dawn: 'x', day: 'mending a wick', dusk: 'x', night: 'x' } });
    const kip = t.join('Kip');
    await t.talk(kip, 'Hi!');
    expect(t.calls[0]?.user).toContain('You are busy right now: mending a wick');
    await wait(t, 5_000);
    expect(byes(t.sent)).toHaveLength(0);
    await t.talk(kip, 'What are you doing?');
    await wait(t, 5_000);
    expect(byes(t.sent)).toHaveLength(1);
    expect(t.calls.at(-1)?.user).toContain('get back to what you were doing');
  });

  it('AI down: a pre-written goodbye', async () => {
    let n = 0;
    const t = makeTown({
      busy: notBusy,
      script: async () => {
        if (n++ === 0) return reply({ say: 'Mm.', intent: false });
        throw new TransportError('down', 'server');
      },
    });
    await t.talk(t.join('Kip'), 'Hello');
    await wait(t, 25_000);
    expect(LINES.bye).toContain(byes(t.sent)[0]?.text);
  });

  it('walking away ends it quietly', async () => {
    const t = makeTown({ script: ok, busy: notBusy });
    const kip = t.join('Kip');
    await t.talk(kip, 'Hello');
    const n = t.core.npcPose();
    for (let d = 2; d <= 10; d += 2) {
      t.clock.advance(300);
      t.core.move(kip, { type: 'move', v: 1, msgId: `w${d}`, seqAck: 0, x: n.x + d, y: 0, z: n.z, rotY: 0 });
    }
    await wait(t, 5_000);
    expect(t.core.resident().conv.with(t.clock.now())).toBeNull();
    expect(byes(t.sent)).toHaveLength(0);
    expect(t.core.snapshot().npcs[0]?.pausedAt).toBeNull();
  });

  it('leaving the game ends it and the NPC walks on', async () => {
    const t = makeTown({ script: ok, busy: notBusy });
    const kip = t.join('Kip');
    await t.talk(kip, 'Hello');
    t.online.delete(kip);
    t.core.leave(kip);
    expect(t.core.snapshot().npcs[0]?.pausedAt).toBeNull();
  });
});
