// The goblins' cave mouths (decisions/2026-12-16-visuals-caves.md; CLAUDE.md §9, survival.md §16.11). Astra's three
// openings (batch 3, assets/models/caves) set on rock plinths at the foot of the right bank's hill, facing the
// village. Azia: "openings to caves ... just put them on rocks near a cliff face and one day we will build their
// tunnels", so no terrain is cut and nothing is enterable: past each threshold the passage darkens to a black end at
// Astra's join. Where each mouth stands, its plinth, steps and colliders are data and core (content/world/caves.json,
// src/sim/caves.ts); this file only draws them.
import * as THREE from 'three';
import type { GLTFLoader as GLTFLoaderT } from 'three/addons/loaders/GLTFLoader.js';
import { painted } from '../art/painted.js';
import { anchors, colliders, glowPts, solidMat } from '../render/materials.ts';
import { scene } from '../render/renderer.ts';
import {
  CAVES,
  CAVE_MODELS,
  PASSAGE,
  PLINTH_BACK,
  PLINTH_HALF,
  SILL,
  STAIR_HALF,
  STEP_RISE,
  STEP_TREAD,
  caveColliders,
  plinthOf,
  type Mouth,
} from '../sim/caves.ts';
import { C, T, V } from './terrain.ts';

/** Astra's join profile (Integration/join.json rear_profile_xy_m): the passage's cross-section 1.5 m in. */
const PROFILE: readonly [number, number][] = [
  [-0.85, 0],
  [-0.86, 0.54],
  [-0.845, 1.19],
  [-0.755, 1.53],
  [-0.585, 1.745],
  [-0.295, 1.85],
  [0, 1.88],
  [0.295, 1.85],
  [0.585, 1.745],
  [0.755, 1.53],
  [0.845, 1.19],
  [0.86, 0.54],
  [0.85, 0],
];
/** Levels of detail, world metres from the camera (Astra's manifest: 0 / 25 / 60). */
const LOD_AT = [0, 25, 60];
/** Each glow point draws one number from the seeded stream (src/world/particles.ts), so the caves add exactly as many
 * as the houses they replace did (6 × a lantern and two windows): nothing else in the seeded world moves. */
export const CAVE_GLOWS = 18;

/** Each model's three levels, loaded once (null: not loaded, the mouths are drawn without Astra's art). */
let KIT: Record<string, THREE.Object3D[]> | null = null;

/** Load Astra's openings (from loadModels). A failure leaves KIT null: the stone, the dark and the goblins still work. */
export async function loadCaves(L: GLTFLoaderT): Promise<void> {
  const kit: Record<string, THREE.Object3D[]> = {};
  await Promise.all(
    CAVE_MODELS.map(async (id) => {
      const gl = await Promise.all(
        ['', '_lod1', '_lod2'].map((l) => L.loadAsync(`assets/models/caves/${id}${l}.glb`)),
      );
      kit[id] = gl.map((g) => {
        g.scene.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh) return;
          const src = m.material as THREE.MeshStandardMaterial;
          // our light, Astra's paint: the hollow's painted Lambert (like her landmarks, src/world/landmarks.ts), her
          // glow kept; vertex colours only where she painted them (a missing attribute would draw black)
          m.material = solidMat(
            painted(
              new THREE.MeshLambertMaterial({
                map: src.map,
                vertexColors: !!m.geometry.getAttribute('color'),
                emissive: src.emissiveMap ? 0xffffff : 0x000000,
                emissiveMap: src.emissiveMap,
                side: THREE.DoubleSide,
              }),
              { top: 0.35, selfLit: 0.35, rim: 0.25 },
            ),
          );
        });
        return g.scene;
      });
    }),
  );
  KIT = kit;
}

// ---- the rock: faceted, hand-painted by vertex colour (Astra's grey-violet stone, moss where it faces up) ----
/** Astra's stone and moss (made on first use: three.js isn't there when this module loads). */
let ROCK: THREE.Color, ROCK_DARK: THREE.Color, MOSS: THREE.Color;
let rockMat: THREE.MeshLambertMaterial | null = null;
/** A deterministic jitter (no draws from the seeded stream). */
const hash = (x: number, y: number, z: number): number => {
  const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return h - Math.floor(h) - 0.5;
};
function paintRock(g: THREE.BufferGeometry, flatTop: boolean): THREE.BufferGeometry {
  ROCK ??= C('#5d5670');
  ROCK_DARK ??= C('#3a3548');
  MOSS ??= C('#5f7a3a');
  g.computeVertexNormals();
  const p = g.getAttribute('position'),
    n = g.getAttribute('normal'),
    cols = new Float32Array(p.count * 3),
    c = new T.Color();
  for (let i = 0; i < p.count; i++) {
    const up = n.getY(i);
    c.copy(ROCK_DARK).lerp(ROCK, 0.5 + 0.5 * up + hash(p.getX(i), p.getY(i), p.getZ(i)) * 0.4);
    if (up > 0.65 && !flatTop) c.lerp(MOSS, 0.7);
    cols.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new T.BufferAttribute(cols, 3));
  return g;
}
/** A boulder: a jittered icosphere. */
function boulder(seed: number): THREE.BufferGeometry {
  const g = new T.IcosahedronGeometry(1, 1),
    p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      k = 1 + 0.22 * hash(x + seed, y, z);
    p.setXYZ(i, x * k, y * k, z * k);
  }
  return paintRock(g, false);
}
/** A slab with a flat top at y = 0 (the walkable sill and steps), rough sides, buried `down` metres. */
function slab(w: number, d: number, down: number, seed: number): THREE.BufferGeometry {
  const g = new T.BoxGeometry(w, down, d, 6, 3, 4),
    p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const side = Math.abs(Math.abs(x) - w / 2) < 1e-6 || Math.abs(Math.abs(z) - d / 2) < 1e-6;
    // the top stays flat (you walk on it); the sides bulge a little
    if (side && y < down / 2 - 1e-6)
      p.setXYZ(i, x * (1 + 0.14 * hash(x, y + seed, z)), y, z * (1 + 0.16 * hash(z, x, y + seed)));
    p.setY(i, p.getY(i) - down / 2);
  }
  return paintRock(g, true);
}
function rock(
  g: THREE.BufferGeometry,
  parent: THREE.Object3D,
  at: [number, number, number],
  s: [number, number, number],
) {
  rockMat ??= solidMat(
    painted(new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }), {
      top: 0.35,
      selfLit: 0.3,
      rim: 0.25,
    }),
  );
  const m = new T.Mesh(g, rockMat);
  m.position.set(...at);
  m.scale.set(...s);
  parent.add(m);
  return m;
}

