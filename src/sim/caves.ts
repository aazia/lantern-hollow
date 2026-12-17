// The goblins' cave mouths as data (content/world/caves.json): where each opening stands and where goblins go in and
// out. Core: plain numbers, read by the world (src/world/caves.ts) and the goblins (src/npc/goblins.ts).
import { z } from 'zod';
import FILE from '../../content/world/caves.json' with { type: 'json' };
import { heightAt } from '../core/terrain.ts';

/** The goblins' in/out point stands this far in front of the foot of the steps (props keep 1.5 m round it clear). */
export const DOOR_OUT = 1.2;
/** The passage runs this far back from the threshold before Astra's join, where a black cap ends it. */
export const PASSAGE = 1.5;
/** Half the passage's width, with a hand to spare (Astra's join profile is 1.72 m across). */
export const PASSAGE_HALF = 0.9;
/** One stone step: rise and tread, metres. The sill itself reaches SILL in front of the threshold. */
export const STEP_RISE = 0.3,
  STEP_TREAD = 0.45,
  SILL = 1.3;
/** Astra's three openings (assets/src/astra/batch-3-caves/manifest.json). */
export const CAVE_MODELS = ['goblin-caves-root', 'goblin-caves-shelf', 'goblin-caves-split'] as const;

const finite = z.number().finite();
const Mouth = z.strictObject({
  id: z.string().regex(/^[a-z][a-z0-9-]*$/),
  model: z.enum(CAVE_MODELS),
  x: finite,
  z: finite,
  yaw: finite,
});
export type Mouth = z.infer<typeof Mouth>;
export const Caves = z.strictObject({
  $comment: z.string().optional(),
  mouths: z.array(Mouth).min(1).max(8),
});
export const CAVES: z.infer<typeof Caves> = Caves.parse(FILE);

/** The front of a mouth (its model's +Z), a unit vector in world x, z. */
export const frontOf = (m: Mouth): { x: number; z: number } => ({ x: Math.sin(m.yaw), z: Math.cos(m.yaw) });
/** A point in a mouth's own frame (x across, z out of the opening) in world x, z. */
export function mouthToWorld(m: Mouth, lx: number, lz: number): { x: number; z: number } {
  const c = Math.cos(m.yaw),
    s = Math.sin(m.yaw);
  return { x: m.x + lx * c + lz * s, z: m.z - lx * s + lz * c };
}
/**
 * No terrain is cut (Azia): a mouth stands on a rock plinth high enough that the hill behind never comes up through
 * its passage floor. `floor` is the passage floor's height; `steps` lead down from the sill to the ground in front.
 */
export function plinthOf(m: Mouth): { floor: number; lift: number; steps: number } {
  const g = heightAt(m.x, m.z);
  let top = g;
  for (const lx of [-PASSAGE_HALF, 0, PASSAGE_HALF])
    for (let lz = -PASSAGE; lz <= 0.001; lz += 0.25) {
      const p = mouthToWorld(m, lx, lz);
      top = Math.max(top, heightAt(p.x, p.z));
    }
  const floor = top + 0.03,
    lift = floor - g;
  // step out from the sill until the last step is within one rise of the ground under its far edge
  let steps = 0;
  for (; steps < 12; steps++) {
    const edge = mouthToWorld(m, 0, SILL + steps * STEP_TREAD);
    if (floor - steps * STEP_RISE - heightAt(edge.x, edge.z) <= STEP_RISE) break;
  }
  return { floor, lift, steps };
}
/** How far in front of the threshold the steps end. */
export const stepsEnd = (m: Mouth): number => SILL + plinthOf(m).steps * STEP_TREAD;
/** Where goblins go in and out: in front of the foot of the steps. */
export const doorOf = (m: Mouth): { x: number; z: number } => mouthToWorld(m, 0, stepsEnd(m) + DOOR_OUT);

