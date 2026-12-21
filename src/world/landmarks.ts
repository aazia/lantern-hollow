// Astra's Batch 3 landmarks in the world (placement PR 1, decisions/2026-12-16-props-landmarks.md): the wishing
// well, Bernardo's market stall, the dance-ground hearth, the communing orb's stand and the town cooking fire
// (bonfire, spit and pot). Models: assets/models/landmarks.glb (tools/assets/landmarks.mjs), placed from
// src/world/landmarkSpots.ts (named places) and the glade's own spots.
// Draws no random numbers: the seeded world around it stays exactly where it was. Colliders, lights and glow points
// are pushed straight away from data (so content/world/colliders.json and a page without the model agree); the
// models follow once the file loads, and then the glade's procedural stall 0, its fire ring and the small orb they
// replace are hidden (kept built, so their draws still happen). ?props=old keeps the procedural look (and only
// the new colliders, so both looks walk the same).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { painted } from '../art/painted.js';
import { anchors, colliders, glowPts, type GlowPt } from '../render/materials.ts';
import { dpush, glowMat } from './particles.ts';
import { scene } from '../render/renderer.ts';
import { fireRing, orb, orbC, stalls } from './glade.ts';
import { COMM, DANCE, H, pal } from './terrain.ts';
import {
  HOME_CLEAR,
  LOD_AT,
  ORB_STAND_R,
  SOCKETS,
  type LandmarkSpot,
  landmarkSpots,
} from './landmarkSpots.ts';
import { clearClaims } from './tents.ts';

const URL_ = 'assets/models/landmarks.glb';
/** ?props=old: the glade as it was before Astra's landmarks (colliders and lights stay the same). */
const OLD = typeof location !== 'undefined' && new URLSearchParams(location.search).get('props') === 'old';

const sock = (name: string): THREE.Vector3 => {
  const s = SOCKETS[name];
  if (!s) throw new Error(`landmarks: no socket ${name}`);
  return new THREE.Vector3(...s);
};

interface Placed {
  spot: LandmarkSpot;
  g: THREE.Group;
}
let placed: Placed[] = [];
let model: THREE.Object3D | null = null;

/** Load landmarks.glb before the world is built (src/main.ts, beside loadModels), so the models stand from the first
 *  frame and the world's fingerprint (tests/e2e/layout.spec.mjs) never depends on when a file arrived. Resolves
 *  even when it can't load (opened as a file, or ?props=old): the procedural glade then stays. */
export async function loadLandmarks(): Promise<void> {
  if (OLD) return;
  try {
    model = (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(URL_)).scene;
  } catch {
    model = null;
  }
}
/** The cooking fire's flame base and its light's colour (animated in updLandmarks). */
let cookP: THREE.Vector3 | null = null;
const cookC = new THREE.Color(1, 0.55, 0.2);

const ground = (x: number, z: number, rotY: number): THREE.Group => {
  const g = new THREE.Group();
  g.position.set(x, H(x, z), z);
  g.rotation.y = rotY;
  g.updateMatrixWorld(true);
  return g;
};
const world = (g: THREE.Object3D, local: THREE.Vector3): THREE.Vector3 => local.applyMatrix4(g.matrixWorld);

