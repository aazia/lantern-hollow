// Sites cleared for something (content/world/clearings.json, decisions/2026-12-17-visuals-chess-sites.md): the chess
// boards' clearings. Inside one the ground is level, nothing grows, giants stand back (their stems by `keepOut`, their
// caps above `overhead`), and nobody pitches a tent. Pure: the data comes in from src/core/terrain-data.ts.

export interface Site {
  id: string;
  x: number;
  z: number;
  /** A turned rectangle (half-width hw along its own x, half-depth hd along its own z, turned by rotY) or a ring. */
  shape: 'rect' | 'ring';
  hw?: number;
  hd?: number;
  rotY?: number;
  r?: number;
  /** The level ground eases back into the hills over this many metres outside. */
  edge: number;
  /** Giant stems keep this far outside, m. */
  keepOut: number;
  /** A cap may only reach over the site this high above its ground, m (0: any cap may). */
  overhead: number;
}

/** Distance from (x, z) to the site's edge, m: negative inside. */
export function siteDistance(s: Site, x: number, z: number): number {
  const dx = x - s.x,
    dz = z - s.z;
  if (s.shape === 'ring') return Math.hypot(dx, dz) - (s.r ?? 0);
  const a = s.rotY ?? 0,
    c = Math.cos(a),
    n = Math.sin(a);
  // into the site's own frame (three's rotation.y: own x = (c, −n), own z = (n, c))
  const lx = Math.abs(dx * c - dz * n) - (s.hw ?? 0),
    lz = Math.abs(dx * n + dz * c) - (s.hd ?? 0);
  return lx > 0 || lz > 0 ? Math.hypot(Math.max(lx, 0), Math.max(lz, 0)) : Math.max(lx, lz);
}

/** How much of the site's level ground applies at (x, z): 1 inside, easing to 0 over `edge` outside. */
export function siteWeight(s: Site, x: number, z: number): number {
  const d = siteDistance(s, x, z);
  if (d <= 0) return 1;
  if (d >= s.edge) return 0;
  const t = 1 - d / s.edge;
  return t * t * (3 - 2 * t);
}

/**
 * The nearest spot to (x, z) where `ok` holds: (x, z) itself if it does, else the first on rings a quarter metre apart
 * (48 bearings each), trying first the bearings that lead away from `away` (a site's centre). Giants and trees that are
 * in a site's way land like this; no randomness, so seeded draws are untouched. Gives up at `maxR` (and stays).
 */
export function nearestClear(
  x: number,
  z: number,
  away: { x: number; z: number },
  ok: (x: number, z: number) => boolean,
  maxR = 45,
): [number, number] {
  if (ok(x, z)) return [x, z];
  const out = Math.atan2(z - away.z, x - away.x);
  const bearings = Array.from({ length: 48 }, (_, i) => (i / 48) * Math.PI * 2).sort((a, b) => {
    const da = Math.abs(Math.atan2(Math.sin(a - out), Math.cos(a - out))),
      db = Math.abs(Math.atan2(Math.sin(b - out), Math.cos(b - out)));
    return da - db || a - b;
  });
  for (let r = 0.25; r <= maxR; r += 0.25)
    for (const b of bearings) {
      const nx = x + Math.cos(b) * r,
        nz = z + Math.sin(b) * r;
      if (ok(nx, nz)) return [nx, nz];
    }
  return [x, z];
}

/** How far a ray from (x, z) along (dx, dz) (unit) can go before it comes within `pad` of any site, up to `max`. */
export function reachBefore(
  sites: readonly Site[],
  x: number,
  z: number,
  dx: number,
  dz: number,
  max: number,
  pad: number,
): number {
  for (let t = 0; t <= max; t += 0.25) if (sites.some((s) => siteDistance(s, x + dx * t, z + dz * t) < pad)) return Math.max(0, t - 0.25);
  return max;
}
