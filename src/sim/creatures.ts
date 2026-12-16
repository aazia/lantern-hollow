// Creatures out in the world near players (the Hank slice's hunt; agreed with backend1 2026-12-16). The population
// and DNA state say who is alive; this says which of them are out near players, where they walk, and when they flee
// or sleep. Positions are ephemeral: the Town DO keeps `out` in memory and rebuilds it after a restart. Pure and
// seeded; the server sends `motion` only when a path changes and the client interpolates (like NPC routes).
import { z } from 'zod';
import { hollowTime, type DayPhase } from './clock.ts';
import { CREATURES } from './config.ts';
import type { Individual } from './dna.ts';
import type { PopulationState, Role } from './population.ts';
import type { Rng } from './rng.ts';

const C = CREATURES;

/** `alert` is the freeze-and-look, held still; `stalk` is reserved for predators hunting prey (nothing sets it in v1).
 *  Visuals' clips map one-to-one (content/plans/<plan>.json modeClips). */
export const MODES = ['idle', 'wander', 'graze', 'flee', 'stalk', 'sleep', 'alert'] as const;
export type Mode = (typeof MODES)[number];
export type ActiveTime = 'day' | 'night' | 'any';

/** Walking from (x, z) at t0 to (tx, tz) by t1 (server ms); alt is height above the ground (negative: depth below the water surface; content/world/spawns.json). */
export interface Motion {
  x: number;
  z: number;
  alt: number;
  rotY: number;
  tx: number;
  tz: number;
  t0: number;
  t1: number;
}

/** Where each species lives (visuals' content/world/spawns.json): circles on the ground, with an optional time. */
export const SpawnZones = z.record(
  z.string().regex(/^[a-z][a-z0-9-]*$/),
  z
    .array(
      z.strictObject({
        x: z.number().finite(),
        z: z.number().finite(),
        r: z.number().positive().max(500),
        time: z.enum(['day', 'night', 'any']).optional(),
        alt: z.number().min(-50).max(50).optional(),
      }),
    )
    .max(32),
);
export type SpawnZones = z.infer<typeof SpawnZones>;

export interface OutCreature {
  species: string;
  /** The individual's id in population.dna.individuals[species]. */
  ind: number;
  /** Index of its zone in that species' list: it stays in it. */
  zone: number;
  motion: Motion;
  mode: Mode;
  /** When it next picks a path (ms). */
  next: number;
  /** In a flee's freeze (an `alert` between dashes): it holds still until `next`, then dashes on or calms down. */
  wary?: boolean;
}
/** By creature id `${species}:${individual id}`. */
export type Out = Readonly<Record<string, OutCreature>>;

export interface PlayerPos {
  id: string;
  x: number;
  z: number;
  /** Metres per second, as the server measured it from accepted moves (never the client's word). Unknown = running. */
  speed?: number;
}

/** How close a player can get before a creature runs: closer the slower they move (CREATURES.fleeBands). */
export function fleeRadiusFor(speed: number | undefined): number {
  if (speed === undefined) return C.fleeRadiusM;
  for (const b of C.fleeBands) if (speed < b.belowMps) return b.radiusM;
  return C.fleeRadiusM;
}

export const creatureId = (species: string, ind: number): string => `${species}:${ind}`;

/** Splits a creature id from the client (`hunt {creatureId}`); null if it isn't one. */
export function parseCreatureId(id: string): { species: string; ind: number } | null {
  const m = /^([a-z][a-z0-9-]*):(\d{1,9})$/.exec(id);
  return m?.[1] && m[2] ? { species: m[1], ind: Number(m[2]) } : null;
}

/** Where it is now, along its path. */
export function posAt(m: Motion, now: number): { x: number; z: number } {
  if (now >= m.t1 || m.t1 <= m.t0) return { x: m.tx, z: m.tz };
  const f = Math.max(0, (now - m.t0) / (m.t1 - m.t0));
  return { x: m.x + (m.tx - m.x) * f, z: m.z + (m.tz - m.z) * f };
}

const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

function awake(time: ActiveTime, phase: DayPhase): boolean {
  if (time === 'any') return true;
  if (time === 'day') return phase !== 'night';
  return phase !== 'day';
}

function activeTime(pop: PopulationState, species: string, zones: SpawnZones, zone: number): ActiveTime {
  const t = zones[species]?.[zone]?.time;
  if (t) return t;
  const role = pop.species[species]?.def.role as Role | undefined;
  return role ? C.activeByRole[role] : 'any';
}

