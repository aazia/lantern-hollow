// The goblin village: the cave mouths (src/world/caves.ts), the cauldron, woodpile and washing line.
// (Split from the single-file client in P2; behaviour unchanged.)
import type * as THREE from 'three';
import { anchors, colliders, cyl, glowB, lam, limb, mesh } from '../render/materials.ts';
import { scene } from '../render/renderer.ts';
import { wood2 } from './glade.ts';
import { capMats } from './mushrooms.ts';
import { CAVES, doorOf } from '../sim/caves.ts';
import { initCaves1 } from './caves.ts';
import { setMapCaves } from '../ui/map.ts';
import { C, H, PLAZA, R, T, V, lerp, pick, rand, side } from './terrain.ts';

/** A cave mouth: where it stands and the goblins' in/out point in front of it (src/sim/caves.ts doorOf). */
export interface House {
  x: number;
  z: number;
  door: THREE.Vector3;
}
let houses: House[],
  chimneys: (THREE.Vector3 | THREE.Mesh)[],
  HOUSE: [number, number, 'shroom' | 'stump'][],
  brewC: THREE.Color;
export function initVillage1(): void {
  // the goblins live in caves (Azia; src/world/caves.ts): the six little houses are gone. They used to draw from the
  // seeded stream here (each its turn, three of them a cap colour), so the same draws are made, in the same order,
  // and nothing else in the world moves.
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
  HOUSE.forEach(([, , ty], hi) => {
    rand(-0.35, 0.35);
    if (ty === 'shroom' && !(hi % 2)) pick(capMats);
  });
  initCaves1();
  setMapCaves(CAVES.mouths);
  houses = CAVES.mouths.map((m) => {
    const d = doorOf(m);
    return { x: m.x, z: m.z, door: V(d.x, H(d.x, d.z), d.z) };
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
