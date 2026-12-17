// NPC errands on the server (chess; backend1's matching calls these): the nearest free NPC, the walk to a seat in
// the snapshot, arriving, release and the walk home with the route picking up again, restarts, no openers mid-errand,
// and the bedside winning over a chess game. Whole towns (two for the restart): the longer timeout, as director-town.
import { describe, expect, it } from 'vitest';
import type { ServerMessage } from '../../shared/messages.ts';
import { FIRST_NPC } from '../../src/sim/cast.ts';
import { SIM_CONFIG } from '../../src/sim/config.ts';
import { makeTown, reply } from './harness.ts';

type Of<T extends ServerMessage['type']> = Extract<ServerMessage, { type: T }>;
const DAY = 86_400_000;

function town(opts: Parameters<typeof makeTown>[0] = {}) {
  const t = makeTown({ busy: {}, script: async () => reply({ say: 'Mm.', intent: false }), ...opts });
  const lastSnap = () =>
    t.sent
      .filter((s) => s.m.type === 'snap')
      .map((s) => s.m as Of<'snap'>)
      .at(-1);
  const npcIn = (snap: Of<'snap'> | undefined, id: string) => snap?.npcs?.find((n) => n.id === id);
  /** Run ticks until `ms` has passed. */
  const run = (ms: number) => {
    for (let left = ms; left > 0; left -= 1000) {
      t.clock.advance(Math.min(1000, left));
      t.core.tick();
    }
  };
  return { ...t, lastSnap, npcIn, run };
}

/** A seat 12 m from where Hank is now, facing a board 1 m further on. */
const seatNear = (p: { x: number; z: number }) => ({
  seat: { x: p.x + 12, z: p.z },
  board: { x: p.x + 13, z: p.z },
});

describe('finding an NPC', { timeout: 30_000 }, () => {
  it('the nearest free one, with an ETA; skips the caller’s leases, NPCs in a talk, and NPCs on an errand', async () => {
    const t = town();
    const h = t.core.npcPose('hank');
    const near = t.core.nearestFreeNpc(h);
    expect(near).toMatchObject({ npcId: 'hank', distM: 0 });
    expect(near!.etaMs).toBe(0);
    expect(t.core.nearestFreeNpc(h, new Set(['hank']))?.npcId).not.toBe('hank');
    const kip = t.join('Kip');
    await t.talk(kip, 'Evening, Hank.');
    expect(t.core.nearestFreeNpc(h)?.npcId).not.toBe('hank');
    t.core.leave(kip);
    const inTown = [...t.core.residents.values()].map((r) => r.npc);
    const other = inTown.find((c) => c.id !== 'hank')!.id;
    const { seat, board } = seatNear(t.core.npcPose(other));
    t.core.sendNpc(other, seat, board);
    const all = new Set(inTown.map((c) => c.id).filter((id) => id !== other));
    expect(t.core.nearestFreeNpc(h, all)).toBeNull();
  });
});

