// Tents (survival.md §16.2): where a settler may pitch, when the claim stands, and whether they're at their tent.
// Pure. The shapes and claim radius are visuals' (content/rules/tents.json), validated here, never copied.
import { z } from 'zod';
import { startOfHollowDay } from './clock.ts';

export const TentsFile = z
  .object({
    claimRadius: z.number().positive().max(10),
    shapes: z.record(
      z.string().regex(/^[a-z][a-z-]*$/),
      z
        .object({
          footprint: z.tuple([z.number().positive(), z.number().positive()]),
          sleep: z.object({ x: z.number(), z: z.number(), heading: z.number() }),
        })
        .loose(),
    ),
  })
  .loose();
export type TentsFile = z.infer<typeof TentsFile>;

export const TENTS = {
  /** Camps (claim centres) at least this far apart. [DEFAULT, Azia to confirm] */
  minCampGap: 6,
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
  rules: TentsFile;
  /** Water, paths and colliders come with the shared world module (client's step 2): until then, always false. */
  blocked?: (x: number, z: number, r: number) => string | null;
}

/** Why this spot won't do, in plain words for the player; null when it's fine. */
export function pitchProblem(c: PitchCheck): string | null {
  if (!c.rules.shapes[c.shape]) return 'not a tent shape';
  for (const o of c.camps) {
    if (o.playerId === c.playerId) continue; // your own old camp comes down at dawn
    if (Math.hypot(o.x - c.at.x, o.z - c.at.z) < TENTS.minCampGap) return 'too close to another camp';
  }
  for (const p of c.places)
    if (p.kind !== 'water' && Math.hypot(p.x - c.at.x, p.z - c.at.z) < TENTS.placeClear)
      return `too close to ${p.name.replace(/^The /, 'the ')}`;
  return c.blocked?.(c.at.x, c.at.z, c.rules.claimRadius) ?? null;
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
