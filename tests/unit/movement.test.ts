import { describe, expect, it } from 'vitest';
import { checkMove } from '../../src/sim/movement.ts';
import { WORLD } from '../../shared/world.ts';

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
  it('keeps players inside the world', () => {
    const v = checkMove(at(WORLD.halfWidth - 0.2, 0), { x: WORLD.halfWidth + 0.5, y: 0, z: 0, rotY: 0 }, 100);
    expect(v.corrected).toBe(true);
    expect(v.pose.x).toBe(WORLD.halfWidth);
  });
});
