// The three bridges (content/world/paths.json). Walking on them is deckHeight (src/core/paths.ts): the rail colliders
// and the goblins' two lanterns are built from it here. What you see is Astra's Batch 3c game-size models
// (assets/models/bridges/, tools/assets/bridges.mjs; made by Azia with Astra), which she fitted to that same deck: B1
// the fallen stem, B2 the goblin plank bridge (broken or mended: v1 shows it broken, setBridgeState mends it) and B3
// the root arch, each at three levels. Until they load, and under ?props=old, the plain placeholder decks show
// (decisions/2026-12-16-visuals-paths.md), all three merged into one mesh.
import * as THREE from 'three';
import { z } from 'zod';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import ASTRA from '../../assets/src/astra/batch-3c-bridges/manifest.json' with { type: 'json' };
import { deckHeight, PATHS, type Bridge } from '../core/paths.ts';
import { painted } from '../art/painted.js';
import { anchors, colliders, colorize, glowPts, merge } from '../render/materials.ts';
import { scene } from '../render/renderer.ts';
import { C } from './terrain.ts';

const LOOK: Record<Bridge['kind'], { top: string; side: string; thick: number; rail: boolean }> = {
  stem: { top: '#e8dcc8', side: '#c9a98a', thick: 0.55, rail: false },
  planks: { top: '#8a5a34', side: '#5e3a22', thick: 0.12, rail: true },
  root: { top: '#4f6a34', side: '#4a3324', thick: 0.45, rail: true },
};
const SEG = 24;

function deckGeo(b: Bridge): THREE.BufferGeometry[] {
  const L = LOOK[b.kind];
  const dx = b.b[0] - b.a[0],
    dz = b.b[1] - b.a[1],
    len = Math.hypot(dx, dz);
  const ux = dx / len,
    uz = dz / len,
    nx = -uz,
    nz = ux,
    hw = b.width / 2;
  const out: THREE.BufferGeometry[] = [];
  const top = C(L.top),
    side = C(L.side);
  for (let i = 0; i < SEG; i++) {
    const t0 = i / SEG,
      t1 = (i + 1) / SEG,
      tm = (t0 + t1) / 2;
    const h0 = deckHeight(b, t0),
      h1 = deckHeight(b, t1);
    const seg = len / SEG;
    const g = new THREE.BoxGeometry(b.width, L.thick, seg * 1.02);
    // tilt to follow the arch, then place: deck top at the walking height
    const pitch = Math.atan2(h1 - h0, seg);
    g.translate(0, -L.thick / 2, 0);
    g.rotateX(-pitch);
    const m = new THREE.Matrix4().makeBasis(
      new THREE.Vector3(nx, 0, nz),
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(ux, 0, uz),
    );
    g.applyMatrix4(m);
    g.translate(b.a[0] + dx * tm, (h0 + h1) / 2, b.a[1] + dz * tm);
    // planks: a darker gap every other board reads as planks from a distance
    const k = b.kind === 'planks' && i % 2 ? 0.82 : 1;
    colorize(g, (_x, _y, _z, ny) => (ny > 0.5 ? top.clone().multiplyScalar(k) : side.clone()));
    out.push(g);
    if (L.rail && i % 4 === 0)
      for (const s of [-1, 1]) {
        const post = new THREE.CylinderGeometry(0.05, 0.06, 0.8, 6);
        post.translate(b.a[0] + dx * t0 + nx * hw * s, h0 + 0.4, b.a[1] + dz * t0 + nz * hw * s);
        colorize(post, () => side.clone());
        out.push(post);
      }
  }
  if (L.rail)
    for (const s of [-1, 1])
      for (let i = 0; i < SEG; i++) {
        const t0 = i / SEG,
          t1 = (i + 1) / SEG;
        const p0 = new THREE.Vector3(
          b.a[0] + dx * t0 + nx * hw * s,
          deckHeight(b, t0) + 0.78,
          b.a[1] + dz * t0 + nz * hw * s,
        );
        const p1 = new THREE.Vector3(
          b.a[0] + dx * t1 + nx * hw * s,
          deckHeight(b, t1) + 0.78,
          b.a[1] + dz * t1 + nz * hw * s,
        );
        const r = new THREE.CylinderGeometry(0.035, 0.035, p0.distanceTo(p1), 5);
        r.applyQuaternion(
          new THREE.Quaternion().setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            p1.clone().sub(p0).normalize(),
          ),
        );
        r.translate((p0.x + p1.x) / 2, (p0.y + p1.y) / 2, (p0.z + p1.z) / 2);
        colorize(r, () => side.clone());
        out.push(r);
      }
  // rails: small circles along both edges that stop only feet near the deck (from 0.3 below it to 2 above), so the
  // river under the bridge stays open; the ends are open, the way on and off
  const step = 0.35;
  for (let d = step; d < len - step / 2; d += step) {
    const t = d / len,
      h = deckHeight(b, t);
    for (const s of [-1, 1])
      colliders.push([
        b.a[0] + dx * t + nx * (hw + 0.12) * s,
        b.a[1] + dz * t + nz * (hw + 0.12) * s,
        0.2,
        h - 0.3,
        h + 2,
      ]);
  }
  // the goblins' two lanterns, at her lamp points (lamp.001 by bank A first, then lamp), the same two glow points
  if (b.kind === 'planks')
    for (const [x, y, z] of lampPoints(b)) {
      glowPts.push([x, y, z, 1.0, 0.6, 0.25, 1.0]);
      anchors.push({ p: new THREE.Vector3(x, y, z), r: 4, i: 1.2, c: C('#ffb070') });
    }
  return out;
}

