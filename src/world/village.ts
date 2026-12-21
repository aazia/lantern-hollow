// The goblin village: houses, the cauldron, woodpile and washing line.
// (Split from the single-file client in P2; behaviour unchanged.)
import { PATHS, pathDistance } from '../core/paths.ts';
import type * as THREE from 'three';
import { anchors, colliders, cone, cyl, glowB, glowPts, lam, limb, mesh, sph } from '../render/materials.ts';
import { scene } from '../render/renderer.ts';
import { wood2 } from './glade.ts';
import { amanitaMat, capMats } from './mushrooms.ts';
import { C, H, PLAZA, R, T, V, lerp, pick, rand, side } from './terrain.ts';

/** A goblin house: where it stands and the point just outside its door. */
export interface House {
  x: number;
  z: number;
  door: THREE.Vector3;
}
/** How far a house's little fence reaches from its middle. */
const FENCE = 1.55;
let houses: House[],
  chimneys: (THREE.Vector3 | THREE.Mesh)[],
  HOUSE: [number, number, 'shroom' | 'stump'][],
  brewC: THREE.Color;
export function initVillage1(): void {
  // goblin village: little houses on the right bank
  houses = [];
  chimneys = [];
  HOUSE = [
    [62.5, 8.5, 'shroom'],
    [66.5, 11, 'stump'],
    [71.5, 9.5, 'shroom'],
    [75.5, 11.5, 'stump'],
    [79.5, 8.5, 'shroom'],
    [60.5, 12.5, 'stump'],
  ];
  HOUSE.forEach(([z, d, ty], hi) => {
    // what this house adds, so one standing in a path can be taken away again after its random draws
    const before = [colliders.length, glowPts.length, anchors.length, chimneys.length] as const;
    const [x] = side(1, z, d),
      y = H(x, z),
      g = new T.Group();
    g.position.set(x, y - 0.05, z);
    g.rotation.y = -Math.PI / 2 + rand(-0.35, 0.35);
    scene.add(g);
    const door = lam('#3a2416'),
      win = glowB(3.2, 1.9, 0.6);
    let roofTop;
    if (ty === 'shroom') {
      g.add(mesh(cyl, lam('#e8dcc8'), [0, 0.65, 0], [0.85, 1.3, 0.85]));
      const cap = mesh(
        new T.SphereGeometry(1, 28, 10, 0, 6.29, 0, Math.PI / 2),
        hi % 2 ? amanitaMat : pick(capMats),
        [0, 1.25, 0],
        [1.45, 0.95, 1.45],
      );
      g.add(cap);
      g.add(mesh(new T.CylinderGeometry(1, 1, 0.12, 28), lam('#c86040'), [0, 1.25, 0], [1.42, 1, 1.42]));
      roofTop = V(0.6, 2.2, -0.4);
    } else {
      g.add(mesh(cyl, lam('#4a3626'), [0, 0.7, 0], [0.9, 1.4, 0.9]));
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * 6.283;
        g.add(mesh(cyl, lam('#3a2a1e'), [Math.cos(a) * 0.88, 0.6, Math.sin(a) * 0.88], [0.08, 1.25, 0.08]));
      }
      g.add(
        mesh(cone, lam('#9a7a3a'), [0, 1.95, 0], [1.3, 1.3, 1.3]),
        mesh(cone, lam('#7a5a2a'), [0, 1.55, 0], [1.32, 0.08, 1.32]),
      );
      roofTop = V(0.5, 2.3, 0.3);
    }
    g.add(
      mesh(sph, door, [0, 0.42, 0.86], [0.26, 0.4, 0.06]),
      mesh(sph, glowB(1.6, 1, 0.3), [0.15, 0.42, 0.91], [0.03, 0.03, 0.03]),
    );
    [-1, 1].forEach((s) => g.add(mesh(sph, win, [s * 0.5, 0.88, 0.7], [0.13, 0.13, 0.05], [0, s * 0.6, 0])));
    g.add(mesh(cyl, lam('#5a4a4a'), [roofTop.x, roofTop.y - 0.3, roofTop.z], [0.12, 0.7, 0.12]));
    // little fence and a lantern post
    for (let i = 0; i < 6; i++) {
      const a = 0.9 + i * 0.26;
      g.add(mesh(cyl, wood2, [Math.sin(a) * 1.5, 0.22, Math.cos(a) * 1.5], [0.035, 0.45, 0.035]));
    }
    g.add(mesh(cyl, wood2, [0.9, 0.6, 1.2], [0.03, 1.2, 0.03]));
    const lan = mesh(sph, glowB(3.5, 1.8, 0.6), [0.9, 1.25, 1.2], [0.06, 0.08, 0.06]);
    g.add(lan);
    g.updateMatrixWorld(true);
    // the fence posts and the lantern post are solid too (only ghosts pass through things)
    for (let i = 0; i < 6; i++) {
      const a = 0.9 + i * 0.26,
        p = g.localToWorld(V(Math.sin(a) * 1.5, 0, Math.cos(a) * 1.5));
      colliders.push([p.x, p.z, 0.05]);
    }
    const lpost = g.localToWorld(V(0.9, 0, 1.2));
    colliders.push([lpost.x, lpost.z, 0.06]);
    const lp = lan.getWorldPosition(V());
    glowPts.push([lp.x, lp.y, lp.z, 1.2, 0.6, 0.2, 1.2]);
    anchors.push({ p: lp, r: 5, i: 1.6, c: C('#ffb070') });
    g.children.forEach((c) => {
      if (c instanceof T.Mesh && c.material === win) {
        const p = c.getWorldPosition(V());
        glowPts.push([p.x, p.y, p.z, 0.9, 0.55, 0.2, 0.6]);
      }
    });
    chimneys.push(g.localToWorld(roofTop.clone()));
    houses.push({ x, z, door: g.localToWorld(V(0, 0, 1.4)) });
    colliders.push([x, z, 1.05]);
    // nothing stands on the paths (Azia, 2026-12-17)
    if (pathDistance(x, z) - PATHS.width / 2 < FENCE) {
      scene.remove(g);
      [colliders.length, glowPts.length, anchors.length, chimneys.length] = before;
    }
  });
  // cauldron on the village plaza, woodpile and a washing line
  brewC = new T.Color(0.4, 3, 0.8);
  {
    const [x, z] = PLAZA,
      y = H(x, z);
    const cg = mesh(
      new T.SphereGeometry(1, 20, 10, 0, 6.29, Math.PI * 0.35, Math.PI * 0.65),
      new T.MeshLambertMaterial({ color: C('#22222a'), side: T.DoubleSide }),
      [x, y + 0.5, z],
      [0.5, 0.5, 0.5],
    );
    scene.add(cg);
    scene.add(
      mesh(
        new T.CircleGeometry(1, 24).rotateX(-Math.PI / 2),
        glowB(0.4, 2.6, 0.8),
        [x, y + 0.75, z],
        [0.42, 1, 0.42],
      ),
    );
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * 6.283;
      scene.add(
        mesh(cyl, wood2, [x + Math.cos(a) * 0.4, y + 0.15, z + Math.sin(a) * 0.4], [0.03, 0.3, 0.03]),
      );
    }
    anchors.push({ p: V(x, y + 0.9, z), r: 7, i: 2, c: brewC });
    colliders.push([x, z, 0.6]);
    const [wx, wz] = side(1, 67.2, 8.3),
      wy = H(wx, wz);
    for (let i = 0; i < 9; i++)
      scene.add(
        mesh(
          cyl,
          lam('#5a3a24'),
          [wx + rand(-0.3, 0.3), wy + 0.08 + (i % 3) * 0.13, wz + ((i / 3) | 0) * 0.14 - 0.14],
          [0.06, 0.6, 0.06],
          [0, 0, Math.PI / 2],
        ),
      );
    // the woodpile: logs about 1.2 long across x, three circles along it
    for (const dx of [-0.4, 0, 0.4]) colliders.push([wx + dx, wz, 0.22]);
    const A = side(1, 72.6, 4.2),
      B = side(1, 76, 5.8);
    [A, B].forEach(([px, pz]) => scene.add(mesh(cyl, wood2, [px, H(px, pz) + 0.7, pz], [0.03, 1.4, 0.03])));
    // the washing line's two posts (the line itself is overhead: walk under it)
    [A, B].forEach(([px, pz]) => colliders.push([px, pz, 0.08]));
    const ya = H(...A) + 1.35,
      yb = H(...B) + 1.35;
    scene.add(new T.Mesh(limb(V(A[0], ya, A[1]), V(B[0], yb, B[1]), 0.008, 0.008, 4, 1), wood2));
    for (let i = 1; i < 5; i++) {
      const t = i / 5,
        cl = new T.Mesh(
          new T.PlaneGeometry(0.28, 0.36).translate(0, -0.18, 0),
          new T.MeshLambertMaterial({
            color: C(pick(['#c04080', '#40a0c0', '#d0a040', '#8040c0'])),
            side: T.DoubleSide,
            emissive: C('#140814'),
          }),
        );
      cl.position.set(lerp(A[0], B[0], t), lerp(ya, yb, t), lerp(A[1], B[1], t));
      cl.rotation.y = Math.atan2(B[0] - A[0], B[1] - A[1]) + Math.PI / 2;
      cl.userData.ph = R() * 6;
      scene.add(cl);
      chimneys.push(cl);
    }
  }
}
export { houses, chimneys, brewC };
