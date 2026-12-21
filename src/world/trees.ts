// Colossal trees, branches and the rocks and mossy cliff.
// (Split from the single-file client in P2; behaviour unchanged.)
import type * as THREE from 'three';
import { colliders, colorize, glowPts, taperTube } from '../render/materials.ts';
import { besidePath } from '../core/paths.ts';
import { C, H, R, T, V, bankPt, fbm, lerp, pick, rand, rw, rx, sstep, vn, type Pt } from './terrain.ts';
import { SITES, baseHeightAt } from '../core/terrain.ts';
import { reachBefore, siteDistance } from '../core/clearings.ts';
import { landFor } from './sites.ts';

/** A colossal tree: its foot, height, radius, which bank, and the trunk's centre at height fraction t. */
export interface Tree {
  x: number;
  z: number;
  y: number;
  h: number;
  r: number;
  side: number;
  at: (t: number) => THREE.Vector3;
  /** Where it was drawn, if it stood back for a site: choices that draw (the branches between banks) use this, so the
   * seeded stream after it is unchanged (decisions/2026-12-17-visuals-chess-sites.md). */
  drawn?: { x: number; z: number; y: number };
  /** Like at, but where it was drawn (on the terrain before sites were levelled). */
  atDrawn?: (t: number) => THREE.Vector3;
}
let cBark: THREE.Color,
  cBark2: THREE.Color,
  cMossT: THREE.Color,
  btc: THREE.Color,
  woodGeos: THREE.BufferGeometry[],
  trees: Tree[],
  curves: THREE.CatmullRomCurve3[],
  glowGeos: THREE.BufferGeometry[];
