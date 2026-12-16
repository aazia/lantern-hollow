// Astra's small growth, batch 2 v2 (assets/models/growth/, decisions 2026-12-16-visuals-astra-growth). Each plant the
// world already scatters (flowers.ts, plants.ts, riverPlants.ts, pathGlow.ts) is drawn as one whole model, placed at
// the old plant's foot, tilt and height, so the seeded world and every collider stay as they were. `?growth=old` draws
// the old kit and shapes instead.
//
// Levels of detail per instance: three.js LOD works per object, and an instanced set holds thousands of plants, so
// each id gets one instanced mesh per level and its plants are sorted into them by distance (Astra's switch distances,
// content in assets/src/astra/batch-2/manifest.json). They are sorted again only when the camera has moved 2 m.
import * as THREE from 'three';
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import MANIFEST from '../../assets/src/astra/batch-2/manifest.json' with { type: 'json' };
import { painted } from '../art/painted.js';
import { PATHS, pathDistance } from '../core/paths.ts';
import { sway } from '../render/materials.ts';
import { scene } from '../render/renderer.ts';
import { G } from '../state.ts';
import { clearable } from './tents.ts';

interface Row {
  id: string;
  file: string;
  lod: number;
  height_m: number;
  footprint_m: number[];
  lod1_from_m: number | null;
  lod2_from_m: number | null;
  material: string;
  paint_map: string;
}
const ROWS = MANIFEST as Row[];
/** The ids the world draws today (the harvest, scavenge and trail-edge pieces have no places yet). */
export const GROWTH_IDS = [
  'embercaps-single',
  'embercaps-button',
  'embercaps-spire',
  'grass',
  'fern',
  'lavender-spike',
  'coral-bloom',
  'puffball',
  'lantern-flower',
  'dandelion',
  'dandelion-orb-pod',
  'bell-flower',
  'hanging-vines',
  'canopy',
  'river-plants-lily-pad',
  'river-plants-lotus',
  'river-plants-reeds',
  'path-glow',
] as const;
export type GrowthId = (typeof GROWTH_IDS)[number];

/** One model: its geometry at each level, where each level starts (metres; two levels where Astra gives no third). */
export interface GrowthModel {
  id: GrowthId;
  lods: THREE.BufferGeometry[];
  from: number[];
  /** Authored height and footprint (widest), at scale 1. */
  h: number;
  foot: number;
  map: THREE.Texture;
  glow: boolean;
}
let GROWTH: Partial<Record<GrowthId, GrowthModel>> | null = null;
export const growthOff = (): boolean => new URLSearchParams(location.search).get('growth') === 'old';

/** Load the models the world uses. Each paint is loaded once (by its URL) and shared; geometries are baked plain. */
export async function loadGrowth(L: GLTFLoader): Promise<void> {
  GROWTH = null;
  if (growthOff()) return;
  const maps = new Map<string, THREE.Texture>();
  const out: Partial<Record<GrowthId, GrowthModel>> = {};
  await Promise.all(
    GROWTH_IDS.map(async (id) => {
      const rows = ROWS.filter((r) => r.id === id).sort((a, b) => a.lod - b.lod);
      const r0 = rows[0];
      if (!r0) throw new Error(`growth: no ${id} in the manifest`);
      const lods = await Promise.all(
        rows.map(async (r) => {
          const gl = await L.loadAsync(`assets/models/growth/${r.file}`);
          let geo: THREE.BufferGeometry | null = null;
          gl.scene.updateMatrixWorld(true);
          gl.scene.traverse((o) => {
            if (!(o instanceof THREE.Mesh) || geo) return;
            geo = (o.geometry as THREE.BufferGeometry).clone().applyMatrix4(o.matrixWorld);
            const m = o.material as THREE.MeshStandardMaterial;
            const known = maps.get(r.paint_map);
            if (m.map && !known) {
              m.map.colorSpace = THREE.SRGBColorSpace;
              maps.set(r.paint_map, m.map);
            } else m.map?.dispose(); // a second copy of a paint already loaded
            (o.geometry as THREE.BufferGeometry).dispose();
          });
          if (!geo) throw new Error(`growth: ${r.file} has no mesh`);
          return geo as THREE.BufferGeometry;
        }),
      );
      const map = maps.get(r0.paint_map);
      if (!map) throw new Error(`growth: ${id} has no paint`);
      const from = [0, r0.lod1_from_m ?? Infinity];
      if (r0.lod2_from_m !== null) from.push(r0.lod2_from_m);
      else lods.length = 2; // no third level: keep two, and the world's own far rules (never a null read as 0)
      out[id] = {
        id,
        lods,
        from,
        h: r0.height_m,
        foot: Math.max(...r0.footprint_m),
        map,
        glow: r0.material.endsWith('_glow'),
      };
    }),
  );
  GROWTH = out;
}
export const growth = (id: GrowthId): GrowthModel | null => GROWTH?.[id] ?? null;
export const growthOn = (): boolean => GROWTH !== null;

