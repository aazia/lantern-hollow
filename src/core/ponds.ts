// Ponds carved into the land (content/world/ponds.json, decisions/2026-12-17-visuals-pond-dish.md): a smooth dish under
// still water, a rim that keeps the water in, and a gentle wading gap. Pure: the data comes in from
// src/core/terrain-data.ts, and the land as it was comes in as a number.

export interface Pond {
  id: string;
  x: number;
  z: number;
  /** Semi-axes, m: a along the pond's own x, b along its own z (turned by rotY, three's rotation.y). */
  a: number;
  b: number;
  rotY: number;
  /** The water's surface, the floor at the centre and at the rim's inner edge, and the least ground on the rim, y. */
  water: number;
  floor: number;
  edgeFloor: number;
  rimMin: number;
  /** The wading gap: centred on bearing `angle` (radians from the pond's own +x), `half` m either side of that line. */
  gap: { angle: number; half: number };
}

/** How far the ground changes outside the rim, m. */
export const POND_REACH = 1;
/** The steep part of the rim wall, m outside the rim. */
const WALL = 0.35;
/** The wading gap's sides ease into the rim wall over this, m. */
const GAP_EASE = 0.5;

const sstep = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** (x, z) in the pond's own frame. */
function local(p: Pond, x: number, z: number): [number, number] {
  const dx = x - p.x,
    dz = z - p.z,
    c = Math.cos(p.rotY),
    s = Math.sin(p.rotY);
  return [dx * c - dz * s, dx * s + dz * c];
}

/**
 * Where (x, z) is: `t`, the ellipse's own radius there (1 on the rim), and `out`, the distance outside the rim along
 * the ray from the centre, m (negative inside).
 */
export function pondPlace(p: Pond, x: number, z: number): { t: number; out: number; lx: number; lz: number } {
  const [lx, lz] = local(p, x, z);
  const r = Math.hypot(lx, lz);
  if (r < 1e-9) return { t: 0, out: -Math.min(p.a, p.b), lx, lz };
  const c = lx / r,
    s = lz / r;
  const R = 1 / Math.sqrt((c * c) / (p.a * p.a) + (s * s) / (p.b * p.b));
  return { t: r / R, out: r - R, lx, lz };
}

/** How much of the wading gap applies at (lx, lz) (pond frame): 1 on the gap's line, 0 beside it. */
function gapWeight(p: Pond, lx: number, lz: number): number {
  const gx = Math.cos(p.gap.angle),
    gz = Math.sin(p.gap.angle);
  if (lx * gx + lz * gz <= 0) return 0; // the far side
  const side = Math.abs(-lx * gz + lz * gx);
  return 1 - sstep(p.gap.half, p.gap.half + GAP_EASE, side);
}

/** The ground at (x, z) with the pond carved in, given the land there as it was (`land`). */
export function pondGround(p: Pond, x: number, z: number, land: number): number {
  const { t, out, lx, lz } = pondPlace(p, x, z);
  if (out >= POND_REACH) return land;
  if (out <= 0) return p.floor + (p.edgeFloor - p.floor) * t * t;
  const rim = Math.max(land, p.rimMin);
  const wall = out <= WALL ? lerp(p.edgeFloor, rim, sstep(0, WALL, out)) : lerp(rim, land, sstep(WALL, POND_REACH, out));
  const g = gapWeight(p, lx, lz);
  if (g <= 0) return wall;
  // the gap: a straight ramp from the rim's inner edge up to the land as it is 1 m out
  const ramp = lerp(p.edgeFloor, land, out / POND_REACH);
  return lerp(wall, ramp, g);
}

/** Whether (x, z) is in the pond's water (inside the rim and the ground below its surface). */
export function inPondWater(p: Pond, x: number, z: number, ground: number): boolean {
  return pondPlace(p, x, z).out < 0.2 && ground < p.water;
}