export function initBridges1(): void {
  const gs = PATHS.bridges.flatMap(deckGeo); // the rail colliders and lanterns always; the decks' look if no models
  if (!gs.length) return;
  if (!OLD && loaded && placeModels()) {
    for (const g of gs) g.dispose();
    return;
  }
  const mat = painted(new THREE.MeshLambertMaterial({ vertexColors: true }), {
    top: 0.35,
    selfLit: 0.25,
    rim: 0.3,
  });
  const m = new THREE.Mesh(merge(gs), mat);
  m.name = 'bridges';
  scene.add(m);
}

// ---------- Astra's models ----------
const OLD = typeof location !== 'undefined' && new URLSearchParams(location.search).get('props') === 'old';
const URL = 'assets/models/bridges/';
const Entry = z.object({
  id: z.string(),
  file: z.string(),
  lod: z.number().int().min(0).max(2),
  game_id: z.string(),
  state: z.string().optional(),
  lod1_from_m: z.number(),
  lod2_from_m: z.number(),
  sockets: z.record(z.string(), z.array(z.number())),
});
/** Her manifest (assets/src/astra/batch-3c-bridges/manifest.json): one entry per model and level. */
export const ASTRA_BRIDGES = z.array(Entry).parse(ASTRA);
export type BridgeState = 'broken' | 'mended';
/** Which model each bridge shows in each state: B2's two are hers; B1 and B3 have one. */
const MODEL: Record<string, Partial<Record<BridgeState, string>>> = {
  'b1-stem': { broken: 'bridge-b1', mended: 'bridge-b1' },
  'b2-planks': { broken: 'bridge-repair-b2-broken', mended: 'bridge-repair-b2-mended' },
  'b3-root': { broken: 'bridge-b3', mended: 'bridge-b3' },
};
/** v1: B2 starts broken (Hank mends it later); the others are whole either way. */
const state = new Map<string, BridgeState>([['b2-planks', 'broken']]);
const groups = new Map<string, THREE.Group>();

/** Her lamp markers on B2 (lamp.001 by bank A, then lamp), in the world: bank A at the deck's height, no turn. */
function lampPoints(b: Bridge): [number, number, number][] {
  const e = ASTRA_BRIDGES.find((q) => q.game_id === b.id && q.lod === 0 && q.sockets['lamp']);
  if (!e) return [];
  const y0 = deckHeight(b, 0);
  return ['lamp.001', 'lamp']
    .map((k) => e.sockets[k])
    .filter((v): v is number[] => !!v && v.length >= 3)
    .map((v) => [b.a[0] + (v[0] ?? 0), y0 + (v[1] ?? 0), b.a[1] + (v[2] ?? 0)]);
}

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
function materials(atlas: THREE.Texture): { body: THREE.Material; glow: THREE.Material } {
  const body = painted(
    new THREE.MeshLambertMaterial({ vertexColors: true, map: atlas, side: THREE.DoubleSide }),
    { top: 0.35, selfLit: 0.25, rim: 0.3 },
  );
  // her _glow surfaces (B2's gill-flakes and lantern glass): unlit, warm
  const glow = new THREE.MeshBasicMaterial({
    vertexColors: true,
    map: atlas,
    side: THREE.DoubleSide,
    color: '#ffd2a8',
  });
  return { body, glow };
}