/** One plant: its foot (or pivot), rotation, uniform scale, tint, and whether Low quality may drop it. */
export interface GrowthItem {
  x: number;
  y: number;
  z: number;
  s: number;
  rx?: number;
  ry?: number;
  rz?: number;
  c?: THREE.Color;
  thin?: boolean;
  /** Widen across (x and z) by this much on top of s (vines read as ribbons, as the old ones did). */
  wide?: number;
}
export interface GrowthOpts {
  /** Wind (the world's sway shader) as top displacement per metre of height, as the old plant moved; 0 = still. */
  sway?: number;
  /** Hangs from its top (vines): sways from the top down and never flattens. */
  down?: boolean;
  /** Solid plants have colliders: dawn clearing must not hide them. */
  solid?: boolean;
  /** Land plants: none on a trail, smaller near its edge (as inst() does). Off for the river and the path glow. */
  land?: boolean;
  /** Tint only the red cap parts (embercaps); a white tint keeps Astra's red. */
  capTint?: boolean;
  selfLit?: number;
  /** How strongly Astra's luminous paint (_glow) lights itself; 0.45 by default. */
  glow?: number;
  /** The whole model lights itself this much, whatever its paint (the path glow, so the trails read at night). */
  emit?: number;
}
interface Pending {
  model: GrowthModel;
  opts: GrowthOpts;
  items: GrowthItem[];
}
const pending = new Map<string, Pending>();
/** Add plants to an id's set (one set per id and options); drawn by flushGrowth() once the world is placed. */
export function addGrowth(id: GrowthId, items: GrowthItem[], opts: GrowthOpts = {}): void {
  const model = growth(id);
  if (!model) return;
  const key = `${id}|${opts.solid ? 's' : ''}${opts.capTint ? 't' : ''}`;
  const p = pending.get(key) ?? { model, opts, items: [] };
  p.items.push(...items);
  pending.set(key, p);
}

/** One drawn set: every plant's matrix and tint, and one instanced mesh per level. */
interface GrowthSet {
  name: string;
  model: GrowthModel;
  n: number;
  pos: Float32Array;
  mats: Float32Array;
  cols: Float32Array;
  thin: Uint8Array;
  meshes: THREE.InstancedMesh[];
  far2: number[];
}
const sets: GrowthSet[] = [];
const last = { x: NaN, z: NaN, q: '' };

