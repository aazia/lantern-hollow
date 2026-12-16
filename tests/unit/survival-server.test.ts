// Survival on the server (survival.md §16.2–16.7): the bag and hunger stored per player, eating through backend2's
// rules, and Hank's welcome knife: given in code, once ever, never near a wellbeing care turn (§16.10).
import { describe, expect, it } from 'vitest';
import type { ServerMessage } from '../../shared/messages.ts';
import type { TransportRequest } from '../../server/llm/types.ts';
import { makeTown, reply } from './harness.ts';
import { WELCOME_GIFTS } from '../../src/sim/gifts.ts';

const HOUR = 3_600_000;
type Of<T extends ServerMessage['type']> = Extract<ServerMessage, { type: T }>;

function town(calls: TransportRequest[] = []) {
  const t = makeTown({
    busy: {},
    script: async (req) => {
      calls.push(req);
      return reply({ say: 'Here. Yours now. Want to learn to use it on a puffhopper?', intent: false });
    },
  });
  const to = <T extends ServerMessage['type']>(playerId: string, type: T) =>
    t.sent.filter((s) => s.to === playerId && s.m.type === type).map((s) => s.m as Of<T>);
  /** A new settler, out of the NPC's range (so walking up is an encounter). */
  const arrive = (name: string) => {
    const n = t.core.npcPose();
    return t.joinAt(name, { x: n.x + 11, z: n.z });
  };
  return { ...t, to, arrive };
}

const glowcaps = (t: ReturnType<typeof town>, playerId: string, qty: number) => {
  const p = t.core.survival.get(playerId);
  t.core.survival.save(
    playerId,
    { ...p, bag: { ...p.bag, items: [{ item: 'glowcap', qty, madeAt: t.clock.now() }] } },
    t.clock.now(),
  );
};

describe('survival state on the server', () => {
  it('a new settler gets a tent kit and a full stomach, sent on arrival', () => {
    const t = town();
    const kip = t.arrive('Kip');
    expect(t.to(kip, 'inventory').at(-1)?.items).toEqual([{ item: 'tent-kit', qty: 1 }]);
    expect(t.to(kip, 'needs').at(-1)).toMatchObject({ stomach: 'fed' });
  });

  it('coming back catches up on the time away (hunger fell) and says how long it was', () => {
    const t = town();
    const kip = t.arrive('Kip');
    const full = t.core.survival.get(kip).needs.hunger;
    t.core.leave(kip);
    t.clock.advance(20 * HOUR);
    const again = t.arrive('Kip');
    expect(again).toBe(kip);
    expect(t.core.survival.get(kip).needs.hunger).toBeLessThan(full);
    expect(t.to(kip, 'survival').at(-1)?.awayMs).toBe(20 * HOUR);
  });

  it('eating goes through the rules: the bag and hunger change; a retried message does not eat twice', () => {
    const t = town();
    const kip = t.arrive('Kip');
    t.clock.advance(6 * HOUR);
    glowcaps(t, kip, 3);
    const before = t.core.survival.get(kip).needs.hunger;
    const eat = {
      type: 'act' as const,
      v: 1,
      msgId: 'eat-0001',
      seqAck: 0,
      action: { type: 'eat' as const, slot: 0 },
    };
    t.core.act(kip, eat);
    t.core.act(kip, eat);
    const after = t.core.survival.get(kip);
    expect(after.bag.items[0]?.qty).toBe(2);
    expect(after.needs.hunger).toBeGreaterThan(before - 1);
    const answers = t.to(kip, 'survival').filter((m) => m.replyTo === 'eat-0001');
    expect(answers.map((m) => m.events.length)).toEqual([1, 0]); // the retry is answered, with nothing new
    expect(answers[0]?.events[0]).toMatchObject({ kind: 'ate', item: 'glowcap' });
  });

  it('refusals come back with a reason: nothing in that slot; no tent yet for the pantry', () => {
    const t = town();
    const kip = t.arrive('Kip');
    t.core.act(kip, { type: 'act', v: 1, msgId: 'eat-0002', seqAck: 0, action: { type: 'eat', slot: 4 } });
    t.core.act(kip, {
      type: 'act',
      v: 1,
      msgId: 'pantry-01',
      seqAck: 0,
      action: { type: 'pantryPut', slot: 0, qty: 1 },
    });
    const errs = t.to(kip, 'error');
    expect(errs.map((e) => [e.code, e.replyTo])).toEqual([
      ['act_refused', 'eat-0002'],
      ['act_refused', 'pantry-01'],
    ]);
    expect(errs[1]?.reason).toBe('not at your tent');
  });

  it('online, hunger falls with the ticks and the band is sent when it changes (no death yet)', () => {
    const t = town();
    const kip = t.arrive('Kip');
    const sentBefore = t.to(kip, 'needs').length;
    for (let i = 0; i < 12 * 6; i++) {
      t.clock.advance(10 * 60_000);
      t.core.tick();
    }
    const bands = t
      .to(kip, 'needs')
      .slice(sentBefore)
      .map((m) => m.stomach);
    expect(bands.length).toBeGreaterThan(0);
    expect(bands[0]).not.toBe('fed');
    expect(new Set(bands).size).toBe(bands.length); // only on change
  });
});