/** Branches from a tree that stood back for a site, as they were drawn (src/world/plants.ts counts vines on these). */
export const drawnCurves = new WeakMap<THREE.CatmullRomCurve3, THREE.CatmullRomCurve3>();
/** Bark colour at a vertex: dark bark, mossy where it faces up. */
function barkCol(x: number, y: number, z: number, ny: number): THREE.Color {
  btc.copy(cBark).lerp(cBark2, fbm(x * 0.3 + y * 0.2, z * 0.3));
  return btc.lerp(cMossT, sstep(0.3, 0.9, ny + fbm(x * 0.5, y * 0.5 + z * 0.5) * 0.6 - 0.2) * 0.85);
}
function tree(x: number, z: number, s: number): void {
  const h = rand(48, 80),
    r = rand(2.6, 5.2),
    ph = R() * 9;
  const drawnX = x,
    drawnZ = z;
  // a trunk in a site's way (its foot keepOut clear, at least 2 m), or where a giant moved for one now stands, lands
  // where src/world/sites.ts says; the same draws, in the same order (H draws nothing)
  [x, z] = landFor(
    x,
    z,
    r * 1.35,
    (a, b) => SITES.find((st) => siteDistance(st, a, b) < Math.max(st.keepOut, 2) + r * 1.35) ?? null,
  );
  const y = H(x, z) - 0.6;
  const off = (t: number): Pt => [
    (Math.sin(t * 3 + ph) - Math.sin(ph)) * r * 0.8,
    (Math.cos(t * 2.3 + ph) - Math.cos(ph)) * r * 0.6,
  ];
  // a trunk standing in a path steps aside (Azia: nothing on the paths). Only the trunk and its collider move: roots and
  // branches are drawn from where it grew, so the seeded world around it stays as it was
  const [tx, tz] = besidePath(x, z, r * 1.35, (a, b) => Math.abs(a - rx(b)) - rw(b) > 1);
  const g = new T.CylinderGeometry(r * 0.45, r, h, 30, 28, true);
  g.translate(0, h / 2, 0);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const yy = p.getY(i),
      t = yy / h;
    const X = p.getX(i),
      Z = p.getZ(i);
    const k =
      1 + 0.2 * Math.sin(Math.atan2(Z, X) * 5 + yy * 0.22 + ph) + 0.15 * vn(X * 0.7 + ph, yy * 0.3 + Z * 0.7);
    const o = off(t);
    p.setXYZ(i, X * k + o[0] + tx, yy + y, Z * k + o[1] + tz);
  }
  g.computeVertexNormals();
  woodGeos.push(colorize(g, barkCol));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.28 + R() * 0.6,
      // a root heading into a site stops half a metre short of it
      L = Math.min(rand(2.2, 3.8) * r, reachBefore(SITES, x, z, Math.cos(a), Math.sin(a), 3.8 * r, 0.5));
    const A = V(x + Math.cos(a) * r * 0.5, y + rand(2, 4.5), z + Math.sin(a) * r * 0.5),
      B = V(x + Math.cos(a) * L, 0, z + Math.sin(a) * L);
    B.y = H(B.x, B.z) - 0.4;
    const M = A.clone().lerp(B, 0.45);
    M.y = lerp(A.y, B.y, 0.25) + r * 0.25;
    const rc = new T.CatmullRomCurve3([
      A,
      M,
      B,
      B.clone().add(V(Math.cos(a) * r * 0.6, -1.2, Math.sin(a) * r * 0.6)),
    ]);
    roots.push({ curve: rc, r0: r * 0.46, r1: r * 0.06 });
    woodGeos.push(colorize(taperTube(rc, 20, 14, r * 0.46, r * 0.06), barkCol));
  }
  const tr: Tree = {
    x,
    z,
    y,
    h,
    r,
    side: s,
    ...(drawnX !== x || drawnZ !== z
      ? {
          drawn: { x: drawnX, z: drawnZ, y: baseHeightAt(drawnX, drawnZ) - 0.6 },
          atDrawn: (t: number) => {
            const o = off(t);
            return V(drawnX + o[0], baseHeightAt(drawnX, drawnZ) - 0.6 + t * h, drawnZ + o[1]);
          },
        }
      : {}),
    at: (t: number) => {
      const o = off(t);
      return V(x + o[0], y + t * h, z + o[1]);
    },
  };
  trees.push(tr);
  colliders.push([tx, tz, r * 1.35]);
  for (let i = 0; i < 2; i++) {
    const A = tr.at(rand(0.35, 0.75)),
      dir = -s,
      B = A.clone().add(V(dir * rand(9, 18), rand(3, 7), rand(-5, 5))),
      D = B.clone().add(V(dir * rand(3, 7), rand(-6, -2), rand(-3, 3)));
    const cv = new T.CatmullRomCurve3([
      A,
      A.clone()
        .lerp(B, 0.5)
        .add(V(0, 2, 0)),
      B,
      D,
    ]);
    curves.push(cv);
    {
      const br = r * rand(0.16, 0.24);
      woodGeos.push(colorize(taperTube(cv, 32, 12, br * 1.3, br * 0.55), barkCol));
    }
  }
  // shelf fungi climbing the trunk
  const nb = Math.floor(rand(0, 6));
  const bc = pick<[THREE.Color, THREE.Color]>([
    [C('#ff8a30'), C('#ffe080')],
    [C('#30e0d0'), C('#d0fff8')],
    [C('#c060ff'), C('#ffc0ff')],
  ]);
  for (let i = 0; i < nb; i++) {
    const t = rand(0.02, 0.25),
      c = tr.at(t),
      a = R() * 6.28,
      rr = r * (1 - 0.55 * t) * 1.05,
      sz = rand(0.8, 2.2) * (1 - t);
    const bg = new T.CylinderGeometry(sz, sz * 0.9, sz * 0.22, 18, 1, false, 0, Math.PI);
    bg.rotateY(-a);
    bg.translate(c.x + Math.cos(a) * rr * 0.85, c.y, c.z + Math.sin(a) * rr * 0.85);
    const cx = c.x + Math.cos(a) * rr * 0.85,
      cz = c.z + Math.sin(a) * rr * 0.85;
    glowGeos.push(
      colorize(bg, (X, Y, Z, ny) => {
        const k = Math.hypot(X - cx, Z - cz) / sz;
        return btc
          .copy(bc[0])
          .lerp(bc[1], sstep(0.6, 1, k))
          .multiplyScalar(0.5 + ny * 0.4 + sstep(0.8, 1, k) * 1.4);
      }),
    );
    if (i === 0)
      glowPts.push([
        cx + Math.cos(a) * sz * 0.6,
        c.y - 0.3,
        cz + Math.sin(a) * sz * 0.6,
        bc[0].r * 0.6,
        bc[0].g * 0.6,
        bc[0].b * 0.6,
        sz * 2.2,
      ]);
  }
}
// rocks and the mossy cliff
/** Rocks this big (radius, metres) stand only out at the edge of the hollow (Azia); smaller ones stay where drawn. */
const BIG_ROCK = 1.2;
/** Where the big ones go: this far from the river's middle, plus their own radius, so just outside where you can walk
 * (src/core/collide.ts keeps you within 38). */
