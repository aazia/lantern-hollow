// The giant mushrooms: Blender models when loaded, procedural ones otherwise.
// (Split from the single-file client in P2; behaviour unchanged.)
import type * as THREE from 'three';
import { anchors, colliders, glowPts, psy } from '../render/materials.ts';
import { scene } from '../render/renderer.ts';
import { gillTex } from '../render/textures.ts';
import { C, H, R, T, V, bankPt, lerp, pick, rand, rw, rx, sstep } from './terrain.ts';
import { G } from '../state.ts';
import { stalkTint, GILL_LOOK } from './models.ts';
import type { Models } from './models.ts';
import type { Pt } from './terrain.ts';
import PLACES from '../../content/world/places.json' with { type: 'json' };
import { PATHS, onPath, pathDistance, besidePath } from '../core/paths.ts';
import { SITES } from '../core/terrain.ts';
import { type Site, siteDistance } from '../core/clearings.ts';
import { landFor, movedForSites } from './sites.ts';
import FUNGI from '../../content/rules/fungi.json' with { type: 'json' };
import GIANTS from '../../content/world/giants.json' with { type: 'json' };
import augie from '../../content/cast/augie.json' with { type: 'json' };
import bagel from '../../content/cast/bagel.json' with { type: 'json' };
import bernardo from '../../content/cast/bernardo.json' with { type: 'json' };
import hank from '../../content/cast/hank.json' with { type: 'json' };
import lune from '../../content/cast/lune.json' with { type: 'json' };
import simone from '../../content/cast/simone.json' with { type: 'json' };

/** The underside of a giant mushroom's cap, where fairies gather: its centre and radius. */
export interface ShroomTop {
  p: THREE.Vector3;
  r: number;
  /** Where small mushrooms scatter round, if not under p: a giant that stood back for a site (src/core/clearings.ts)
   * keeps its scatter where it was drawn, so the seeded stream after it (and every giant placed later) is unchanged. */
  scatter?: { x: number; z: number };
}
export type ShroomType = 'dome' | 'amanita' | 'parasol' | 'bell' | 'funnel';
/** A stem's radius profile along its height (t: 0 at the foot, 1 at the cap). */
type Profile = (t: number) => number;
/** A point on a cap's surface at t: [radius, height, normal radius, normal height]. */
type CapProfile = (t: number) => [number, number, number, number];
let stemMat: THREE.MeshLambertMaterial,
  gillMat: THREE.MeshBasicMaterial,
  gillMatT: THREE.MeshBasicMaterial,
  capMats: THREE.MeshStandardMaterial[],
  amanitaMat: THREE.MeshStandardMaterial,
  parasolMat: THREE.MeshStandardMaterial,
  bellMat: THREE.MeshStandardMaterial,
  funnelMat: THREE.MeshStandardMaterial,
  spotM: THREE.Matrix4[],
  spotW: THREE.Matrix4[],
  shroomTops: ShroomTop[],
  MODEL_FOR: Record<ShroomType, string[]>,
  cStemDk: THREE.Color,
  cStemLt: THREE.Color,
  cStemTop: THREE.Color,
  stc: THREE.Color;
function capStd(
  c: THREE.ColorRepresentation,
  e: THREE.ColorRepresentation,
  ei = 0.7,
): THREE.MeshStandardMaterial {
  return psy(
    new T.MeshStandardMaterial({
      color: C(c),
      roughness: 0.55,
      emissive: C(e),
      emissiveIntensity: ei,
      side: T.DoubleSide,
    }),
  );
}
/** Solid circles that would reach a trail (0.3 m margin), an NPC's route leg (0.5 m), a ground fungi spot (0.6 m), within 2 m of a bridge's end or 3 m of a place: shrunk
 * until they don't, but never below `rMin` (today's stem circle). Batch 1 giants are wider at the foot than the old
 * models; this keeps their new solids off the routes. Each shrink is kept for the review (__h.giantShrinks). */
/** Where each giant's stem stands and how wide it is: x, z, radius. */
export const giantStems: [number, number, number][] = [];
export const giantShrinks: { x: number; z: number; from: number; to: number }[] = [];
const ENDS = PATHS.bridges.flatMap((b) => [b.a, b.b]);
const SPOTS = PLACES.places.filter((p) => p.id !== 'river');
/** Every NPC's route legs (spot to spot, round the loop; npcs.md §5.5): NPCs walk them, so solids stay off them. */
const LEGS: [number, number, number, number][] = [augie, bagel, bernardo, hank, lune, simone].flatMap((c) => {
  const sp: { x: number; z: number }[] = 'spots' in c && Array.isArray(c.spots) ? c.spots : [];
  return sp.length < 2
    ? []
    : sp.map((a, i): [number, number, number, number] => {
        const b = sp[(i + 1) % sp.length] ?? a;
        return [a.x, a.z, b.x, b.z];
      });
});
/** Fungi spots on the ground (content/rules/fungi.json; trunk growers sit on their stem by design): solids keep
 * 0.6 m clear, so each stays out of solids and reachable. */
