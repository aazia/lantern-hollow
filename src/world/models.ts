// Hand-painted models made in Blender (tools/blender, assets/), loaded at start.
// (Split from the single-file client in P2; behaviour unchanged.)
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as THREE_ from 'three';
import { painted } from '../art/painted.js';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { G } from '../state.ts';
import { loadGrowth } from './growth.ts';

/** One giant-mushroom model: its scene, cap radius, where its gills are, and its stem radius. */
export interface ModelInfo {
  root: THREE_.Group;
  gill?: THREE_.Vector3;
  capR?: number;
  stemR: number;
}
/** The loaded mushroom models by name ('a', 'b', 'c', 'parasol', 'spotted', 'bell', 'funnel'). */
export type Models = Record<string, ModelInfo>;
/** A kit of baked geometries by mesh name (ground cover, reef). */
export type Kit = Record<string, THREE_.BufferGeometry>;

/** The ground-cover kit (assets/models/groundcover.glb): one geometry per plant. */
export interface GroundKit {
  spike: THREE_.BufferGeometry;
  blooms: THREE_.BufferGeometry;
  smallstem: THREE_.BufferGeometry;
  smallcap: THREE_.BufferGeometry;
  puffball: THREE_.BufferGeometry;
  grass: THREE_.BufferGeometry;
  fern: THREE_.BufferGeometry;
}
function groundKit(k: Kit): GroundKit {
  const get = (n: string): THREE_.BufferGeometry => {
    const g = k[n];
    if (!g) throw new Error(`groundcover.glb has no ${n}`);
    return g;
  };
  return {
    spike: get('spike'),
    blooms: get('blooms'),
    smallstem: get('smallstem'),
    smallcap: get('smallcap'),
    puffball: get('puffball'),
    grass: get('grass'),
    fern: get('fern'),
  };
}
let KIT: GroundKit | null, REEF: Kit | null, BOARD: Kit | null;
function lin(h: THREE_.ColorRepresentation): THREE_.Color {
  return new THREE_.Color(h).convertSRGBToLinear();
}
/** glTF materials load as MeshStandardMaterial: a map, an emissive colour, and a name that says which part they are. */
type GltfMaterial = THREE_.MeshStandardMaterial;
function errMsg(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
export async function loadModels(): Promise<Models | null> {
  if (location.protocol === 'file:') return null;
  try {
    const L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const names = ['a', 'b', 'c', 'parasol', 'spotted', 'bell', 'funnel'];
    const gl = await Promise.all(names.map((v) => L.loadAsync(`assets/models/giant-mushroom-${v}.glb`)));
    const infos = gl.map((g) => {
      const root = g.scene,
        info: ModelInfo = { root, stemR: 0 };
      root.traverse((o) => {
        if (!(o instanceof THREE_.Mesh)) return;
        const m = o.material as GltfMaterial,
          n = m.name;
        if (n === 'gill') {
          o.material = new THREE_.MeshBasicMaterial({
            map: m.map,
            color: new THREE_.Color(0.6, 0.46, 0.48),
            side: THREE_.DoubleSide,
          });
          const b = new THREE_.Box3().setFromObject(o);
          info.gill = b.getCenter(new THREE_.Vector3());
          info.gill.y = b.min.y;
        } else if (n === 'bell' || n === 'funnel') {
          o.material = new THREE_.MeshBasicMaterial({
            map: m.map,
            color: new THREE_.Color(1, 1, 1).multiplyScalar(n === 'bell' ? 1.3 : 0.62),
            side: THREE_.DoubleSide,
          });
          const b = new THREE_.Box3().setFromObject(o);
          info.gill = b.getCenter(new THREE_.Vector3());
          info.capR = Math.max(info.capR || 0, (b.max.x - b.min.x) / 2);
        } else if (n === 'spots')
          o.material = new THREE_.MeshBasicMaterial({ color: new THREE_.Color(1.0, 0.82, 0.68) });
        else if (n.startsWith('glow'))
          o.material = new THREE_.MeshBasicMaterial({ color: m.emissive.clone().multiplyScalar(1.4) });
        else {
          const pm = painted(
            new THREE_.MeshLambertMaterial({ map: m.map, vertexColors: true }),
            n === 'cap'
              ? { top: 0.5, selfLit: 0.5, rim: 0.45, rimColor: lin('#d8ccff'), shade: lin('#2a2350') }
              : { top: 0.35, selfLit: 0.3, rim: 0.25, rimColor: lin('#6fd8e8'), shade: lin('#2a2350') },
          );
          o.material = pm;
          if (n !== 'cap') pm.color.setScalar(0.62);
          if (n === 'cap') {
            const b = new THREE_.Box3().setFromObject(o);
            info.capR = (b.max.x - b.min.x) / 2;
          }
        }
      });
      info.stemR = 0.07;
      return info;
    });
    // compressed meshes keep positions in a -1..1 box plus a node scale: bake that scale in (as plain floats)
    const bakeKit = (gl: GLTF): Kit => {
      const out: Kit = {};
      gl.scene.updateMatrixWorld(true);
      gl.scene.traverse((o) => {
        if (!(o instanceof THREE_.Mesh)) return;
        const geo: THREE_.BufferGeometry = o.geometry;
        const g = new THREE_.BufferGeometry();
        for (const [k, a] of Object.entries(geo.attributes)) {
          const f = new Float32Array(a.count * a.itemSize);
          for (let i = 0; i < a.count; i++)
            for (let j = 0; j < a.itemSize; j++) f[i * a.itemSize + j] = a.getComponent(i, j);
          g.setAttribute(k, new THREE_.BufferAttribute(f, a.itemSize));
        }
        if (geo.index) g.setIndex(geo.index.clone());
        g.applyMatrix4(o.matrixWorld);
        g.computeBoundingSphere();
        out[o.name] = g;
      });
      return out;
    };
    KIT = groundKit(bakeKit(await L.loadAsync('assets/models/groundcover.glb')));
    // Astra's small growth (batch 2): if it can't load, the kit above draws the plants as before
    await loadGrowth(L).catch((e: unknown) => console.warn('Small-growth models unavailable:', errMsg(e)));
    REEF = await L.loadAsync('assets/models/reef.glb').then(bakeKit, (e: unknown) => {
      console.warn('Reef kit unavailable:', errMsg(e));
      return null;
    });
    BOARD = await L.loadAsync('assets/models/board.glb').then(bakeKit, (e: unknown) => {
      console.warn('Forum board model unavailable:', errMsg(e));
      return null;
    });
    const models: Models = {};
    infos.forEach((info, i) => {
      const n = names[i];
      if (n) models[n] = info;
    });
    return models;
  } catch (e) {
    console.warn('Mushroom models unavailable, using procedural ones:', errMsg(e));
    KIT = null;
    return null;
  }
}
export function initModels1(): void {
  // hand-painted models made in Blender (tools/blender, assets/). If they can't load (offline, opened as a file),
  // the procedural mushrooms are used instead so the game always works.
  G.MODELS = null;
  KIT = null;
  REEF = null;
  BOARD = null;
  G.REEFM = [];
}
export { KIT, REEF, BOARD };