function growthMat(model: GrowthModel, o: GrowthOpts, key: string): THREE.Material {
  let m: THREE.MeshLambertMaterial = new THREE.MeshLambertMaterial({
    map: model.map,
    vertexColors: true,
    side: THREE.DoubleSide,
  });
  if (o.sway) m = sway(m, `growth-${key}`, o.sway / model.h, o.down);
  else m.customProgramCacheKey = () => `growth-${key}`;
  m = painted(m, {
    top: 0.3,
    selfLit: o.selfLit ?? (model.glow ? 0.4 : 0.3),
    rim: 0.25,
    rimColor: new THREE.Color('#6fd8e8'),
    shade: new THREE.Color('#1a2a40'),
  });
  const prev = m.onBeforeCompile.bind(m),
    prevKey = m.customProgramCacheKey.bind(m);
  m.customProgramCacheKey = () =>
    prevKey() +
    (model.glow ? `|glow${o.glow ?? 0.45}` : '') +
    (o.capTint ? '|cap' : '') +
    (o.emit ? `|emit${o.emit}` : '');
  m.onBeforeCompile = (s, r) => {
    prev(s, r);
    if (o.capTint) {
      // recolour only Astra's red (the cap) by the instance tint, at the same lightness; a white tint keeps the red.
      // The cap glows by where it is (vCap), since a pale tint has too little colour for the glow test below.
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying float vCap;')
        .replace(
          '#include <color_vertex>',
          `#include <color_vertex>
 vCap=0.;
 #if defined( USE_COLOR ) && defined( USE_INSTANCING_COLOR )
 { float red=smoothstep(.15,.45,color.r-max(color.g,color.b));float keep=step(2.97,instanceColor.r+instanceColor.g+instanceColor.b);
   float l=dot(color.rgb,vec3(.5,.35,.15))*2.;
   vColor.rgb=mix(color.rgb,mix(color.rgb,instanceColor*l,red),1.-keep);vCap=red*(1.-keep); }
 #endif`,
        );
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vCap;')
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
 totalEmissiveRadiance+=diffuseColor.rgb*${(o.glow ?? 0.45).toFixed(3)}*vCap;`,
        );
    }
    if (model.glow)
      // Astra's _glow: only the bright, saturated paint lights itself (caps, bulbs, petals); dark leaves and stems don't
      s.fragmentShader = s.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
 #ifdef USE_COLOR
 { float mx=max(vColor.r,max(vColor.g,vColor.b)),mn=min(vColor.r,min(vColor.g,vColor.b));
   totalEmissiveRadiance+=diffuseColor.rgb*${(o.glow ?? 0.45).toFixed(3)}*smoothstep(.35,.7,mx-mn)*smoothstep(.3,.7,mx); }
 #endif`,
      );
    if (o.emit)
      s.fragmentShader = s.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
 totalEmissiveRadiance+=diffuseColor.rgb*${o.emit.toFixed(3)};`,
      );
  };
  if (o.solid) m.userData.solid = true;
  else clearable(m);
  return m;
}

const tmp = new THREE.Object3D();
/** Draw every set added so far (call once, after the world is placed). */
export function flushGrowth(): void {
  const half = PATHS.width / 2;
  for (const [key, p] of pending) {
    let items = p.items;
    if (p.opts.land !== false)
      items = items.flatMap((it) => {
        const d = pathDistance(it.x, it.z) - half;
        if (d < 0.3) return [];
        return d < 1.5 ? [{ ...it, s: it.s * (0.55 + 0.45 * ((d - 0.3) / 1.2)) }] : [it];
      });
    const n = items.length,
      pos = new Float32Array(n * 2),
      mats = new Float32Array(n * 16),
      cols = new Float32Array(n * 3),
      thin = new Uint8Array(n);
    items.forEach((it, i) => {
      tmp.position.set(it.x, it.y, it.z);
      tmp.rotation.set(it.rx ?? 0, it.ry ?? 0, it.rz ?? 0);
      tmp.scale.set(it.s * (it.wide ?? 1), it.s, it.s * (it.wide ?? 1));
      tmp.updateMatrix();
      tmp.matrix.toArray(mats, i * 16);
      const c = it.c ?? new THREE.Color(1, 1, 1);
      cols.set([c.r, c.g, c.b], i * 3);
      pos.set([it.x, it.z], i * 2);
      thin[i] = it.thin ? 1 : 0;
    });
    const mat = growthMat(p.model, p.opts, key);
    const meshes = p.model.lods.map((g, l) => {
      const m = new THREE.InstancedMesh(g, mat, Math.max(n, 1));
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(n, 1) * 3), 3);
      m.count = 0;
      m.frustumCulled = false;
      m.name = `growth:${key}:${l}`;
      m.userData.growth = true;
      scene.add(m);
      return m;
    });
    sets.push({
      name: key,
      model: p.model,
      n,
      pos,
      mats,
      cols,
      thin,
      meshes,
      far2: p.model.from.map((d) => d * d),
    });
  }
  pending.clear();
  last.x = NaN;
}

/** Sort each set's plants into its levels by distance from the camera, when it has moved 2 m (or quality changed). */
export function updateGrowth(cam: THREE.Vector3, force = false): void {
  if (!sets.length) return;
  const q = G.Q;
  if (!force && q === last.q && Math.hypot(cam.x - last.x, cam.z - last.z) < 2) return;
  last.x = cam.x;
  last.z = cam.z;
  last.q = q;
  const low = q !== 'high';
  for (const s of sets) {
    const counts = s.meshes.map(() => 0),
      L = s.meshes.length;
    // Low quality draws half the thinnable plants, as the old meshes did (the first half: the same plants each time)
    const keepN = Math.ceil(s.n / 2);
    for (let i = 0; i < s.n; i++) {
      if (low && s.thin[i] && i >= keepN) continue;
      const dx = (s.pos[i * 2] ?? 0) - cam.x,
        dz = (s.pos[i * 2 + 1] ?? 0) - cam.z,
        d2 = dx * dx + dz * dz;
      let l = 0;
      while (l + 1 < L && d2 >= (s.far2[l + 1] ?? Infinity)) l++;
      const m = s.meshes[l];
      if (!m) continue;
      const k = counts[l] ?? 0;
      m.instanceMatrix.array.set(s.mats.subarray(i * 16, i * 16 + 16), k * 16);
      m.instanceColor?.array.set(s.cols.subarray(i * 3, i * 3 + 3), k * 3);
      counts[l] = k + 1;
    }
    s.meshes.forEach((m, l) => {
      m.count = counts[l] ?? 0;
      m.visible = m.count > 0;
      m.instanceMatrix.clearUpdateRanges();
      m.instanceMatrix.addUpdateRange(0, m.count * 16);
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) {
        m.instanceColor.clearUpdateRanges();
        m.instanceColor.addUpdateRange(0, m.count * 3);
        m.instanceColor.needsUpdate = true;
      }
    });
  }
}

/** For tests and the review: each set's plants, and how many each level draws now. */
export function growthStats(): { name: string; n: number; lods: number[] }[] {
  return sets.map((s) => ({ name: s.name, n: s.n, lods: s.meshes.map((m) => m.count) }));
}
export function initGrowth1(): void {
  pending.clear();
  for (const s of sets) for (const m of s.meshes) scene.remove(m);
  sets.length = 0;
}

/** Height of a geometry at scale 1 (a kit piece's authored height). */
export function geoH(g: THREE.BufferGeometry): number {
  g.computeBoundingBox();
  const b = g.boundingBox;
  return b ? b.max.y - b.min.y : 1;
}
/** 0..1 from a position (no draws from the seeded stream). */
export const hash01 = (x: number, z: number, k: number): number => {
  const s = Math.sin(x * 127.1 + z * 311.7 + k * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
/** A plant of world height h at its foot: the uniform scale for this model. */
export const scaleFor = (id: GrowthId, h: number): number => h / (growth(id)?.h ?? 1);
