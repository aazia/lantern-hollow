// NPC errands, the pure rules (src/sim/errand.ts): a walk around trees at a brisk pace, then sitting at a seat
// facing the board (the NPC convention: rotY = atan2(dx, dz)), then a walk home.
import { describe, expect, it } from 'vitest';
import {
  errandPose,
  errandState,
  etaMs,
  planPath,
  setOut,
  walkMs,
  wireErrand,
  wireErrandPose,
} from '../../src/sim/errand.ts';
import { NpcState } from '../../shared/messages.ts';
import type { Collider } from '../../src/core/collide.ts';

const T = 1_000_000;
const base = {
  npcId: 'hank',
  kind: 'seat' as const,
  leg: 'out' as const,
  speedMps: 2,
  seat: { x: 20, z: 0 },
  face: { x: 20, z: 1 },
  pausedRoute: true,
};

describe('the walk', () => {
  it('straight when clear: arrives after distance / speed', () => {
    const e = setOut(base, { x: 0, z: 0 }, base.seat, [], T);
    expect(e.path).toEqual([
      { x: 0, z: 0 },
      { x: 20, z: 0 },
    ]);
    expect(e.arriveAt).toBe(T + 10_000);
    expect(errandPose(e, T + 5_000)).toMatchObject({ x: 10, z: 0 });
    expect(errandPose(e, T + 5_000).rotY).toBeCloseTo(Math.PI / 2); // walking toward +x
    expect(errandState(e, T + 5_000)).toBe('walking');
  });

  it('around a tree in the way, never through it', () => {
    const tree: Collider = { kind: 'circle', x: 10, z: 0, r: 2 };
    const path = planPath({ x: 0, z: 0 }, { x: 20, z: 0 }, [tree]);
    expect(path.length).toBeGreaterThan(2);
    const e = setOut(base, { x: 0, z: 0 }, base.seat, [tree], T);
    for (let t = T; t <= e.arriveAt; t += 250) {
      const p = errandPose(e, t);
      expect(Math.hypot(p.x - 10, p.z)).toBeGreaterThan(2);
    }
    expect(walkMs(path, 2)).toBeGreaterThan(10_000);
    expect(etaMs({ x: 0, z: 0 }, { x: 20, z: 0 }, [tree], 2)).toBe(walkMs(path, 2));
  });

  it('seated at the seat facing the board once there; home ends at the last point', () => {
    const e = setOut(base, { x: 0, z: 0 }, base.seat, [], T);
    expect(errandState(e, e.arriveAt)).toBe('seated');
    expect(errandPose(e, e.arriveAt + 60_000)).toEqual({ x: 20, y: 0, z: 0, rotY: 0 }); // board at +z: rotY 0
    const home = setOut({ ...base, leg: 'home' }, base.seat, { x: 0, z: 0 }, [], e.arriveAt);
    expect(errandState(home, home.arriveAt + 1)).toBe('home');
    expect(errandPose(home, home.arriveAt + 1)).toMatchObject({ x: 0, z: 0 });
  });

  it('already there: no walk', () => {
    const e = setOut(base, base.seat, base.seat, [], T);
    expect(e.arriveAt).toBe(T);
    expect(errandState(e, T)).toBe('seated');
  });
});

describe('one walker for server and clients', () => {
  it('wireErrandPose on what NpcState carries gives the server’s pose at every moment, out and home', () => {
    const tree: Collider = { kind: 'circle', x: 10, z: 0, r: 2 };
    const out = setOut(base, { x: 0, z: 0 }, base.seat, [tree], T);
    const home = setOut({ ...base, leg: 'home' }, base.seat, { x: 0, z: 0 }, [tree], out.arriveAt + 5000);
    for (const e of [out, home]) {
      // Through the wire schema, as a client receives it.
      const w = NpcState.shape.errand.parse(JSON.parse(JSON.stringify(wireErrand(e))));
      for (let t = e.startedAt - 1000; t <= e.arriveAt + 5000; t += 137)
        expect(wireErrandPose(w!, t)).toEqual(errandPose(e, t));
    }
    expect(wireErrand(home).seat).toBeUndefined();
  });
});
