// Tents (survival.md §16.2): where a settler may pitch, when the claim stands, and whether they're at their tent.
// Pure. The shapes and claim radius are visuals' (content/rules/tents.json), validated here, never copied.
import { z } from 'zod';
import { startOfHollowDay } from './clock.ts';
import { inClearing, inPond, inSite, isWater } from '../core/terrain.ts';
import { isOpen, nearestOpen, type Collider } from '../core/collide.ts';

export const TentsFile = z
  .object({
    claimRadius: z.number().positive().max(10),
    shapes: z.record(
      z.string().regex(/^[a-z][a-z-]*$/),
      z
        .object({
          footprint: z.tuple([z.number().positive(), z.number().positive()]),
          sleep: z.object({ x: z.number(), z: z.number(), heading: z.number() }),
          /** The solid box's half extents (x, y, z) before the doorway is cut out (src/core/tents.ts). */
          collide: z.object({
            half: z.tuple([z.number().positive(), z.number().positive(), z.number().positive()]),
          }),
        })
        .loose(),
    ),
  })
  .loose();
export type TentsFile = z.infer<typeof TentsFile>;

export const TENTS = {
  /** Camps (claim centres) at least this far apart. [DEFAULT, Azia to confirm] */
  minCampGap: 6,
  /** A tent's edge stays at least this far from a memorial tree (survival.md §16.6; Azia, 2026-12-16), metres. */
  memorialClear: 1.5,
  /** Keep this clear of named places (the fire, the market, Palm Court, caves…), NPC homes included. [DEFAULT] */
  placeClear: 4,
  /** A claim goes up at the next dawn, this many local minutes after midnight (dawn begins 05:30, src/sim/clock.ts). */
  dawnMinute: 5 * 60 + 30,
} as const;

export interface Camp {
  playerId: string;
  x: number;
  z: number;
  shape: string;
}

export interface PitchCheck {
  at: { x: number; z: number };
  shape: string;
  playerId: string;
  camps: readonly Camp[];
  places: readonly { name: string; kind: string; x: number; z: number }[];
  /** Memorial trees: a tent leaves them room (TENTS.memorialClear). */
  memorials?: readonly { x: number; z: number }[];
  /** Ground kept for someone's planting (src/sim/tent-sites.ts reservedGardens). */
  reserved?: readonly { x: number; z: number; r: number }[];
  rules: TentsFile;
  /** The world's colliders (shared/colliders.ts). Water and clearings come from src/core/terrain.ts. */
  colliders: readonly Collider[];
  /**
   * The player's facing (the camera's yaw: forward is (−sin, −cos)). Given, the hint says where to turn ("ahead and
   * to your left"); a player can only turn, and has no compass. Left out (the server), it names a compass point.
   */
  facing?: number;
}

/** How far a tent reaches from its centre: the corner of its footprint. */
export const tentReach = (rules: TentsFile, shape: string): number => {
  const f = rules.shapes[shape]?.footprint ?? [1, 1];
  return Math.hypot(f[0], f[1]);
};

/** The ground a tent needs (survival.md §16.2): dry, outside the clearings (the town's shared spaces: the glade, the
 *  goblins' village, the arrival bank), and clear of trees and big mushrooms. Checked at the centre and around the
 *  tent's reach. */
export function groundOk(x: number, z: number, reach: number): boolean {
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * 2 * Math.PI,
      d = i === 0 ? 0 : reach;
    const px = x + Math.cos(a) * d,
      pz = z + Math.sin(a) * d;
    if (isWater(px, pz) || inPond(px, pz) || inClearing(px, pz) || inSite(px, pz, 1)) return false;
  }
  return true;
}

/** A spot near (x, z) where this tent would fit on the ground, or null within 12 m. Camps and places aside. */
export function nearbySpot(x: number, z: number, reach: number, colliders: readonly Collider[]) {
  return nearestOpen(x, z, reach, colliders, (px, pz) => groundOk(px, pz, reach));
}