const still = (x: number, z: number, alt: number, rotY: number, now: number): Motion => ({
  x,
  z,
  alt,
  rotY,
  tx: x,
  tz: z,
  t0: now,
  t1: now,
});

const pause = (rng: Rng) => (C.repathEveryS[0] + rng.next() * (C.repathEveryS[1] - C.repathEveryS[0])) * 1000;

/** A random point in a circle (uniform by area). */
function inCircle(rng: Rng, c: { x: number; z: number; r: number }) {
  const a = rng.next() * Math.PI * 2;
  const d = Math.sqrt(rng.next()) * c.r;
  return { x: c.x + Math.cos(a) * d, z: c.z + Math.sin(a) * d };
}

/**
 * Keeps creatures out near players. It retires creatures that are dead (`died`) or that no player is near (`left`),
 * then tops each player up to outPerPlayer within their radius (at most maxOutTotal in all), from living
 * individuals not already out, placed in their species' zones near that player.
 */
export function spawnNear(
  pop: PopulationState,
  zones: SpawnZones,
  players: readonly PlayerPos[],
  out: Out,
  now: number,
  rng: Rng,
): { out: Out; added: string[]; gone: { id: string; why: 'left' | 'died' }[] } {
  const alive = new Map<string, Map<number, Individual>>();
  for (const [sp, list] of Object.entries(pop.dna?.individuals ?? {}))
    alive.set(sp, new Map(list.map((i) => [i.id, i])));
  const next: Record<string, OutCreature> = {};
  const gone: { id: string; why: 'left' | 'died' }[] = [];
  for (const id of Object.keys(out).sort()) {
    const c = out[id];
    if (!c) continue;
    if (!alive.get(c.species)?.has(c.ind)) gone.push({ id, why: 'died' });
    else if (!players.some((p) => dist(p, posAt(c.motion, now)) <= C.interestRadiusM))
      gone.push({ id, why: 'left' });
    else next[id] = c;
  }
  const added: string[] = [];
  const phase = hollowTime(now).phase;
  const species = Object.keys(zones)
    .filter((sp) => alive.get(sp)?.size)
    .sort();
  for (const p of [...players].sort((a, b) => a.id.localeCompare(b.id))) {
    // Zones that reach into this player's radius.
    const near = species.flatMap((sp) =>
      (zones[sp] ?? [])
        .map((zn, i) => ({ sp, i, zn }))
        .filter(({ zn }) => dist(p, zn) - zn.r <= C.interestRadiusM),
    );
    if (!near.length) continue;
    let count = Object.values(next).filter((c) => dist(p, posAt(c.motion, now)) <= C.interestRadiusM).length;
    let tries = 0;
    while (
      count < C.outPerPlayer &&
      Object.keys(next).length < C.maxOutTotal &&
      tries++ < C.outPerPlayer * 4
    ) {
      const total = near.reduce((s, n) => s + n.zn.r * n.zn.r, 0);
      let x = rng.next() * total;
      const pick = near.find((n) => (x -= n.zn.r * n.zn.r) < 0) ?? near[near.length - 1];
      if (!pick) break;
      const free = [...(alive.get(pick.sp)?.keys() ?? [])].filter((ind) => !next[creatureId(pick.sp, ind)]);
      if (!free.length) continue;
      const ind = free[Math.floor(rng.next() * free.length)] as number;
      const at = inCircle(rng, pick.zn);
      if (dist(p, at) > C.interestRadiusM) continue;
      const id = creatureId(pick.sp, ind);
      const up = awake(activeTime(pop, pick.sp, zones, pick.i), phase);
      next[id] = {
        species: pick.sp,
        ind,
        zone: pick.i,
        motion: still(at.x, at.z, pick.zn.alt ?? 0, rng.next() * Math.PI * 2, now),
        mode: up ? 'graze' : 'sleep',
        next: now + pause(rng),
      };
      added.push(id);
      count++;
    }
  }
  return { out: next, added, gone };
}

/**
 * Moves what's out: a creature flees a player inside fleeRadius as dash, freeze, scan (short dashes away, each
 * followed by an `alert` freeze facing them, dashing on while they're still close); otherwise, when its pause is
 * over, it wanders a short leg inside its zone, or grazes or watches (`alert`) in place; outside its active time
 * it sleeps. Only
 * creatures whose path changed are listed in `changed`.
 */