const TRUNK = new Set(FUNGI.species.filter((f) => f.substrate === 'trunk').map((f) => f.id));
const FSPOTS = FUNGI.spots.flatMap((f) => {
  const a = f.at as { world?: string; x: number; z: number } | undefined;
  return a && (a.world ?? 'land') === 'land' && !TRUNK.has(f.species) ? [a] : [];
});
function legDist(x: number, z: number, [ax, az, bx, bz]: [number, number, number, number]): number {
  const dx = bx - ax,
    dz = bz - az,
    L = dx * dx + dz * dz;
  const t = L > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L)) : 0;
  return Math.hypot(x - ax - t * dx, z - az - t * dz);
}
function clear(x: number, z: number, r: number): boolean {
  if (LEGS.some((l) => legDist(x, z, l) < r + 0.5)) return false;
  if (FSPOTS.some((f) => Math.hypot(f.x - x, f.z - z) < r + 0.6)) return false;
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * 6.283,
      px = x + Math.cos(a) * r,
      pz = z + Math.sin(a) * r;
    if (onPath(px, pz, 0.3)) return false;
  }
  if (onPath(x, z, 0.3)) return false;
  return (
    ENDS.every(([ex, ez]) => Math.hypot(ex - x, ez - z) >= r + 2) &&
    SPOTS.every((p) => Math.hypot(p.x - x, p.z - z) >= r + 3)
  );
}
/** A hash of a position in [0, 1): each giant's own pick within its zone, the same on every load. */
function hash01(x: number, z: number, k: number): number {
  const h = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453;
  return h - Math.floor(h);
}
/** How far (x, z) is from the nearest trail or NPC route leg, and from the nearest place (its edge, 3 m out) or
 * bridge end. */
function routeDistance(x: number, z: number): { trail: number; place: number } {
  const trail = pathDistance(x, z) - PATHS.width / 2;
  const legs = Math.min(...LEGS.map((l) => legDist(x, z, l)));
  const ends = Math.min(...ENDS.map(([ex, ez]) => Math.hypot(ex - x, ez - z)));
  const places = Math.min(...SPOTS.map((p) => Math.hypot(p.x - x, p.z - z) - 3));
  return { trail: Math.min(trail, legs), place: Math.min(ends, places) };
}
const lerpR = (r: readonly number[], t: number): number => (r[0] ?? 0) + ((r[1] ?? 0) - (r[0] ?? 0)) * t;
const DANCE = PLACES.places.find((p) => p.id === GIANTS.ring.place) ?? { x: 0, z: 0 };
/** Every giant's height and the zone it reads as, for the review and the tests (__h.giantHeights). */
const OLD_HEIGHTS = typeof location !== 'undefined' && /[?&]heights=old\b/.test(location.search);
export const giantHeights: { x: number; z: number; h: number; zone: string; was: number; type: string }[] =
  [];
/** A giant's height from where it stands (content/world/giants.json): tallest along the river and round the dance
 * ground's edge, medium in the meadow and beside the dance floor, shorter in the dark grove, small near routes and
 * places. Blended across zone edges; the giant's own pick within a zone comes from its position. */
export function giantHeight(x: number, z: number): { h: number; zone: string } {
  const Z = GIANTS.zones,
    t = hash01(x, z, 1);
  const bank = Math.abs(x - rx(z)) - rw(z);
  const wRiver = 1 - sstep(GIANTS.riverBand[0] ?? 8, GIANTS.riverBand[1] ?? 14, bank);
  const wGrove = 1 - sstep(GIANTS.groveZ[0] ?? -10, GIANTS.groveZ[1] ?? -4, z);
  const dd = Math.hypot(x - DANCE.x, z - DANCE.z);
  const R = GIANTS.ring;
  const wEdge = sstep(R.floor, R.edge[0] ?? 10, dd) * (1 - sstep(R.edge[1] ?? 18, R.fade, dd));
  const wFloor = 1 - sstep(R.floor, R.edge[0] ?? 10, dd);
  let h = lerpR(Z.meadow, t),
    zone = 'meadow';
  h = lerp(h, lerpR(Z.river, t), wRiver * (1 - wGrove));
  h = lerp(h, lerpR(Z.grove, t), wGrove);
  h = lerp(h, lerpR(Z.ringEdge, t), wEdge);
  h = lerp(h, lerpR(Z.danceFloor, t), wFloor);
  const best = Math.max(wRiver * (1 - wGrove), wGrove, wEdge, wFloor);
  if (best > 0.5)
    zone = best === wFloor ? 'danceFloor' : best === wEdge ? 'ringEdge' : best === wGrove ? 'grove' : 'river';
  // beside a trail: medium at most (river giants line the bank trails); by a place or a bridge end: small
  const rd = routeDistance(x, z);
  const side = 1 - sstep(GIANTS.near.trails[0] ?? 1, GIANTS.near.trails[1] ?? 5, rd.trail);
  if (h > lerpR(Z.trailside, t)) h = lerp(h, lerpR(Z.trailside, t), side);
  if (side > 0.5) zone = 'trailside';
  const near = 1 - sstep(GIANTS.near.places[0] ?? 3, GIANTS.near.places[1] ?? 10, rd.place);
  h = lerp(h, lerpR(Z.near, t), near);
  if (near > 0.5) zone = 'near';
  return { h: Math.min(GIANTS.clamp[1] ?? 41, Math.max(GIANTS.clamp[0] ?? 7, h)), zone };
}
/** Bridge decks, sampled every metre, and places: no giant's cap hangs over one lower than overhang.clear above it. */
const LANDMARKS: [number, number][] = [
  ...PATHS.bridges.flatMap((b) => {
    const n = Math.max(1, Math.ceil(Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1])));
    return Array.from({ length: n + 1 }, (_, i): [number, number] => [
      b.a[0] + ((b.b[0] - b.a[0]) * i) / n,
      b.a[1] + ((b.b[1] - b.a[1]) * i) / n,
    ]);
  }),
  ...SPOTS.map((p): [number, number] => [p.x, p.z]),
];
/** Whether a giant of height sc at (x, z), cap reaching capR × sc around its gill at gillY × sc, hangs low over a
 * bridge deck or a place. */
