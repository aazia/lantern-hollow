import { describe, expect, it } from 'vitest';
import { checkMove } from '../../src/sim/movement.ts';
import { WORLD } from '../../shared/world.ts';
import { COLLIDERS, PLAYER_RADIUS } from '../../shared/colliders.ts';
import { CORRIDOR, riverX } from '../../src/core/terrain.ts';
import { pushOut } from '../../src/core/collide.ts';

const world = { colliders: COLLIDERS, radius: PLAYER_RADIUS };

const at = (x: number, z: number, atMs = 0) => ({ x, y: 0, z, rotY: 0, atMs });

describe('movement sanity check', () => {
  it('accepts normal walking', () => {
    const v = checkMove(at(0, 0), { x: 0.5, y: 0, z: 0.3, rotY: 1 }, 100);
    expect(v.corrected).toBe(false);
    expect(v.pose).toMatchObject({ x: 0.5, z: 0.3, rotY: 1 });
  });
  it('pulls back a teleport', () => {
    const v = checkMove(at(0, 0), { x: 80, y: 0, z: 0, rotY: 0 }, 100);
    expect(v.corrected).toBe(true);
    expect(v.pose.x).toBeLessThan(WORLD.maxSpeed * 0.1 + 2);
  });
  it('a long pause is not permission to teleport', () => {
    const v = checkMove(at(0, 0), { x: 100, y: 0, z: 0, rotY: 0 }, 60_000);
    expect(v.corrected).toBe(true);
    expect(v.pose.x).toBeLessThanOrEqual(WORLD.maxSpeed + 1.5);
  });
  it('keeps players inside the river corridor', () => {
    const edge = riverX(0) + CORRIDOR;
    const v = checkMove(at(edge - 0.2, 0), { x: edge + 0.5, y: 0, z: 0, rotY: 0 }, 100);
    expect(v.corrected).toBe(true);
    expect(v.pose.x).toBeCloseTo(edge, 6);
  });
  it('pushes a body out of a tree, the way the game does', () => {
    const c = COLLIDERS.find((k) => k.kind === 'circle');
    if (c?.kind !== 'circle') throw new Error('no circle collider');
    const v = checkMove(at(c.x + c.r + 1, c.z), { x: c.x + c.r * 0.5, y: 0, z: c.z, rotY: 0 }, 300, world);
    expect(v.corrected).toBe(true);
    expect(Math.hypot(v.pose.x - c.x, v.pose.z - c.z)).toBeGreaterThanOrEqual(c.r + PLAYER_RADIUS - 1e-6);
  });
  it('a pose the game already pushed out stands as sent: no snapping for float noise', () => {
    const c = COLLIDERS.find((k) => k.kind === 'circle');
    if (c?.kind !== 'circle') throw new Error('no circle collider');
    const o = { x: c.x + c.r * 0.5, z: c.z + 0.01 };
    pushOut(o, PLAYER_RADIUS, COLLIDERS); // what the client sends
    const v = checkMove(at(o.x + 0.3, o.z), { x: o.x, y: 0, z: o.z, rotY: 0 }, 100, world);
    expect(v.corrected).toBe(false);
    expect(v.pose).toMatchObject({ x: o.x, z: o.z });
  });
});

describe('height bands on the server (a bridge rail)', () => {
  // A rail post at the river with a band at deck height (feet 1.5–4 m): the deck is stopped, the river under it isn't.
  const rail = { kind: 'circle' as const, x: riverX(0), z: 0, r: 0.6, y0: 1.5, y1: 4 };
  const banded = { colliders: [rail], radius: PLAYER_RADIUS };
  const into = (y: number) =>
    checkMove(
      { x: rail.x + 1.5, y, z: 0, rotY: 0, atMs: 0 },
      { x: rail.x + 0.3, y, z: 0, rotY: 0 },
      400,
      banded,
    );
  it('walking into it on the deck is blocked', () => {
    const v = into(2);
    expect(v.corrected).toBe(true);
    expect(Math.hypot(v.pose.x - rail.x, v.pose.z - rail.z)).toBeGreaterThanOrEqual(
      rail.r + PLAYER_RADIUS - 1e-6,
    );
  });
  it('swimming under it is allowed, as is passing above it', () => {
    expect(into(-1).corrected).toBe(false);
    expect(into(6).corrected).toBe(false);
  });
});