/** Half the plinth's width (Astra's mouths are about 5.1 m across) and of the stairs. */
export const PLINTH_HALF = 2.6,
  STAIR_HALF = 0.8;
/** The plinth reaches this far behind the threshold (the model's back and the rock above it). */
export const PLINTH_BACK = 1.9;
/** The threshold's collider row: you may stand on the sill and look in, never go further. */
export const THRESHOLD_Z = -0.3;

/** A point in world x, z in a mouth's own frame (the inverse of mouthToWorld). */
export function worldToMouth(m: Mouth, x: number, z: number): { lx: number; lz: number } {
  const c = Math.cos(m.yaw),
    s = Math.sin(m.yaw),
    dx = x - m.x,
    dz = z - m.z;
  return { lx: dx * c - dz * s, lz: dx * s + dz * c };
}

const PLINTHS = CAVES.mouths.map((m) => ({ m, ...plinthOf(m) }));
/**
 * The walkable stone of the cave mouths (like a bridge deck, src/core/paths.ts deckAt): the sill in front of each
 * threshold and the steps down from it. The highest surface within `step` above `y`, or -Infinity.
 */
export function caveDeckAt(x: number, z: number, y: number, step = 0.45): number {
  let h = -Infinity;
  for (const { m, floor, steps } of PLINTHS) {
    const { lx, lz } = worldToMouth(m, x, z);
    let d = -Infinity;
    if (Math.abs(lx) <= PLINTH_HALF && lz >= THRESHOLD_Z && lz <= SILL) d = floor;
    else if (Math.abs(lx) <= STAIR_HALF && lz > SILL && lz <= SILL + steps * STEP_TREAD)
      d = floor - Math.ceil((lz - SILL) / STEP_TREAD) * STEP_RISE;
    if (d <= y + step && d > h) h = d;
  }
  return h;
}

/**
 * Each mouth's colliders, [x, z, r] in the world: a row across the threshold, the plinth's edges (but where the
 * stairs meet the sill), and both sides of the stairs. Columns, like every collider: they hold you on the sill and
 * the steps as well as off the stone from the ground.
 */
export function caveColliders(m: Mouth): [number, number, number][] {
  const { steps } = plinthOf(m),
    out: [number, number, number][] = [],
    at = (lx: number, lz: number, r: number) => {
      const p = mouthToWorld(m, lx, lz);
      out.push([p.x, p.z, r]);
    };
  // the threshold: no way into the dark
  for (const lx of [-0.6, 0, 0.6]) at(lx, THRESHOLD_Z, 0.35);
  // the plinth's sides and back
  for (let lz = -PLINTH_BACK; lz <= SILL; lz += 0.45) {
    at(-PLINTH_HALF, lz, 0.25);
    at(PLINTH_HALF, lz, 0.25);
  }
  for (let lx = -PLINTH_HALF; lx <= PLINTH_HALF; lx += 0.45) at(lx, -PLINTH_BACK, 0.25);
  // the sill's front edge, either side of the stairs
  for (let lx = STAIR_HALF + 0.25; lx <= PLINTH_HALF; lx += 0.45) {
    at(lx, SILL + 0.1, 0.25);
    at(-lx, SILL + 0.1, 0.25);
  }
  // the stairs' sides
  for (let lz = SILL + 0.2; lz <= SILL + steps * STEP_TREAD; lz += 0.4) {
    at(STAIR_HALF + 0.2, lz, 0.2);
    at(-STAIR_HALF - 0.2, lz, 0.2);
  }
  return out;
}

/** No plant grows on a mouth's stone or in front of its steps (the plinth, the stairs, a metre round them). */
export function onCaveStone(x: number, z: number): boolean {
  for (const { m, steps } of PLINTHS) {
    const { lx, lz } = worldToMouth(m, x, z);
    if (Math.abs(lx) <= PLINTH_HALF + 1.2 && lz >= -PLINTH_BACK - 1.5 && lz <= SILL + steps * STEP_TREAD + 1)
      return true;
  }
  return false;
}