// ---- the dark: the passage fades to black, and a black end closes it at Astra's join ----
function profileShape(k: number): THREE.Shape {
  const s = new T.Shape();
  PROFILE.forEach(([x, y], i) => (i ? s.lineTo(x * k, y * k) : s.moveTo(x * k, y * k)));
  s.closePath();
  return s;
}
function darkness(parent: THREE.Object3D): void {
  const end = new T.Mesh(
    new T.ShapeGeometry(profileShape(1.04)),
    new T.MeshBasicMaterial({ color: 0x000000 }),
  );
  end.position.z = -PASSAGE;
  parent.add(end);
  // veils in front of it, darker the deeper: the opening reads as a deep cave, never a wall a metre in
  [
    [-0.55, 0.3],
    [-0.95, 0.55],
    [-1.3, 0.8],
  ].forEach(([z, a]) => {
    const v = new T.Mesh(
      new T.ShapeGeometry(profileShape(0.99)),
      new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: a, depthWrite: false }),
    );
    v.position.z = z ?? 0;
    parent.add(v);
  });
}

/** Build the mouths (from initVillage1, where the houses stood in the build order). */
export function initCaves1(): void {
  let glows = 0;
  for (const m of CAVES.mouths) glows += mouth(m);
  // keep the seeded stream where it was: pad with unlit points if a mouth added fewer
  for (; glows < CAVE_GLOWS; glows++) glowPts.push([0, -50, 0, 0, 0, 0, 0]);
}
function mouth(m: Mouth): number {
  const { floor, lift, steps } = plinthOf(m),
    g = new T.Group();
  g.position.set(m.x, floor, m.z);
  g.rotation.y = m.yaw;
  scene.add(g);
  const bury = lift + 0.6,
    seed = m.x * 3.1 + m.z;
  // the plinth (its top is the sill you stand on) and the steps down to the yard
  rock(slab(PLINTH_HALF * 2, PLINTH_BACK + SILL, bury, seed), g, [0, 0, (SILL - PLINTH_BACK) / 2], [1, 1, 1]);
  for (let k = 1; k <= steps; k++)
    rock(
      slab(STAIR_HALF * 2, STEP_TREAD + 0.02, bury, seed + k),
      g,
      [0, -k * STEP_RISE, SILL + (k - 0.5) * STEP_TREAD],
      [1, 1, 1],
    );
  // a raised plinth's front: buried boulders either side of the stairs, so it reads as rock, not a block
  if (lift > 0.4)
    for (const [lx, k] of [
      [-1.75, 3],
      [1.8, 4],
      [-2.55, 5],
      [2.5, 6],
    ] as const)
      rock(boulder(seed + k), g, [lx, -lift * 0.55, SILL - 0.1], [0.55, lift * 0.55 + 0.15, 0.5]);
  // the cliff: a big stone over and behind the mouth, and one either side, leaning into the hill
  rock(boulder(seed), g, [0, 3.4, -PASSAGE - 1.7], [3.4, 2.2, 1.7]);
  rock(boulder(seed + 1), g, [-3.1, 1.0, -0.8], [1.2, 1.9, 1.5]);
  rock(boulder(seed + 2), g, [3.0, 0.9, -0.7], [1.1, 1.7, 1.4]);
  darkness(g);
  // Astra's opening, with its levels of detail
  const lv = KIT?.[m.model];
  if (lv) {
    const lod = new T.LOD();
    lv.forEach((o, i) => lod.addLevel(o.clone(), LOD_AT[i] ?? 0));
    g.add(lod);
  }
  g.updateMatrixWorld(true);
  for (const c of caveColliders(m)) colliders.push(c);
  // one warm lamp at Astra's lamp marker (its glow point twinkles), and embers in the passage's mouth
  const lampAt = lv?.[0]?.getObjectByName('lamp')?.position ?? V(-1.03, 1.56, 0.8);
  const lp = g.localToWorld(lampAt.clone());
  glowPts.push([lp.x, lp.y, lp.z, 1.4, 0.8, 0.3, 1.0]);
  anchors.push({ p: lp, r: 6, i: 1.8, c: C('#ffb070') });
  for (const [x, y, z] of [
    [-0.7, 0.25, -0.2],
    [0.72, 0.4, -0.45],
    [-0.62, 0.9, -0.8],
    [0.6, 0.15, -1.0],
    [0, 1.6, -0.35],
  ] as const) {
    const p = g.localToWorld(V(x, y, z));
    glowPts.push([p.x, p.y, p.z, 0.3, 0.16, 0.07, 0.3]);
  }
  return 6;
}
