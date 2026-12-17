// The welcome (survival.md §16.7 step 2): who walks up to a new settler, and what they say. Pure: the server
// (server/core/town-core.ts) gathers who's free, how active each has been and where the camps are, then walks the
// welcomer over on a visit errand (src/sim/errand.ts) and says the line with the pre-written opener path.
import type { XZ } from '../core/collide.ts';

export interface WelcomeCandidate {
  id: string;
  /** How far from the settler now. */
  distM: number;
  /** Recent activity (talks with players, the director's events): higher is livelier. */
  score: number;
}

/**
 * The most active among those within `nearM` (so the walk is short); if nobody is that near, the most active of all.
 * Ties go to the nearer, then by id (stable). Null when nobody is free.
 */
export function chooseWelcomer(cands: readonly WelcomeCandidate[], nearM: number): string | null {
  const near = cands.filter((c) => c.distM <= nearM);
  const pool = near.length > 0 ? near : cands;
  const best = [...pool].sort(
    (a, b) => b.score - a.score || a.distM - b.distM || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  )[0];
  return best?.id ?? null;
}

export interface NamedPlace extends XZ {
  name: string;
  kind: string;
  id: string;
  placeholder?: boolean;
}

/** Places a tent can't go by, or that aren't built yet, never stand for "free ground near…". */
const NOT_GROUND = new Set(['water', 'arrival']);

/**
 * "Free ground near {place}": the named place nearest the settler with no camp within `freeM`, lower-cased to read
 * inside a sentence ("the dance ground"). Every place taken: the nearest anyway. Only public place names go in.
 */
export function freePlace(
  at: XZ,
  places: readonly NamedPlace[],
  camps: readonly XZ[],
  freeM: number,
): string {
  const ground = places.filter((p) => !NOT_GROUND.has(p.kind) && !p.placeholder);
  const byNear = [...ground].sort(
    (a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z),
  );
  const free = byNear.find((p) => camps.every((c) => Math.hypot(c.x - p.x, c.z - p.z) > freeM));
  const pick = free ?? byNear[0];
  return pick ? pick.name.replace(/^The /, 'the ') : 'the river';
}

/** A welcome line with its two slots filled. */
export function fillWelcome(line: string, name: string, place: string): string {
  // One pass with a callback: a name is never read as a pattern ("$&") or filled in again ("{place}").
  return line.replace(/\{(name|place)\}/g, (_, k: string) => (k === 'name' ? name : place));
}

/** Until a cast file has its own welcome (characters): plain, and it still says what to do. */
export const WELCOME_PLACEHOLDER = {
  lines: [
    'Welcome, {name}. There is free ground near {place}. Your tent kit is in your pack: press A and choose Pitch your tent here. It stands at dawn, so tonight you sleep under the stars on your claim. A shows what you can do anywhere. Once your tent is up, come and find Simone.',
  ],
} as const;
