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
  const base = { now: 100_000, lastActivity: 100_000, turnInFlight: false };
  it('only minutes of real silence end it, never before', () => {
    expect(shouldWrapUp({ ...base, now: base.lastActivity + CONVERSATION.idleMs - 1 })).toBeNull();
    expect(shouldWrapUp({ ...base, now: base.lastActivity + CONVERSATION.idleMs })).toBe('idle');
    expect(CONVERSATION.idleMs).toBeGreaterThanOrEqual(180_000); // Azia: a thoughtful reply takes time to type
  });
  it('never while a reply is being written', () => {
    expect(shouldWrapUp({ ...base, now: base.now + 10 * 60_000, turnInFlight: true })).toBeNull();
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

    await wait(t, CONVERSATION.idleMs + 10_000); // minutes of silence: goodbye, then walking again
    expect(t.core.snapshot().npcs[0]?.pausedAt).toBeNull();
    // resumed from the same spot, not teleported ahead along the route (a few seconds' walk; a leg round trees is
    // longer, so a little quicker, src/sim/paths.ts)
    const after = t.core.npcPose();
    expect(Math.hypot(after.x - stopped.x, after.z - stopped.z)).toBeLessThan(10);
  });

  const IDLE = CONVERSATION.idleMs;

  it('after minutes of real silence it says one goodbye (AI-written) and the conversation is over', async () => {
    const t = makeTown({
      busy: notBusy,
      script: async (req) =>
        req.user.includes('said nothing for a few minutes')
          ? reply({ say: "Let's pick this up another time, Kip.", intent: false })
          : reply({ say: 'Mm, yes. What brought you out tonight?', intent: false }),
    });
    const kip = t.join('Kip');
    await t.talk(kip, 'Nice night');
    await wait(t, IDLE - 10_000);
    expect(byes(t.sent)).toHaveLength(0);
    await wait(t, 20_000);
    expect(byes(t.sent)).toHaveLength(1);
    expect(byes(t.sent)[0]?.text).toBe("Let's pick this up another time, Kip.");
    expect(t.core.resident().conv.with(t.clock.now())).toBeNull();
    await wait(t, 30_000);
    expect(byes(t.sent)).toHaveLength(1);
  });

  it('saying something restarts the silence clock', async () => {
    const t = makeTown({ script: ok, busy: notBusy });
    const kip = t.join('Kip');
    await t.talk(kip, 'Nice night');
    await wait(t, IDLE - 10_000);
    await t.talk(kip, 'Still here');
    await wait(t, IDLE - 10_000);
    expect(byes(t.sent)).toHaveLength(0);
    await wait(t, 20_000);
    expect(byes(t.sent)).toHaveLength(1);
  });

  it('typing keeps the conversation open, however long the reply takes to write (Azia)', async () => {
    const t = makeTown({ script: ok, busy: notBusy });
    const kip = t.join('Kip');
    await t.talk(kip, 'Nice night');
    for (let i = 0; i < 10; i++) {
      await wait(t, IDLE - 30_000); // a very slow typist: nothing sent for minutes, but still typing
      t.core.typing(kip, FIRST_NPC.id);
    }
    expect(byes(t.sent)).toHaveLength(0);
    expect(t.core.resident().conv.with(t.clock.now())).toBe(kip);
    await t.talk(kip, 'Sorry, that took a while to put into words.');
    expect(t.core.resident().conv.with(t.clock.now())).toBe(kip);
  });

  it("typing to an NPC you aren't talking with changes nothing", () => {
    const t = makeTown({ script: ok, busy: notBusy });
    const kip = t.join('Kip');
    t.core.typing(kip, FIRST_NPC.id);
    t.core.typing(kip, 'nobody');
    expect(t.core.resident().conv.with(t.clock.now())).toBeNull();
  });

  it('typing a first line to a walking NPC holds it in place, facing you, so a 15 s line still reaches it', async () => {
    const t = makeTown({ script: ok, busy: notBusy });
    const kip = t.join('Kip');
    const start = t.core.npcPose();
    t.core.typing(kip, FIRST_NPC.id);
    expect(t.core.snapshot().npcs[0]?.pausedAt).not.toBeNull(); // stopped at once
    expect(t.core.resident().conv.with(t.clock.now())).toBeNull(); // not claimed: others may still talk to it
    for (let i = 0; i < 3; i++) {
      await wait(t, 5_000);
      t.core.typing(kip, FIRST_NPC.id);
    }
    const held = t.core.npcPose();
    expect([held.x, held.z]).toEqual([start.x, start.z]);
    const me = t.core.snapshot().players[0]!;
    expect(held.rotY).toBeCloseTo(Math.atan2(me.x - held.x, me.z - held.z));
    const id = await t.talk(kip, 'Took me a while to find the words, but: what are you carrying?');
    expect(t.sent.some((s) => s.m.type === 'error' && s.m.code === 'too_far')).toBe(false);
    expect(t.said(id)[0]?.fallback).toBe(false);
  });

  it('a typing hold lets go 20 s after the last keystroke, and the route picks up where it stopped', async () => {
    const t = makeTown({ script: ok, busy: notBusy });
    const kip = t.join('Kip');
    t.sql.run("INSERT OR REPLACE INTO meta (key, value) VALUES (?, '0')", `welcomed:${kip}`); // no welcome walk
    // Without anyone typing, it walks on (so the hold above is what kept it there).
    const a = t.core.npcPose();
    await wait(t, 10_000);
    const b = t.core.npcPose();
    expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeGreaterThan(0.5);
    t.core.typing(kip, FIRST_NPC.id);
    await wait(t, CONVERSATION.typingHoldMs - 5_000);
    expect(t.core.snapshot().npcs[0]?.pausedAt).not.toBeNull();
    await wait(t, 10_000);
    expect(t.core.snapshot().npcs[0]?.pausedAt).toBeNull();
    const c = t.core.npcPose();
    expect(Math.hypot(c.x - b.x, c.z - b.z)).toBeLessThan(3); // resumed from the same spot, not teleported ahead
  });

  it('typing from further than talk range holds nothing', async () => {
    const t = makeTown({ script: ok, busy: notBusy });
    const kip = t.join('Kip', 10);
    t.core.typing(kip, FIRST_NPC.id);
    expect(t.core.snapshot().npcs[0]?.pausedAt).toBeNull();
  });

  it('when busy it may mention it, but it stays and talks: being busy never ends a conversation', async () => {
    const t = makeTown({ script: ok, busy: { dawn: 'x', day: 'checking snares', dusk: 'x', night: 'x' } });
    const kip = t.join('Kip');
    for (let i = 0; i < 6; i++) {
      await t.talk(kip, `Tell me more, part ${i}`);
      await wait(t, 30_000);
    }
    expect(t.calls[0]?.user).toContain('middle of something (checking snares)');
    expect(t.calls[0]?.user).not.toMatch(/wrap/i);
    expect(byes(t.sent)).toHaveLength(0);
    expect(t.core.resident().conv.with(t.clock.now())).toBe(kip);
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
    await wait(t, IDLE + 10_000);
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