export function initLandmarks1(): void {
  const glows: GlowPt[] = [];
  const spots: LandmarkSpot[] = [
    ...landmarkSpots(),
    // the dance-ground hearth and the communing orb's stand stand on the glade's own spots
    {
      id: 'dance-hearth',
      place: 'dance-ground',
      x: DANCE[0],
      z: DANCE[1],
      rotY: 0,
      parts: [{ model: 'bonfire' }],
    },
    {
      id: 'communing-orb',
      place: 'fairy-glade',
      x: COMM[0],
      z: COMM[1],
      rotY: 0,
      parts: [{ model: 'bonfire-communing-orb' }],
      collider: ORB_STAND_R,
    },
  ];
  placed = spots.map((spot) => ({ spot, g: ground(spot.x, spot.z, spot.rotY) }));
  for (const { spot, g } of placed) {
    if (spot.collider) colliders.push([spot.x, spot.z, spot.collider]);
    for (const [lx, lz, r] of spot.solids ?? []) {
      const w = g.localToWorld(new THREE.Vector3(lx, 0, lz));
      colliders.push([w.x, w.z, r]);
    }
  }
  if (OLD) return;
  // no grass or flowers through the bottle homes' boardwalks (the same clearing as tents and memorial trees)
  clearClaims(
    placed
      .filter(({ spot }) => spot.id.startsWith('home-'))
      .map(({ spot }) => ({ x: spot.x, z: spot.z, r: HOME_CLEAR })),
    'homes',
  );
  for (const { spot, g } of placed) {
    for (const name of spot.lamps ?? []) {
      const lp = world(g, sock(name));
      glows.push([lp.x, lp.y, lp.z, 1.1, 0.65, 0.25, 1.0]);
      anchors.push({ p: lp, r: 6, i: 1.6, c: new THREE.Color('#ffb070') });
    }
    if (spot.id === 'wishing-well') {
      const lp = world(g, sock('wishing-well@lamp'));
      glows.push([lp.x, lp.y, lp.z, 1.1, 0.65, 0.25, 1.1]);
      anchors.push({ p: lp, r: 6, i: 1.8, c: new THREE.Color('#ffb070') });
      const wp = world(g, sock('wishing-well@glow'));
      glows.push([wp.x, wp.y, wp.z, 0.25, 0.7, 0.9, 1.3]);
    }
    if (spot.id === 'cooking-fire') {
      cookP = world(g, sock('bonfire@glow'));
      anchors.push({ p: cookP.clone().setY(cookP.y + 0.4), r: 11, i: 2.6, c: cookC });
    }
    if (spot.id === 'communing-orb')
      // the stand's glass holds the orb's light: the same living colour as the game's orb
      anchors.push({ p: world(g, sock('bonfire-communing-orb@glow')), r: 5, i: 1.6, c: orbC });
  }
  // Bernardo's stall: the procedural stall 0 stays built (its vendor and customer spots, collider and draws) but
  // its lantern moves to her lamp and its jars' glow points go (her stall carries its own goods)
  const s0 = stalls[0];
  const stallSpot = placed.find((p) => p.spot.id === 'market-stall-bernardo');
  if (s0 && stallSpot) {
    for (let i = s0.glow[0]; i < s0.glow[1] - 1; i++) {
      const jar = glowPts[i];
      if (jar) jar[6] = 0;
    }
    const lp = world(stallSpot.g, sock('market-stall-bernardo@lamp'));
    s0.lamp.copy(lp);
    const lan = glowPts[s0.glow[1] - 1];
    if (lan) [lan[0], lan[1], lan[2]] = [lp.x, lp.y, lp.z];
  }
  if (glows.length) scene.add(glowPoints(glows));
  if (model) attach();
}

/**
 * The landmarks' own glow points. Not in the shared glowPts: src/world/particles.ts gives each of those a phase
 * from the seeded stream, so one more there would move everything built after it. Phases here are fixed.
 */
function glowPoints(list: GlowPt[]): THREE.Points {
  const n = list.length,
    g = new THREE.BufferGeometry();
  g.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array(list.flatMap((q) => [q[0], q[1], q[2]])), 3),
  );
  g.setAttribute(
    'aC',
    new THREE.BufferAttribute(new Float32Array(list.flatMap((q) => [q[3], q[4], q[5]])), 3),
  );
  g.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(list.map((q) => q[6])), 1));
  g.setAttribute(
    'aP',
    new THREE.BufferAttribute(
      new Float32Array(n).map((_, i) => (i * 0.618034) % 1),
      1,
    ),
  );
  const p = new THREE.Points(g, glowMat(false));
  p.frustumCulled = false;
  p.name = 'landmark-glows';
  return p;
}

