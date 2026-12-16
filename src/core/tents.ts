// Solid tents (Azia: nobody passes through things except ghosts), shared by the game and the server. Pure: no three.js,
// no DOM. A standing tent is one box over the back 80% of its depth, so the doorway strip stays open; the owner is
// blocked like anyone else. Its sizes and spots are visuals' (content/rules/tents.json: `collide.half` in the
// tent's own frame, door at +z, `sleep` on the bedroll), turned by doorToRiver as the game draws it.
import type { Collider } from './collide.ts';
import { heightAt, riverX } from './terrain.ts';

/** One tent shape, as content/rules/tents.json gives it. */
export interface TentShape {
  collide: { half: readonly [number, number, number] };
  sleep: { x: number; z: number; heading: number };
}
export type TentShapes = Readonly<Record<string, TentShape>>;
/** A standing tent: where, which shape, and how big (Bagel's is bigger; settlers' are 1). */
export interface StandingTent {
  x: number;
  z: number;
  shape: string;
  scale?: number;
}

/** How much of the depth is solid, from the back: the front 20% is the open doorway. */
export const SOLID_DEPTH = 0.8;
/** How far outside the box's front you stand on waking (beyond your body's radius). */
const DOOR_GAP = 0.1;

/** The tent's turn (three's rotation.y): its door, local +z, faces the river. */
export const doorToRiver = (x: number, z: number): number => (x < riverX(z) ? Math.PI / 2 : -Math.PI / 2);

/** A point in the tent's own frame (door at +z), in the world. */
function toWorld(t: StandingTent, lx: number, lz: number): { x: number; z: number } {
  const r = doorToRiver(t.x, t.z),
    s = Math.sin(r),
    k = Math.cos(r);
  return { x: t.x + lx * k + lz * s, z: t.z - lx * s + lz * k };
}
/** The game's yaw (forward is (−sin, −cos)) for facing the tent's local `heading` degrees (0 = toward the door). */
function yawFor(t: StandingTent, headingDeg: number): number {
  const a = doorToRiver(t.x, t.z) + (headingDeg * Math.PI) / 180 + Math.PI;
  return Math.atan2(Math.sin(a), Math.cos(a));
}
const half = (t: StandingTent, shapes: TentShapes): readonly [number, number, number] | null => {
  const h = shapes[t.shape]?.collide.half;
  if (!h) return null;
  const k = t.scale ?? 1;
  return [h[0] * k, h[1] * k, h[2] * k];
};

/**
 * Colliders for standing tents: one box each, the back SOLID_DEPTH of the depth, from the ground to the roof (a deck
 * or a rail above doesn't touch it). Claims waiting for dawn aren't standing, so the caller leaves them out; a ghost
 * gets no colliders at all. Unknown shapes are skipped.
 */
export function tentColliders(tents: readonly StandingTent[], shapes: TentShapes): Collider[] {
  const out: Collider[] = [];
  for (const t of tents) {
    const h = half(t, shapes);
    if (!h) continue;
    const c = toWorld(t, 0, -h[2] * (1 - SOLID_DEPTH)); // the solid part's centre, back from the middle
    const ground = heightAt(t.x, t.z);
    out.push({
      kind: 'box',
      x: c.x,
      z: c.z,
      hw: h[0],
      hd: h[2] * SOLID_DEPTH,
      rotY: doorToRiver(t.x, t.z),
      y0: ground - 0.5,
      y1: ground + 2 * h[1],
    });
  }
  return out;
}

/** Where you stand on waking: just outside the box's front, in the doorway, facing out. */
export function doorPose(t: StandingTent, shapes: TentShapes, radius = 0.3): { x: number; z: number; rotY: number } {
  const h = half(t, shapes) ?? [0, 0, 0];
  const front = h[2] * (SOLID_DEPTH * 2 - 1); // the box runs from −half.z to here
  const p = toWorld(t, 0, front + radius + DOOR_GAP);
  return { ...p, rotY: yawFor(t, 0) };
}

/** Where you lie asleep: the shape's sleep spot, turned with the tent. */
export function bedPose(t: StandingTent, shapes: TentShapes): { x: number; z: number; rotY: number } {
  const sl = shapes[t.shape]?.sleep ?? { x: 0, z: 0, heading: 0 };
  const k = t.scale ?? 1;
  return { ...toWorld(t, sl.x * k, sl.z * k), rotY: yawFor(t, sl.heading) };
}
