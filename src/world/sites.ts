// Where a giant or tree that is in a site's way lands (decisions/2026-12-17-visuals-chess-sites.md): the nearest spot
// to where it was drawn that is clear of every site, out of the water, 2 m off the trails and paths, clear of the
// places, and clear of every big solid already standing. Things moved here are listed, so a tree drawn where a moved
// giant now stands steps aside too. No randomness: the world's seeded stream is untouched.
import { colliders } from '../render/materials.ts';
import { bankDistance } from '../core/terrain.ts';
import { PATHS, pathDistance } from '../core/paths.ts';
import { nearestClear } from '../core/clearings.ts';
import PLACES from '../../content/world/places.json' with { type: 'json' };

/** Giants and trees moved for a site: where they stand and how wide their foot is, m. */
export const movedForSites: { x: number; z: number; r: number }[] = [];
const places = PLACES.places.filter((p) => p.id !== 'river');

/** Whether something with a foot `r` across may stand at (x, z), given what it must also keep out of (`inWay`). */
function landOk(x: number, z: number, r: number, inWay: (x: number, z: number) => boolean): boolean {
  if (inWay(x, z)) return false;
  if (bankDistance(x, z) < 1.5 + r) return false;
  if (pathDistance(x, z) - PATHS.width / 2 < 2 + r) return false;
  if (places.some((p) => Math.hypot(x - p.x, z - p.z) < 6 + r)) return false;
  for (const c of colliders) if (c[2] > 0.3 && Math.hypot(x - c[0], z - c[1]) < c[2] + r + 0.5) return false;
  return true;
}

/** A moved thing this spot would overlap, if any. */
export function onMoved(x: number, z: number, r: number): { x: number; z: number } | null {
  return movedForSites.find((m) => Math.hypot(x - m.x, z - m.z) < m.r + r + 0.5) ?? null;
}

/**
 * Where something drawn at (x, z) with a foot `r` stands: there, unless `inWay` says it's in a site's way (or it
 * would overlap something already moved), and then the nearest good spot, leading away from `away`.
 */
export function landFor(
  x: number,
  z: number,
  r: number,
  inWay: (x: number, z: number) => { x: number; z: number } | null,
): [number, number] {
  const away = inWay(x, z) ?? onMoved(x, z, r);
  if (!away) return [x, z];
  const spot = nearestClear(
    x,
    z,
    away,
    (a, b) => !onMoved(a, b, r) && landOk(a, b, r, (p, q) => inWay(p, q) !== null),
  );
  movedForSites.push({ x: spot[0], z: spot[1], r });
  return spot;
}
