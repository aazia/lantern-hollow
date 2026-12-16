// Solid tents (src/core/tents.ts), shared by the game and the server: one box over the back of each standing tent,
// the doorway open, turned to face the river as the game draws it; where you wake and where you sleep.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import TENTS from '../../content/rules/tents.json';
import { pushOut } from '../../src/core/collide.ts';
import { riverX, heightAt } from '../../src/core/terrain.ts';
import {
  SOLID_DEPTH,
  type TentShapes,
  bedPose,
  doorPose,
  doorToRiver,
  tentColliders,
} from '../../src/core/tents.ts';

const SHAPES = TENTS.shapes as unknown as TentShapes;
// a tent on each bank: left of the river (door toward +x) and right of it (door toward −x)
const z = 60;
const left = { x: riverX(z) - 14, z, shape: 'ridge' };
const right = { x: riverX(z) + 14, z, shape: 'dome' };
/** A point in the tent's own frame (door at +z), placed in the world by three.js exactly as camps.ts draws it. */
function drawn(t: { x: number; z: number }, lx: number, lz: number): { x: number; z: number } {
  const g = new THREE.Object3D();
  g.position.set(t.x, 0, t.z);
  g.rotation.y = doorToRiver(t.x, t.z);
  g.updateMatrixWorld();
  const v = new THREE.Vector3(lx, 0, lz).applyMatrix4(g.matrixWorld);
  return { x: v.x, z: v.z };
}
const blocked = (
  t: { x: number; z: number; shape: string },
  p: { x: number; z: number },
  y = heightAt(t.x, t.z),
) => {
  const o = { ...p, y };
  pushOut(o, 0.3, tentColliders([t], SHAPES));
  return Math.hypot(o.x - p.x, o.z - p.z) > 1e-6;
};

describe('solid tents', () => {
  it('the door faces the river on both banks', () => {
    for (const t of [left, right]) {
      const door = drawn(t, 0, 1);
      expect(Math.abs(door.x - riverX(z))).toBeLessThan(Math.abs(t.x - riverX(z)));
    }
  });

  it('the back is solid, the doorway strip is open, and the box sits where the tent is drawn', () => {
    for (const t of [left, right]) {
      const h = SHAPES[t.shape]!.collide.half;
      expect(blocked(t, drawn(t, 0, -h[2] * 0.6))).toBe(true); // well inside, at the back
      expect(blocked(t, drawn(t, h[0] * 0.5, -h[2] * 0.2))).toBe(true); // off-centre, inside
      // the doorway: a body standing in the open front strip, away from the solid part, isn't pushed
      expect(blocked(t, drawn(t, 0, h[2] * (2 * SOLID_DEPTH - 1) + 0.35))).toBe(false);
      // well outside the back and the sides
      expect(blocked(t, drawn(t, 0, -h[2] - 0.5))).toBe(false);
      expect(blocked(t, drawn(t, h[0] + 0.5, 0))).toBe(false);
    }
  });

  it('a tent rising at dawn on someone standing in it pushes them out', () => {
    const p = drawn(left, 0.1, -0.2);
    const o = { ...p, y: heightAt(left.x, left.z) };
    pushOut(o, 0.3, tentColliders([left], SHAPES));
    expect(blocked(left, { x: o.x, z: o.z })).toBe(false);
  });

  it('only from the ground to the roof: something above it passes', () => {
    const h = SHAPES.ridge!.collide.half;
    expect(blocked(left, drawn(left, 0, -h[2] * 0.6), heightAt(left.x, left.z) + 2 * h[1] + 0.5)).toBe(false);
  });

  it('waking: just outside the front, facing out, and the first step forward is free', () => {
    for (const t of [left, right]) {
      const d = doorPose(t, SHAPES);
      expect(blocked(t, d)).toBe(false);
      const step = { x: d.x - Math.sin(d.rotY) * 0.5, z: d.z - Math.cos(d.rotY) * 0.5 };
      expect(Math.hypot(step.x - t.x, step.z - t.z)).toBeGreaterThan(Math.hypot(d.x - t.x, d.z - t.z));
      expect(blocked(t, step)).toBe(false);
    }
  });

  it('sleeping: the sleep spot turned with the tent, inside it', () => {
    const s = SHAPES.ridge!.sleep;
    const b = bedPose(left, SHAPES);
    const want = drawn(left, s.x, s.z);
    expect(b.x).toBeCloseTo(want.x, 9);
    expect(b.z).toBeCloseTo(want.z, 9);
    expect(blocked(left, b)).toBe(true);
  });

  it('a bigger tent (scale) has a bigger box; an unknown shape has none', () => {
    const [a] = tentColliders([left], SHAPES);
    const [b] = tentColliders([{ ...left, scale: 2 }], SHAPES);
    expect(b && b.kind === 'box' && a && a.kind === 'box' && b.hw).toBeCloseTo(2 * (a as { hw: number }).hw);
    expect(tentColliders([{ ...left, shape: 'yurt' }], SHAPES)).toEqual([]);
  });
});