const COMPASS = ['east', 'north-east', 'north', 'north-west', 'west', 'south-west', 'south', 'south-east'];
/** Counter-clockwise from ahead, in eighths. */
const TURNS = [
  'ahead',
  'ahead and to your left',
  'to your left',
  'behind you, to your left',
  'behind you',
  'behind you, to your right',
  'to your right',
  'ahead and to your right',
];
/** "a few steps north-east" (+z is north on the hollow's map), or with a facing, "about 6 m to your left". */
function hint(from: { x: number; z: number }, to: { x: number; z: number }, facing?: number): string {
  const dx = to.x - from.x,
    dz = to.z - from.z;
  const d = Math.hypot(dx, dz);
  const eighth = (a: number) => ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8;
  let dir: string | undefined;
  if (facing === undefined) dir = COMPASS[eighth(Math.atan2(dz, dx))];
  else {
    // ahead is (−sin, −cos), right (cos, −sin): the angle from ahead, counter-clockwise (toward the left)
    const ahead = -Math.sin(facing) * dx - Math.cos(facing) * dz,
      right = Math.cos(facing) * dx - Math.sin(facing) * dz;
    dir = TURNS[eighth(Math.atan2(-right, ahead))];
  }
  return `${d < 3 ? 'a few steps' : `about ${Math.round(d)} m`} ${dir}`;
}

/** Why this spot won't do, and whether it's the ground (then a nearby spot is worth suggesting); null when fine. */
function problemOf(c: PitchCheck): { why: string; ground: boolean } | null {
  if (!c.rules.shapes[c.shape]) return { why: 'not a tent shape', ground: false };
  for (const o of c.camps) {
    if (o.playerId === c.playerId) continue; // your own old camp comes down at dawn
    if (Math.hypot(o.x - c.at.x, o.z - c.at.z) < TENTS.minCampGap)
      return { why: 'too close to another camp', ground: false };
  }
  for (const p of c.places)
    if (p.kind !== 'water' && Math.hypot(p.x - c.at.x, p.z - c.at.z) < TENTS.placeClear)
      return { why: `too close to ${p.name.replace(/^The /, 'the ')}`, ground: false };
  const reach = tentReach(c.rules, c.shape);
  for (const m of c.memorials ?? [])
    if (Math.hypot(m.x - c.at.x, m.z - c.at.z) < reach + TENTS.memorialClear)
      return { why: 'too close to a memorial tree; leave it some room', ground: false };
  for (const g of c.reserved ?? [])
    if (Math.hypot(g.x - c.at.x, g.z - c.at.z) < reach + g.r)
      return { why: 'something of a neighbour’s will grow there', ground: false };
  const { x, z } = c.at;
  const why = isWater(x, z)
    ? "that's the river"
    : inPond(x, z)
      ? "that's the pond"
      : inClearing(x, z) || inSite(x, z, 1)
        ? 'clearings are shared ground'
        : !groundOk(x, z, reach)
          ? 'too close to the water or a clearing'
          : !isOpen(x, z, reach, c.colliders)
            ? 'not enough room between the trees'
            : null;
  return why ? { why, ground: true } : null;
}

/** Whether a tent could go here (cheap: no search for a nearby spot). */
export const canPitch = (c: PitchCheck): boolean => problemOf(c) === null;

/** Why this spot won't do, in plain words for the player; null when it's fine. */
export function pitchProblem(c: PitchCheck): string | null {
  const p = problemOf(c);
  if (!p) return null;
  if (!p.ground) return p.why;
  const spot = nearbySpot(c.at.x, c.at.z, tentReach(c.rules, c.shape), c.colliders);
  return spot ? `${p.why}: there's room ${hint(c.at, spot, c.facing)}` : p.why;
}

/** When a claim made at `ms` goes up: the next dawn (05:30 New York). Off by an hour on clock-change days. */
export function nextDawn(ms: number): number {
  const today = startOfHollowDay(ms) + TENTS.dawnMinute * 60_000;
  return today > ms ? today : today + 86_400_000;
}

/** Inside the claim circle of this camp. */
export const atCamp = (
  camp: { x: number; z: number },
  pose: { x: number; z: number },
  rules: TentsFile,
): boolean => Math.hypot(camp.x - pose.x, camp.z - pose.z) <= rules.claimRadius;