function overhangs(x: number, z: number, sc: number, capR: number, gillY: number, off = 0): boolean {
  // as the world measures it (giantOverhangs): the cap may sit off the stem by its gill's offset, turned any way, and
  // its underside counts from the landmark's own ground
  const y = H(x, z) + gillY * sc;
  return LANDMARKS.some(
    ([lx, lz]) => Math.hypot(lx - x, lz - z) < (capR + off) * sc && y - H(lx, lz) < GIANTS.overhang.clear,
  );
}
/** Giants moved off a landmark (Azia): where they were drawn, and where they stand. */
export const giantMoves: { from: [number, number]; to: [number, number]; site?: boolean }[] = [];
/** A giant whose cap would hang low over a bridge deck or a place even at the smallest height steps away from it,
 * a quarter metre at a time, just far enough to clear (Azia: "a few metres, just enough to clear"). */
function clearSpot(x: number, z: number, capR: number, gillY: number, off: number): [number, number] {
  const sc = GIANTS.clamp[0] ?? 7,
    x0 = x,
    z0 = z;
  for (let k = 0; k < 60 && overhangs(x, z, sc, capR, gillY, off); k++) {
    let best: [number, number] = [x, z + 1],
      bd = Infinity;
    for (const [lx, lz] of LANDMARKS) {
      const d = Math.hypot(lx - x, lz - z);
      if (d < (capR + off) * sc && d < bd) [best, bd] = [[lx, lz], d];
    }
    const d = bd || 1;
    x += ((x - best[0]) / d) * 0.25;
    z += ((z - best[1]) / d) * 0.25;
  }
  if (x !== x0 || z !== z0) giantMoves.push({ from: [x0, z0], to: [x, z] });
  return [x, z];
}
/** Why a giant at (x, z) may not stand there for a site (src/core/clearings.ts): its stem is inside the site or, where
 * the site keeps stems out, within keepOut of it (the stem taken as a quarter of the giant's height across), or its cap
 * reaches over the site lower than its overhead. */
function siteBlock(x: number, z: number, capR: number, gillY: number, off: number): Site | null {
  for (const st of SITES) {
    const d = siteDistance(st, x, z);
    if (d > 60) continue;
    const sc = giantHeight(x, z).h;
    if (d < (st.keepOut > 0 ? st.keepOut + 0.25 * sc : 0)) return st;
    if (st.overhead > 0 && d < (capR + off) * sc && H(x, z) + gillY * sc - H(st.x, st.z) < st.overhead)
      return st;
  }
  return null;
}
/** A giant in a site's way lands where src/world/sites.ts says (the chess clearings). */
function standClear(x: number, z: number, capR: number, gillY: number, off: number): [number, number] {
  const [nx, nz] = landFor(x, z, 0.2 * giantHeight(x, z).h, (a, b) => siteBlock(a, b, capR, gillY, off));
  if (nx !== x || nz !== z) giantMoves.push({ from: [x, z], to: [nx, nz], site: true });
  return [nx, nz];
}
/** For the tests: giants whose cap still hangs low over a bridge deck or a place (should be none). */
export function giantOverhangs(): [number, number][] {
  return shroomTops
    .filter((t) =>
      LANDMARKS.some(
        ([lx, lz]) => Math.hypot(lx - t.p.x, lz - t.p.z) < t.r && t.p.y - H(lx, lz) < GIANTS.overhang.clear,
      ),
    )
    .map((t) => [t.p.x, t.p.z]);
}
function fit(x: number, z: number, r: number, rMin: number): number {
  if (clear(x, z, r)) return r;
  let lo = rMin,
    hi = r;
  for (let i = 0; i < 12; i++) {
    const m = (lo + hi) / 2;
    if (clear(x, z, m)) lo = m;
    else hi = m;
  }
  giantShrinks.push({ x, z, from: r, to: lo });
  return lo;
}
/** A giant's stalk colours: its type's, shifted by where it grows and how old it is (Azia): old giants by the river
 * paler and creamier, grove giants darker and cooler with mossy grey-green at the foot, and a small shift of its own,
 * all from its position (no draws from the seeded stream, so the same giant is the same colour on every load). */