describe("Hank's welcome knife", () => {
  it('a newcomer walking up gets the knife once, in the same opener that says so, and never again', async () => {
    const calls: TransportRequest[] = [];
    const t = town(calls);
    const kip = t.arrive('Kip');
    expect(await t.walkUp(kip)).toBe(true);
    expect(calls.at(-1)?.user).toContain('you are handing them a knife');
    expect(t.core.survival.carries(kip, 'knife')).toBe(1);
    expect(t.to(kip, 'survival').at(-1)).toMatchObject({
      from: 'hank',
      events: [{ kind: 'gift', item: 'knife' }],
    });
    expect(
      t
        .to(kip, 'inventory')
        .at(-1)
        ?.items.some((s) => s.item === 'knife'),
    ).toBe(true);

    // Lost it, came back later: still once ever.
    const p = t.core.survival.get(kip);
    t.core.survival.save(kip, { ...p, bag: { ...p.bag, items: [] } }, t.clock.now());
    t.core.leave(kip);
    t.clock.advance(2 * HOUR);
    t.arrive('Kip');
    await t.walkUp(kip);
    expect(t.core.survival.carries(kip, 'knife')).toBe(0);
    expect(calls.filter((c) => c.user.includes('handing them a knife'))).toHaveLength(1);
  });

  it('a settler who already has a knife is not given another', async () => {
    const calls: TransportRequest[] = [];
    const t = town(calls);
    const mo = t.arrive('Mo');
    const p = t.core.survival.get(mo);
    t.core.survival.save(mo, { ...p, bag: { ...p.bag, items: [{ item: 'knife', qty: 1 }] } }, t.clock.now());
    await t.walkUp(mo);
    expect(t.core.survival.carries(mo, 'knife')).toBe(1);
    expect(calls.some((c) => c.user.includes('handing them a knife'))).toBe(false);
  });

  it('wellbeing guard: not within 24 h of a care turn (no knife, no knife line); afterwards it comes', async () => {
    const calls: TransportRequest[] = [];
    const t = town(calls);
    const kip = t.arrive('Kip');
    t.sql.run(
      `INSERT INTO wellbeing_alerts (id, at, player_id, player_name, npc_id, text, context, source)
       VALUES ('al-1', ?, ?, 'Kip', 'hank', '(test)', '[]', 'model')`,
      t.clock.now(),
      kip,
    );
    await t.walkUp(kip);
    expect(t.core.survival.carries(kip, 'knife')).toBe(0);
    expect(calls.some((c) => c.user.includes('handing them a knife'))).toBe(false);

    t.core.leave(kip);
    t.clock.advance(WELCOME_GIFTS.afterCareMs + HOUR);
    t.arrive('Kip');
    await t.walkUp(kip);
    expect(t.core.survival.carries(kip, 'knife')).toBe(1);
  });

  it('when the AI is down, the plain fallback line still says what happened', async () => {
    const t = makeTown({ busy: {}, script: async () => Promise.reject(new Error('down')) });
    const n = t.core.npcPose();
    const kip = t.joinAt('Kip', { x: n.x + 11, z: n.z });
    await t.walkUp(kip);
    expect(t.openers().at(-1)?.text).toMatch(/knife, yours now/);
    expect(t.core.survival.carries(kip, 'knife')).toBe(1);
  });
});