describe('the walk to a board', { timeout: 30_000 }, () => {
  it('pauses the route, walks there in the snapshot, sits facing the board, and is told by a fresh snap', () => {
    const t = town();
    t.join('Kip'); // someone online, so snaps go out
    const { seat, board } = seatNear(t.core.npcPose('hank'));
    const { arriveAt } = t.core.sendNpc('hank', seat, board);
    expect(arriveAt).toBeGreaterThan(t.clock.now());
    const out = t.npcIn(t.lastSnap(), 'hank')!;
    expect(out.pausedAt).not.toBeNull();
    expect(out.errand).toMatchObject({ startedAt: t.clock.now(), speedMps: 1.8 });
    expect(out.errand!.seat).toEqual({ x: seat.x, z: seat.z, rotY: Math.PI / 2 }); // board at +x
    expect(t.core.errandOf('hank')?.state).toBe('walking');
    expect(t.core.npcArrived('hank')).toBe(false);
    // Asking again on the way (a restart re-asks): nothing changes.
    expect(t.core.sendNpc('hank', seat, board)).toEqual({ arriveAt });
    const snaps = t.sent.filter((s) => s.m.type === 'snap').length;
    t.run(arriveAt - t.clock.now() + 1000);
    expect(t.core.npcArrived('hank')).toBe(true);
    expect(t.core.errandOf('hank')?.state).toBe('seated');
    expect(t.core.npcPose('hank')).toMatchObject({ x: seat.x, z: seat.z, rotY: Math.PI / 2 });
    expect(t.sent.filter((s) => s.m.type === 'snap').length).toBeGreaterThan(snaps);
    // Seated: still, however long.
    t.run(30_000);
    expect(t.core.npcPose('hank')).toMatchObject({ x: seat.x, z: seat.z });
  });

  it('release: walks home to where its route paused, then the route walks on; releasing twice is fine', () => {
    const t = town();
    t.join('Kip');
    const before = t.core.npcPose('hank');
    const { seat, board } = seatNear(before);
    t.run(t.core.sendNpc('hank', seat, board).arriveAt - t.clock.now() + 1000);
    t.core.releaseNpc('hank');
    t.core.releaseNpc('hank');
    expect(t.core.errandOf('hank')?.state).toBe('home');
    expect(t.npcIn(t.lastSnap(), 'hank')!.errand?.seat).toBeUndefined();
    // However long the way home is (it goes round Hank's motorhome since #448), then the next tick.
    t.run(t.core.errandOf('hank')!.arriveAt - t.clock.now() + SIM_CONFIG.tickMs + 1000);
    expect(t.core.errandOf('hank')).toBeUndefined();
    const snap = t.npcIn(t.lastSnap(), 'hank')!;
    expect(snap.errand).toBeUndefined();
    expect(snap.pausedAt).toBeNull();
    // Back on its route, from the point it left.
    const at = t.core.npcPose('hank');
    expect(Math.hypot(at.x - before.x, at.z - before.z)).toBeLessThan(25);
  });

  it('survives a restart mid-walk: same pose, same arrival, and re-asking changes nothing', () => {
    const t = town();
    const { seat, board } = seatNear(t.core.npcPose('hank'));
    const { arriveAt } = t.core.sendNpc('hank', seat, board);
    t.clock.advance(2000);
    const pose = t.core.npcPose('hank');
    const again = makeTown({ busy: {}, sql: t.sql, start: t.clock.now() });
    expect(again.core.npcPose('hank')).toEqual(pose);
    expect(again.core.sendNpc('hank', seat, board)).toEqual({ arriveAt });
  });

  it('control: without an errand, Hank does come over (his knife)', async () => {
    const t = town();
    const kip = t.join('Kip', 12);
    expect(await t.walkUp(kip, 10)).toBe(true);
  });

  it('an NPC at a board doesn’t come over to greet anyone (no opener, not even Hank’s knife)', async () => {
    const t = town();
    const { seat, board } = seatNear(t.core.npcPose('hank'));
    t.run(t.core.sendNpc('hank', seat, board).arriveAt - t.clock.now() + 1000);
    const kip = t.join('Kip', 12);
    expect(await t.walkUp(kip, 10)).toBe(false);
    expect(t.openers()).toEqual([]);
    expect(FIRST_NPC.id).toBe('hank');
  });
});

describe('bedside wins over chess (PM)', { timeout: 30_000 }, () => {
  it('a settler near death is visited even if every NPC is at a board; the visitor’s errand ends, the rest go on', () => {
    const t = town();
    const kip = t.joinAt('Kip', { x: 30, z: 20 });
    t.core.leave(kip);
    t.online.delete(kip);
    const inTown = [...t.core.residents.values()].map((r) => r.npc);
    for (const c of inTown) {
      const { seat, board } = seatNear(t.core.npcPose(c.id));
      t.core.sendNpc(c.id, seat, board);
    }
    t.clock.advance(5 * DAY);
    t.sent.length = 0;
    t.joinAt('Kip', { x: 30, z: 20 });
    const visit = t.sent.find((s) => s.to === kip && s.m.type === 'bedside')?.m as Of<'bedside'> | undefined;
    expect(visit, 'someone came to the bedside').toBeDefined();
    expect(t.core.errandOf(visit!.npcId)).toBeUndefined();
    const others = inTown.filter((c) => c.id !== visit!.npcId);
    for (const c of others) expect(t.core.errandOf(c.id)).toBeDefined();
  });
});