function stalkFor(
  [top, base]: [THREE.Color, THREE.Color],
  x: number,
  z: number,
  s: number,
): [THREE.Color, THREE.Color] {
  const CREAM = C('#f4e8d2'),
    COOL = C('#6f8a92'),
    MOSS = C('#6f8566');
  const t = top.clone(),
    b = base.clone();
  const age = sstep(8, 22, s), // the biggest are the oldest
    river = 1 - sstep(10, 22, Math.abs(x - rx(z))),
    grove = 1 - sstep(-14, -4, z);
  const pale = 0.35 * river * (0.4 + 0.6 * age);
  t.lerp(CREAM, pale);
  b.lerp(CREAM, pale * 0.7);
  t.lerp(COOL, 0.18 * grove).multiplyScalar(1 - 0.15 * grove);
  b.lerp(MOSS, 0.45 * grove).multiplyScalar(1 - 0.2 * grove);
  const h = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453,
    k = 1 + 0.08 * (h - Math.floor(h) - 0.5);
  return [t.multiplyScalar(k), b.multiplyScalar(k)];
}
/** Batch 1's spotted giant in its 1 m space: its main gill's offset and its cap radius (src/world/models.ts
 * measureGiant on assets/models/giants/giant-mushroom-spotted.glb). */
const SPOTTED_UNDER = { gx: -0.038193541765213015, gy: 0.547002124786377, capR: 0.39438948902501064 };
function shroomModel(models: Models, x: number, z: number, s: number, type: ShroomType): void {
  const M = models[pick(MODEL_FOR[type] || MODEL_FOR.dome)];
  if (!M || !M.gill || M.capR === undefined) throw new Error(`mushroom model for ${type} is incomplete`);
  const gill = M.gill,
    capR0 = M.capR,
    o = M.root.clone();
  // the Moonbell stands where the red spotted giant would have: that giant's place, height and overhang are worked
  // out with its measurements (SPOTTED_UNDER), and then the Moonbell is drawn at its own height
  const gv = M.fixedH ? new T.Vector3(SPOTTED_UNDER.gx, SPOTTED_UNDER.gy, 0) : gill,
    cv = M.fixedH ? SPOTTED_UNDER.capR : capR0;
  const off = Math.hypot(gv.x, gv.z);
  if (!OLD_HEIGHTS) [x, z] = clearSpot(x, z, cv, gv.y, off);
  const drawnX = x,
    drawnZ = z;
  if (!OLD_HEIGHTS) [x, z] = standClear(x, z, cv, gv.y, off);
  const y = H(x, z),
    j = rand(0.85, 1.05),
    sc0 = s * j; // still drawn, so the seeded stream (and everything placed after) stays the same
  // heights by location (content/world/giants.json); ?heights=old keeps the old random ones, for comparison
  let sc = sc0;
  if (!OLD_HEIGHTS) {
    const g = giantHeight(x, z);
    sc = g.h;
    // a cap must not hang low over a bridge deck or a place: shrink until it clears (to 7 m at least)
    while (sc > (GIANTS.clamp[0] ?? 7) && overhangs(x, z, sc, cv, gv.y, off))
      sc = Math.max(GIANTS.clamp[0] ?? 7, sc - 0.5);
  }
  // the height its zone gives (for the Moonbell, the spotted giant's): small mushrooms scatter under that cap
  const scV = sc;
  if (!OLD_HEIGHTS) {
    // some kinds stand shorter than their zone (giants.json kindScale: the green parasol, Azia)
    const k = (GIANTS.kindScale as Record<string, number | string>)[type];
    if (typeof k === 'number') sc = Math.max(GIANTS.clamp[0] ?? 7, sc * k);
    giantHeights.push({ x, z, h: sc, zone: giantHeight(x, z).zone, was: sc0, type });
  }
  if (M.fixedH) sc = M.fixedH * (1 + (j - 0.95) * 0.5); // the Moonbell keeps its own 5.5 m (±5%)
  o.scale.setScalar(sc);
  // a giant standing in a path steps aside (Azia: nothing on the paths). After its draws, and its cap's scatter spot
  // (shroomTops) stays where it was, so the rest of the seeded world doesn't move.
  const [px, pz] = besidePath(x, z, M.stemR * sc * 1.8, (a, b) => Math.abs(a - rx(b)) - rw(b) > 1);
  o.position.set(px, px === x && pz === z ? y - sc * 0.02 : H(px, pz) - sc * 0.02, pz);
  o.rotation.y = R() * 6.28;
  if (!OLD_HEIGHTS) {
    // grove giants lean a little, gnarled (up to groveTilt degrees, from their position)
    const lean =
      ((GIANTS.groveTilt * Math.PI) / 180) * (1 - sstep(GIANTS.groveZ[0] ?? -10, GIANTS.groveZ[1] ?? -4, z));
    o.rotation.x = (hash01(x, z, 2) * 2 - 1) * lean;
    o.rotation.z = (hash01(x, z, 3) * 2 - 1) * lean;
  }
  scene.add(o);
  o.updateMatrixWorld(true);
  const under = gill.clone().applyMatrix4(o.matrixWorld),
    capR = capR0 * sc,
    col = C('#ff9a6a');
  // the Moonbell's pale lavender gills glow cool
  // the gills light from inside (Azia's pick): the glow pool takes their middle colour
  const glowC = GILL_LOOK
    ? C(GILL_LOOK.c[1])
    : M.fixedH
      ? C('#a8b4ff')
      : type === 'bell'
        ? C('#5fe0d8')
        : type === 'funnel'
          ? C('#ffc060')
          : col;
  // the Moonbell's glow is softer, so its painted gill stripes stay lines
  const gk = M.fixedH ? 0.45 : 1;
  anchors.push({ p: under, r: capR * 4.5, i: 2.6 * gk, c: glowC });
  glowPts.push([
    under.x,
    under.y + capR * 0.15,
    under.z,
    glowC.r * 0.9 * gk,
    glowC.g * 0.5 * gk,
    glowC.b * 0.4 * gk,
    capR * 2.2,
  ]);
  if (M.fixedH || sc !== scV) {
    // small mushrooms still scatter under the cap the zone gave (for the Moonbell, the red spotted giant's), so the
    // world around stays as it was
    const v = new T.Object3D();
    v.position.set(x, y - scV * 0.02, z);
    v.rotation.copy(o.rotation);
    v.scale.setScalar(scV);
    v.updateMatrix();
    shroomTops.push({ p: gv.clone().applyMatrix4(v.matrix), r: cv * scV });
  } else shroomTops.push({ p: under.clone().add(new T.Vector3(x - px, 0, z - pz)), r: capR });
  const top = shroomTops[shroomTops.length - 1];
  if (top && (drawnX !== x || drawnZ !== z))
    top.scatter = { x: top.p.x + drawnX - x, z: top.p.z + drawnZ - z };
  // today's models: the stem circle as it always was; batch 1 giants: their own, kept off routes (fit)
  const r0 = 0.07 * sc * 1.8;
  const stemCol = M.feet ? fit(px, pz, M.stemR * sc * 1.8, r0) : M.stemR * sc * 1.8;
  colliders.push([px, pz, stemCol]);
  giantStems.push([px, pz, stemCol]);
  // batch 1 giants: the other caps glow too, and side stems and small mushrooms are solid where they meet the ground
  // (no draws from the seeded stream here, so nothing else in the world moves)
  for (const g of M.gills ?? []) {
    const u = g.clone().applyMatrix4(o.matrixWorld);
    glowPts.push([u.x, u.y, u.z, glowC.r * 0.6, glowC.g * 0.34, glowC.b * 0.27, capR * 0.9]);
  }
  if (M.stalk) {
    const st = stalkFor(M.stalk, x, z, s);
    o.traverse((m) => {
      m.userData.stalk = st;
      m.onBeforeRender = stalkTint;
    });
  }
  for (const [fx, fz, fr] of M.feet ?? []) {
    const f = new T.Vector3(fx, 0, fz).applyMatrix4(o.matrixWorld);
    const r = fit(f.x, f.z, fr * sc, 0);
    if (r > 0.05) colliders.push([f.x, f.z, r]);
  }
  // camera part C (decisions/2026-12-16-visuals-camera-colliders.md): side caps and low gills at eye height are solid
  // too, so the eye never pushes into them. Only for the giants with their own feet (batch 1 and the Moonbell).
  if (M.feet)
    for (const [cx, cz, cr] of eyeBand(M, o, px, pz, stemCol)) {
      const r = fit(cx, cz, cr, 0);
      if (r > 0.1) colliders.push([cx, cz, r]);
    }
}
/** Eye height above the ground, metres: the band a standing or crouching eye sweeps. */
export const EYE_BAND: readonly [number, number] = [0.4, 1.4];
const bandVerts = new WeakMap<object, Float32Array>();
/** The model's vertices in its root's space (every 3rd one: plenty for a footprint), measured once per model. */
function modelVerts(M: { root: THREE.Object3D }): Float32Array {
  let v = bandVerts.get(M.root);
  if (v) return v;
  const out: number[] = [],
    p = new T.Vector3(),
    inv = new T.Matrix4().copy(M.root.matrixWorld).invert();
  M.root.updateMatrixWorld(true);
  M.root.traverse((m) => {
    const g = (m as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
    if (!(m as THREE.Mesh).isMesh || !g?.attributes.position) return;
    const pos = g.attributes.position,
      mw = new T.Matrix4().multiplyMatrices(inv, m.matrixWorld);
    for (let i = 0; i < pos.count; i += 3) {
      p.fromBufferAttribute(pos, i).applyMatrix4(mw);
      out.push(p.x, p.y, p.z);
    }
  });
  v = new Float32Array(out);
  bandVerts.set(M.root, v);
  return v;
}
/** Circles (world x, z, r) round the parts of this placed giant that stand in the eye band outside its stem circle. */
function eyeBand(
  M: { root: THREE.Object3D },
  o: THREE.Object3D,
  x: number,
  z: number,
  stemR: number,
): [number, number, number][] {
  const v = modelVerts(M),
    CELL = 0.4,
    p = new T.Vector3(),
    cells = new Map<string, [number, number][]>();
  for (let i = 0; i < v.length; i += 3) {
    p.fromArray(v, i).applyMatrix4(o.matrixWorld);
    const up = p.y - o.position.y;
    if (up < EYE_BAND[0] || up > EYE_BAND[1] || Math.hypot(p.x - x, p.z - z) < stemR + 0.05) continue;
    const k = `${Math.floor(p.x / CELL)},${Math.floor(p.z / CELL)}`;
    const c = cells.get(k);
    if (c) c.push([p.x, p.z]);
    else cells.set(k, [[p.x, p.z]]);
  }
  // join touching cells into clumps; one circle each
  const seen = new Set<string>(),
    out: [number, number, number][] = [];
  for (const k0 of cells.keys()) {
    if (seen.has(k0)) continue;
    const pts: [number, number][] = [],
      todo = [k0];
    seen.add(k0);
    while (todo.length) {
      const k = todo.pop() ?? '';
      pts.push(...(cells.get(k) ?? []));
      const [i = 0, j = 0] = k.split(',').map(Number);
      for (const [di = 0, dj = 0] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
        [1, 1],
        [-1, -1],
        [1, -1],
        [-1, 1],
      ]) {
        const n = `${i + di},${j + dj}`;
        if (cells.has(n) && !seen.has(n)) {
          seen.add(n);
          todo.push(n);
        }
      }
    }
    let cx = 0,
      cz = 0;
    for (const [a, b] of pts) {
      cx += a;
      cz += b;
    }
    cx /= pts.length;
    cz /= pts.length;
    let r = 0;
    for (const [a, b] of pts) r = Math.max(r, Math.hypot(a - cx, b - cz));
    out.push([cx, cz, r + 0.05]);
  }
  return out;
}
function stemGeo(
  sh: number,
  sr: number,
  bend: number,
  prof: Profile,
  c1 = cStemLt,
  c2 = cStemTop,
): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    pts.push(new T.Vector2(sr * prof(t), t * sh));
  }
  const sg = new T.LatheGeometry(pts, 20),
    sp = sg.getAttribute('position'),
    sc: number[] = [];
  for (let i = 0; i < sp.count; i++) {
    const t = sp.getY(i) / sh;
    sp.setX(i, sp.getX(i) + bend * t * t);
    stc
      .copy(cStemDk)
      .lerp(c1, sstep(0, 0.45, t))
      .lerp(c2, sstep(0.85, 1, t));
    sc.push(stc.r, stc.g, stc.b);
  }
  sg.setAttribute('color', new T.Float32BufferAttribute(sc, 3));
  sg.computeVertexNormals();
  return sg;
}
function addSpots(
  arr: THREE.Matrix4[],
  cap: THREE.Object3D,
  n: number,
  R0: number,
  Hc: number,
  prof: CapProfile,
  sz: [number, number],
): void {
  for (let i = 0; i < n; i++) {
    const t = rand(0.12, 0.85),
      th = R() * 6.28,
      [r, y, nr, ny] = prof(t);
    const m = new T.Matrix4().compose(
      V(Math.cos(th) * r, y, Math.sin(th) * r),
      new T.Quaternion().setFromUnitVectors(
        V(0, 1, 0),
        V(Math.cos(th) * nr, ny, Math.sin(th) * nr).normalize(),
      ),
      V(1, 0.35, 1).multiplyScalar(R0 * rand(sz[0], sz[1])),
    );
    arr.push(new T.Matrix4().multiplyMatrices(cap.matrixWorld, m));
  }
}
function bigShroom(x: number, z: number, s: number, type: ShroomType = 'dome'): void {
  if (G.MODELS) {
    shroomModel(G.MODELS, x, z, s, type);
    return;
  }
  const y = H(x, z);
  const g = new T.Group();
  g.position.set(x, y - 0.4, z);
  g.rotation.y = R() * 6.28;
  scene.add(g);
  if (type === 'bell') {
    for (let k = 0; k < Math.floor(rand(3, 6)); k++) {
      const ss = s * rand(0.55, 1),
        a = R() * 6.28,
        o = rand(0, 0.08) * s;
      bellOne(g, Math.cos(a) * o, Math.sin(a) * o, ss, (R() - 0.5) * 0.3 * ss);
    }
    colliders.push([x, z, s * 0.12]);
    return;
  }
  // (same order as before: the random stream is called sh, sr, bend, R0, Hc)
  let sh = s * rand(0.8, 1),
    sr = s * 0.055 * rand(0.8, 1.2);
  const bend = s * rand(-0.14, 0.14);
  let R0 = s * rand(0.36, 0.48),
    Hc = R0 * rand(0.42, 0.6);
  let prof: Profile = (t) => 1 + 1.5 * Math.pow(1 - t, 4) - 0.15 * t + 0.05 * Math.sin(t * 20),
    c1 = cStemLt,
    c2 = cStemTop;
  if (type === 'parasol') {
    sh = s * rand(1, 1.2);
    sr = s * 0.035;
    R0 = s * rand(0.42, 0.52);
    Hc = R0 * 0.2;
    prof = (t) => 1 + 1.8 * Math.pow(1 - t, 6) - 0.2 * t + 0.08 * (t > 0.62 && t < 0.68 ? 6 : 0);
    c2 = C('#e8d8c0');
  }
  if (type === 'amanita') {
    sr = s * 0.065;
    prof = (t) => 1 + 2.6 * Math.exp(-t * 14) - 0.12 * t + (Math.abs(t - 0.72) < 0.03 ? 0.35 : 0);
    c1 = C('#f4f0ea');
    c2 = C('#fff6ea');
    Hc = R0 * rand(0.38, 0.5);
  }
  if (type === 'funnel') {
    sh = s * rand(0.6, 0.8);
    sr = s * 0.07;
    R0 = s * rand(0.34, 0.42);
    Hc = R0 * 0.7;
    prof = (t) => 1 + 0.6 * Math.pow(1 - t, 3) + Math.pow(t, 6) * 3.5;
    c1 = C('#f0a040');
    c2 = C('#ffc060');
  }
  g.add(new T.Mesh(stemGeo(sh, sr, bend, prof, c1, c2), stemMat));
  const cap = new T.Group();
  cap.position.set(bend, sh, 0);
  cap.rotation.set(rand(-0.12, 0.12), 0, (-bend / sh) * 0.8 + rand(-0.08, 0.08));
  g.add(cap);
  let under = V(0, -Hc * 0.9, 0),
    cp: THREE.Vector2[] = [];
  if (type === 'dome' || type === 'amanita') {
    for (let i = 0; i <= 16; i++) {
      const a = ((i / 16) * Math.PI) / 2;
      cp.push(new T.Vector2(R0 * Math.sin(a) * (1 + (0.05 * i) / 16), Hc * Math.pow(Math.cos(a), 0.75)));
    }
    cp.push(new T.Vector2(R0 * 1.04, -Hc * 0.06), new T.Vector2(R0 * 0.99, -Hc * 0.12));
    cap.add(new T.Mesh(new T.LatheGeometry(cp, 48), type === 'amanita' ? amanitaMat : pick(capMats)));
    const gp: THREE.Vector2[] = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      gp.push(new T.Vector2(lerp(sr * 0.8, R0 * 0.985, t), lerp(-Hc * 0.38, -Hc * 0.1, Math.sqrt(t))));
    }
    cap.add(new T.Mesh(new T.LatheGeometry(gp, 64), gillMat));
    g.updateMatrixWorld(true);
    const pr: CapProfile = (t) => {
      const a = (t * Math.PI) / 2;
      return [R0 * Math.sin(a) * (1 + 0.05 * t), Hc * Math.pow(Math.cos(a), 0.75), Math.sin(a), Math.cos(a)];
    };
    if (type === 'amanita') addSpots(spotW, cap, Math.floor(rand(25, 45)), R0, Hc, pr, [0.035, 0.08]);
    else addSpots(spotM, cap, Math.floor(rand(10, 30)), R0, Hc, pr, [0.03, 0.06]);
  } else if (type === 'parasol') {
    const pp: Pt[] = [
      [0, 1.5],
      [0.08, 1.45],
      [0.18, 1.1],
      [0.4, 0.75],
      [0.7, 0.35],
      [1, 0],
      [0.99, -0.12],
    ];
    cp = pp.map(([r, h]) => new T.Vector2(R0 * r, Hc * h));
    cap.add(new T.Mesh(new T.LatheGeometry(cp, 56), parasolMat));
    const gp: THREE.Vector2[] = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      gp.push(new T.Vector2(lerp(sr * 1.2, R0 * 0.98, t), lerp(-Hc * 0.25, -Hc * 0.1, t)));
    }
    cap.add(new T.Mesh(new T.LatheGeometry(gp, 64), gillMat));
    g.updateMatrixWorld(true);
    under = V(0, -Hc * 0.6, 0);
    addSpots(
      spotM,
      cap,
      Math.floor(rand(40, 70)),
      R0,
      Hc,
      (t) => [R0 * lerp(0.15, 0.95, t), Hc * lerp(1.15, 0.05, t), 0.3, 1],
      [0.02, 0.04],
    );
  } else if (type === 'funnel') {
    const n = 48;
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      cp.push(new T.Vector2(R0 * (0.05 + t), Hc * (Math.pow(t, 1.6) * 0.9 - 0.05)));
    }
    const fg = new T.LatheGeometry(cp, n),
      p = fg.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const X = p.getX(i),
        Z = p.getZ(i),
        r = Math.hypot(X, Z);
      p.setY(i, p.getY(i) + Math.sin(Math.atan2(Z, X) * 7) * Hc * 0.12 * Math.pow(r / R0, 3));
    }
    fg.computeVertexNormals();
    cap.add(new T.Mesh(fg, funnelMat));
    under = V(0, Hc * 0.2, 0);
    g.updateMatrixWorld(true);
  }
  under.applyMatrix4(cap.matrixWorld);
  const col = type === 'amanita' ? C('#ff6a40') : type === 'funnel' ? C('#ffc050') : C('#ff9a55');
  anchors.push({ p: under, r: R0 * 4.5, i: 2.6, c: col });
  glowPts.push([under.x, under.y + Hc * 0.4, under.z, col.r * 0.9, col.g * 0.5, col.b * 0.4, R0 * 2.4]);
  shroomTops.push({ p: under, r: R0 });
  colliders.push([x, z, sr * 1.7]);
}
function bellOne(g: THREE.Object3D, ox: number, oz: number, s: number, bend: number): void {
  const sh = s,
    sr = s * 0.03,
    R0 = s * 0.15,
    Hc = R0 * 1.7;
  const st = stemGeo(sh, sr, bend, (t) => 1 + 0.8 * Math.pow(1 - t, 5), C('#c0f0e8'), C('#e0fff8'));
  st.translate(ox, 0, oz);
  g.add(new T.Mesh(st, stemMat));
  const cap = new T.Group();
  cap.position.set(ox + bend, sh, oz);
  cap.rotation.set(rand(-0.2, 0.2), 0, rand(-0.2, 0.2));
  g.add(cap);
  const cp: THREE.Vector2[] = [];
  for (let i = 0; i <= 14; i++) {
    const a = i / 14;
    cp.push(new T.Vector2(R0 * (Math.pow(a, 0.6) + (a > 0.85 ? (a - 0.85) * 0.8 : 0)), Hc * (1 - a)));
  }
  cap.add(new T.Mesh(new T.LatheGeometry(cp, 32), bellMat));
  const gp: THREE.Vector2[] = [];
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    gp.push(new T.Vector2(lerp(sr, R0 * 0.97, t), lerp(Hc * 0.55, 0.02, t)));
  }
  cap.add(new T.Mesh(new T.LatheGeometry(gp, 40), gillMatT));
  g.updateMatrixWorld(true);
  const u = V(0, Hc * 0.1, 0).applyMatrix4(cap.matrixWorld);
  glowPts.push([u.x, u.y, u.z, 0.2, 1.2, 1.1, R0 * 3]);
  anchors.push({ p: u, r: R0 * 6, i: 1.8, c: C('#40ffe0') });
  shroomTops.push({ p: u, r: R0 });
}
export function initMushrooms1(): void {
  // giant mushrooms of several species
  stemMat = new T.MeshLambertMaterial({ vertexColors: true });
  gillMat = new T.MeshBasicMaterial({
    map: gillTex,
    color: new T.Color(1.55, 0.95, 0.85),
    side: T.DoubleSide,
  });
  gillMatT = new T.MeshBasicMaterial({ map: gillTex, color: new T.Color(0.6, 2.4, 2.2), side: T.DoubleSide });
  capMats = ['#9c8ad4', '#a896dc', '#8c7cc6', '#b39ad4', '#8270bc', '#b48cc8'].map((c) =>
    capStd(c, '#3a2058', 0.55),
  );
  amanitaMat = capStd('#e0202c', '#5a0614', 0.9);
  parasolMat = capStd('#c8a07c', '#3a2014');
  bellMat = capStd('#40e8d8', '#0a7a7a', 1.3);
  funnelMat = capStd('#ffaa30', '#7a3a08', 1.1);
  spotM = [];
  spotW = [];
  shroomTops = [];
  giantShrinks.length = 0;
  movedForSites.length = 0;
  giantHeights.length = 0;
  giantMoves.length = 0;
  // a painted giant mushroom from the Blender set; s = its height in metres
  MODEL_FOR = {
    dome: ['a', 'b', 'c'],
    amanita: ['spotted'],
    parasol: ['parasol'],
    bell: ['bell'],
    funnel: ['funnel'],
  };
  cStemDk = C('#26372a');
  cStemLt = C('#ddd2ea');
  cStemTop = C('#ffcfa8');
  stc = new T.Color();
  (
    [
      [100, 16, 30, 'dome'],
      [83, -10, 19, 'amanita'],
      [86, 13, 16, 'funnel'],
      [70, -22, 24, 'parasol'],
      [58, 15, 26, 'dome'],
      [44, -12, 15, 'bell'],
      [30, 19, 28, 'amanita'],
      [15, -14, 21, 'parasol'],
      [0, 12, 18, 'dome'],
      [-15, -18, 30, 'amanita'],
      [-30, 10, 20, 'bell'],
      [-45, -11, 24, 'dome'],
      [-62, 16, 28, 'parasol'],
      [-78, -15, 19, 'funnel'],
      [-95, 12, 22, 'amanita'],
      [-110, -17, 29, 'dome'],
      [-125, 14, 20, 'bell'],
      [-140, -12, 22, 'parasol'],
      [116, 13, 14, 'bell'],
      [128, 15, 22, 'amanita'],
      [140, -15, 26, 'dome'],
    ] satisfies [number, number, number, ShroomType][]
  ).forEach(([z, dx, s, ty]) => {
    const w = rw(z) + 4.5;
    bigShroom(rx(z) + Math.sign(dx) * Math.max(Math.abs(dx), w), z, s, ty);
  });
  for (let i = 0; i < 54; i++) {
    const [x, z] = bankPt(3, 28);
    bigShroom(x, z, rand(5, 12), pick<ShroomType>(['dome', 'dome', 'amanita', 'parasol', 'bell', 'funnel']));
  }
  {
    const sg = new T.SphereGeometry(1, 8, 6);
    const a = new T.InstancedMesh(
      sg,
      new T.MeshLambertMaterial({ color: C('#3a2a5a'), emissive: C('#1a0f2a') }),
      spotM.length,
    );
    spotM.forEach((m, i) => a.setMatrixAt(i, m));
    a.frustumCulled = false;
    scene.add(a);
    const b = new T.InstancedMesh(
      sg,
      new T.MeshBasicMaterial({ color: new T.Color(1.5, 1.4, 1.3) }),
      spotW.length,
    );
    spotW.forEach((m, i) => b.setMatrixAt(i, m));
    b.frustumCulled = false;
    scene.add(b);
  }
}
export { capMats, amanitaMat, shroomTops };