const EDGE = 38.5;
function rock(drawnX: number, drawnZ: number, s: number, sy: number): void {
  // moved after its draws, so nothing else in the seeded world moves: big rocks to the edge, then (a boulder in a
  // site's way, or where something moved for one now stands) to where src/world/sites.ts says
  let x = s < BIG_ROCK ? drawnX : rx(drawnZ) + Math.sign(drawnX - rx(drawnZ)) * (EDGE + s),
    z = drawnZ;
  [x, z] = landFor(
    x,
    z,
    s * 0.95,
    (a, b) => SITES.find((st) => siteDistance(st, a, b) < 1 + s * 0.95) ?? null,
  );
  const g = new T.SphereGeometry(1, 40, 28),
    p = g.getAttribute('position'),
    ph = R() * 50;
  for (let i = 0; i < p.count; i++) {
    const v = V(p.getX(i), p.getY(i), p.getZ(i));
    const k = 0.75 + 0.5 * fbm(v.x * 1.5 + ph, v.y * 1.5 + v.z * 1.5);
    p.setXYZ(i, v.x * k * s + x, v.y * k * s * sy + H(x, z) - s * sy * 0.3, v.z * k * s + z);
  }
  g.computeVertexNormals();
  woodGeos.push(
    colorize(g, (X, Y, Z, ny) => {
      btc.copy(C('#232838')).lerp(C('#3a3f52'), fbm(X * 0.4, Z * 0.4 + Y * 0.3));
      return btc.lerp(C('#3f7a2c'), sstep(0.2, 0.7, ny + fbm(X * 0.6, Z * 0.6) * 0.5 - 0.25));
    }),
  );
  colliders.push([x, z, s * 0.95]);
}
export function initTrees1(): void {
  // colossal trees, branches, vines
  cBark = C('#1d2433');
  cBark2 = C('#2d2b3c');
  cMossT = C('#3a6a2a');
  btc = new T.Color();
  woodGeos = [];
  trees = [];
  curves = [];
  glowGeos = [];
  for (let z = -190; z <= 190; z += rand(11, 16))
    for (const s of [-1, 1]) {
      const d1 = rw(z) + rand(14, 24);
      tree(rx(z) + s * d1, z + rand(-4, 4), s);
      tree(rx(z) + s * (d1 + rand(16, 28)), z + rand(-6, 6), s);
    }
  {
    const L = trees.filter((t) => t.side < 0),
      Rt = trees.filter((t) => t.side > 0);
    L.forEach((a, i) => {
      if (i % 2) return;
      // (assigned inside the forEach, so not narrowed to null here)
      let best = null as Tree | null,
        bd = 14;
      const at = (t: Tree) => t.drawn ?? t;
      Rt.forEach((b) => {
        const d = Math.abs(at(b).z - at(a).z);
        if (d < bd && Math.abs(at(b).x - rx(at(b).z)) < rw(at(b).z) + 30) {
          bd = d;
          best = b;
        }
      });
      if (!best || Math.abs(at(a).x - rx(at(a).z)) > rw(at(a).z) + 30) return;
      const ta = rand(0.45, 0.65),
        tb = rand(0.45, 0.65),
        up = rand(4, 10);
      const arc = (A: THREE.Vector3, B: THREE.Vector3): THREE.CatmullRomCurve3 => {
        const zc = (A.z + B.z) / 2,
          M = V(rx(zc), Math.max(A.y, B.y) + up, zc);
        return new T.CatmullRomCurve3([
          A,
          A.clone()
            .lerp(M, 0.4)
            .add(V(0, 4, 0)),
          M,
          B.clone()
            .lerp(M, 0.4)
            .add(V(0, 4, 0)),
          B,
        ]);
      };
      const b = best as Tree,
        cv = arc(a.at(ta), b.at(tb));
      // a branch from a tree that stood back for a site: its vines are counted on the branch as it was drawn
      // (src/world/plants.ts), so the stream after it is unchanged
      if (a.atDrawn || b.atDrawn) drawnCurves.set(cv, arc((a.atDrawn ?? a.at)(ta), (b.atDrawn ?? b.at)(tb)));
      curves.push(cv);
      woodGeos.push(colorize(new T.TubeGeometry(cv, 48, rand(0.8, 1.4), 12), barkCol));
    });
  }
  for (let i = 0; i < 7; i++) {
    const z = rand(84, 118),
      [x] = bankPt(17, 28, z, 1);
    rock(x, z, rand(7, 14), rand(0.9, 1.6));
  }
  for (let i = 0; i < 60; i++) {
    const [x, z] = bankPt(0, 26);
    rock(x, z, rand(0.7, 3.5), rand(0.5, 0.9));
  }
}
/** The big surface roots at the trees' feet (wood lying along the ground: fungi spots use them as logs for now). */
export interface Root {
  curve: THREE.CatmullRomCurve3;
  /** The root's radius at its start (by the trunk) and its end, tapering linearly. */
  r0: number;
  r1: number;
}
const roots: Root[] = [];
export { btc, woodGeos, trees, curves, glowGeos, roots };