let kit: {
  nodes: Record<string, THREE.Mesh>;
  two: THREE.Material;
  one: THREE.Material;
  liquid: THREE.Material;
} | null = null;
/** The loaded meshes by name and the two painted materials (one shared atlas), made once. */
function kitOf(root: THREE.Object3D): NonNullable<typeof kit> {
  if (kit) return kit;
  const nodes: Record<string, THREE.Mesh> = {};
  let map: THREE.Texture | null = null;
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    nodes[m.name] = m;
    map ??= (m.material as THREE.MeshStandardMaterial).map;
  });
  const mat = (side: THREE.Side): THREE.Material =>
    painted(new THREE.MeshLambertMaterial({ map, vertexColors: true, side }), {
      top: 0.35,
      selfLit: 0.35,
      rim: 0.25,
    });
  // a bottle home's liquid: lit from inside, unlit by the world (she leaves its movement to us; it holds still for now)
  const liquid = new THREE.MeshBasicMaterial({
    map,
    vertexColors: true,
    color: '#d8f4ff',
    transparent: true,
    opacity: 0.85,
  });
  kit = { nodes, two: mat(THREE.DoubleSide), one: mat(THREE.FrontSide), liquid };
  return kit;
}

/**
 * One of her models at three levels, at her switch distances (model +Z front, pivot at the base), or null when
 * landmarks.glb didn't load (or ?props=old). Used here and by src/world/board.ts.
 */
export function landmarkLOD(id: string): THREE.LOD | null {
  if (!model) return null;
  const { nodes, two, one, liquid } = kitOf(model);
  if (!nodes[id]) return null;
  const level = (name: string): THREE.Object3D => {
    const src = nodes[name];
    if (!src) return new THREE.Group();
    const m = new THREE.Mesh(
      src.geometry,
      id.endsWith('-liquid')
        ? liquid
        : (src.material as THREE.Material).side === THREE.DoubleSide
          ? two
          : one,
    );
    m.position.copy(src.position);
    m.quaternion.copy(src.quaternion);
    m.scale.copy(src.scale);
    return m;
  };
  const [d1, d2] = LOD_AT[id] ?? [20, 50];
  const lod = new THREE.LOD();
  lod.addLevel(level(id), 0);
  lod.addLevel(level(nodes[`${id}_lod1`] ? `${id}_lod1` : id), d1);
  lod.addLevel(level(nodes[`${id}_lod2`] ? `${id}_lod2` : `${id}_lod1`), d2);
  return lod;
}

/** Put the loaded models in place and hide what they replace. */
function attach(): void {
  for (const { spot, g } of placed) {
    spot.parts.forEach((p) => {
      const lod = landmarkLOD(p.model);
      if (!lod) return;
      if (p.on) {
        const base = spot.parts[p.on[0]];
        if (base)
          lod.position
            .copy(sock(`${base.model}@${p.on[1]}`))
            .applyAxisAngle(new THREE.Vector3(0, 1, 0), base.rotY ?? 0);
      } else if (p.at) lod.position.set(...p.at);
      lod.rotation.y = p.rotY ?? 0;
      lod.name = `${spot.id}:${p.model}`;
      g.add(lod);
    });
    g.name = `landmark:${spot.id}`;
    scene.add(g);
  }
  // what her models replace
  if (stalls[0]) stalls[0].g.visible = false;
  fireRing.visible = false;
  orb.visible = false;
}

/** The cooking fire's flames: the dance fire's motes, lower and warmer (they stop under the pot). */
export function updLandmarks(t: number): void {
  if (!cookP) return;
  const fc = pal(t * 0.05 + 0.5);
  cookC.setRGB(0.9 + fc[0] * 0.2, 0.45 + fc[1] * 0.15, 0.15 + fc[2] * 0.1);
  for (let i = 0; i < 22; i++) {
    const l = (t * 0.9 + (i / 22) * 5.3) % 1,
      k = (1 - l) * 1.5;
    dpush(
      cookP.x + Math.sin(i * 7.3 + t * 2.2) * 0.2 * (1 - l),
      cookP.y - 0.1 + l * 0.55,
      cookP.z + Math.cos(i * 5.1 + t * 1.9) * 0.2 * (1 - l),
      1.4 * k,
      0.6 * k,
      0.18 * k,
      0.4 * (1 - l) + 0.1,
    );
  }
}

/** For tests and shots: where each landmark stands, and its parts' names in the scene. */
export const landmarksPlaced = (): { id: string; x: number; y: number; z: number; rotY: number }[] =>
  placed.map(({ spot, g }) => ({
    id: spot.id,
    x: g.position.x,
    y: g.position.y,
    z: g.position.z,
    rotY: spot.rotY,
  }));