export function stepCreatures(
  pop: PopulationState,
  out: Out,
  players: readonly PlayerPos[],
  zones: SpawnZones,
  now: number,
  rng: Rng,
): { out: Out; changed: string[] } {
  const next: Record<string, OutCreature> = { ...out };
  const changed: string[] = [];
  const phase = hollowTime(now).phase;
  for (const id of Object.keys(out).sort()) {
    const c = out[id];
    if (!c) continue;
    const pos = posAt(c.motion, now);
    const zn = zones[c.species]?.[c.zone];
    const alt = c.motion.alt;
    const threat = players
      .map((p) => ({ p, d: dist(p, pos) }))
      .filter(({ p, d }) => d < fleeRadiusFor(p.speed))
      .sort((a, b) => a.d - b.d)[0];
    const dashing = c.mode === 'flee' && now < c.motion.t1;
    const freezing = c.mode === 'alert' && c.wary === true && now < c.next;
    if (c.mode === 'flee' && !dashing) {
      // The dash is over: freeze and look back at whoever is nearest.
      const near = players.map((p) => ({ p, d: dist(p, pos) })).sort((a, b) => a.d - b.d)[0];
      const rotY = near ? Math.atan2(near.p.x - pos.x, near.p.z - pos.z) : c.motion.rotY;
      const [lo, hi] = C.freezeMs;
      next[id] = {
        ...c,
        mode: 'alert',
        motion: still(pos.x, pos.z, alt, rotY, now),
        next: now + lo + rng.next() * (hi - lo),
        wary: true,
      };
      changed.push(id);
      continue;
    }
    if (threat && !dashing && !freezing) {
      // A dash away from the nearest player (re-aimed each time).
      const dx = pos.x - threat.p.x;
      const dz = pos.z - threat.p.z;
      const len = Math.hypot(dx, dz) || 1;
      const leg = C.fleeDistM / C.fleeDashes;
      const tx = pos.x + (dx / len) * leg;
      const tz = pos.z + (dz / len) * leg;
      const t1 = now + (leg / C.fleeSpeedMps) * 1000;
      next[id] = {
        ...c,
        mode: 'flee',
        motion: { x: pos.x, z: pos.z, alt, rotY: Math.atan2(dx, dz), tx, tz, t0: now, t1 },
        next: t1,
        wary: false,
      };
      changed.push(id);
      continue;
    }
    if (now < c.next) continue;
    const up = awake(activeTime(pop, c.species, zones, c.zone), phase);
    if (!up) {
      if (c.mode !== 'sleep') {
        next[id] = {
          ...c,
          mode: 'sleep',
          motion: still(pos.x, pos.z, alt, c.motion.rotY, now),
          next: now + pause(rng),
        };
        changed.push(id);
      } else next[id] = { ...c, next: now + pause(rng) };
      continue;
    }
    if (rng.next() < 0.5 || !zn) {
      // Most pauses graze; some are a watchful alert with a head turn.
      const watch = !c.wary && rng.next() < C.alertShare;
      next[id] = {
        ...c,
        mode: watch ? 'alert' : 'graze',
        motion: still(pos.x, pos.z, alt, watch ? rng.next() * Math.PI * 2 : c.motion.rotY, now),
        next: now + pause(rng),
        wary: false,
      };
    } else {
      // A short leg toward a point in its zone.
      const goal = inCircle(rng, zn);
      const d = dist(pos, goal);
      const f = d > C.wanderLegM ? C.wanderLegM / d : 1;
      const tx = pos.x + (goal.x - pos.x) * f;
      const tz = pos.z + (goal.z - pos.z) * f;
      const t1 = now + (Math.min(d, C.wanderLegM) / C.wanderSpeedMps) * 1000;
      next[id] = {
        ...c,
        mode: 'wander',
        motion: { x: pos.x, z: pos.z, alt, rotY: Math.atan2(tx - pos.x, tz - pos.z), tx, tz, t0: now, t1 },
        next: t1 + pause(rng),
        wary: false,
      };
    }
    changed.push(id);
  }
  return { out: next, changed };
}

/** The snapshot entry for one creature (backend1's CreatureState); `dna` only the first time a player sees it. */
export function creatureState(pop: PopulationState, id: string, c: OutCreature, withDna: boolean) {
  const ind = pop.dna?.individuals[c.species]?.find((i) => i.id === c.ind);
  const dna = ind && {
    seed: ind.seed,
    born: ind.born,
    g: ind.g,
    ...(ind.q && { q: ind.q }),
    ...(ind.fm && { fm: ind.fm }),
    ...(ind.sx !== undefined && { sx: ind.sx }),
    ...(ind.u !== undefined && { u: ind.u }),
  };
  return {
    id,
    species: c.species,
    motion: c.motion,
    mode: c.mode,
    ...(withDna && dna && { dna }),
  };
}