type Loaded = { mats: { body: THREE.Material; glow: THREE.Material }; scenes: Map<string, THREE.Object3D> };
let loaded: Loaded | null = null;

/**
 * Load her models before the world is built (main.ts waits for it, like the giants), so every frame, the first
 * included, shows the same bridges. A failure leaves the placeholder decks.
 */
export async function loadBridges(): Promise<void> {
  if (OLD || typeof location === 'undefined' || location.protocol === 'file:') return;
  try {
    const [atlas, ...scenes] = await Promise.all([
      new THREE.TextureLoader().loadAsync(URL + 'atlas.webp'),
      ...ASTRA_BRIDGES.map((e) => loader.loadAsync(URL + e.file.replace(/^Game\//, '')).then((g) => g.scene)),
    ]);
    atlas.colorSpace = THREE.SRGBColorSpace;
    atlas.flipY = false; // glTF's convention: her UVs were made for the embedded atlas
    const mats = materials(atlas);
    const map = new Map<string, THREE.Object3D>();
    scenes.forEach((sc, i) => {
      const e = ASTRA_BRIDGES[i];
      if (!e) return;
      sc.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.material = (mesh.material as THREE.Material).name.endsWith('_glow') ? mats.glow : mats.body;
      });
      map.set(`${e.id}#${e.lod}`, sc);
    });
    loaded = { mats, scenes: map };
  } catch (e) {
    console.warn('bridges: keeping the placeholder decks', e);
  }
}

/** Each bridge at bank A, at the deck's height there, no turn (her models walk along +X from A; B is due east). */
function placeModels(): boolean {
  if (!loaded) return false;
  const lodOf = (id: string): THREE.LOD | null => {
    const lod = new THREE.LOD();
    lod.name = `bridgeModel:${id}`;
    for (const e of ASTRA_BRIDGES.filter((q) => q.id === id).sort((p, q) => p.lod - q.lod)) {
      const sc = loaded?.scenes.get(`${e.id}#${e.lod}`);
      if (!sc) return null;
      lod.addLevel(sc, [0, e.lod1_from_m, e.lod2_from_m][e.lod] ?? 0);
    }
    return lod;
  };
  const made: THREE.Group[] = [];
  for (const b of PATHS.bridges) {
    const ids = MODEL[b.id];
    if (!ids) return false;
    const g = new THREE.Group();
    g.name = `bridge:${b.id}`;
    g.position.set(b.a[0], deckHeight(b, 0), b.a[1]);
    for (const id of new Set(Object.values(ids))) {
      const lod = lodOf(id);
      if (!lod) return false;
      g.add(lod);
    }
    groups.set(b.id, g);
    made.push(g);
  }
  for (const g of made) scene.add(g);
  for (const b of PATHS.bridges) showState(b.id);
  return true;
}

function showState(id: string): void {
  const g = groups.get(id),
    ids = MODEL[id];
  if (!g || !ids) return;
  const want = ids[state.get(id) ?? 'broken'];
  for (const c of g.children) c.visible = c.name === `bridgeModel:${want}`;
}

/** Show a bridge broken or mended (B2: Hank's repair, when there is one); the others look the same either way. */
export function setBridgeState(id: string, s: BridgeState): void {
  state.set(id, s);
  showState(id);
}

/** For tests (__h.bridges): which bridges stand as her models, and the one model each shows. */
export function bridgesState(): { id: string; shows: string | null }[] {
  return [...groups].map(([id, g]) => ({
    id,
    shows: g.children.find((c) => c.visible)?.name.replace('bridgeModel:', '') ?? null,
  }));
}
