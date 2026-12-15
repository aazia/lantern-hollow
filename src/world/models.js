// Hand-painted models made in Blender (tools/blender, assets/), loaded at start.
// (Split from the single-file client in P2; behaviour unchanged.)
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as THREE_ from 'three';
import { painted } from '../art/painted.js';
import { G } from '../state.js';

let KIT, REEF, lin;
export async function loadModels() {
  if (location.protocol === 'file:') return null;
  try {
    const L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const names = ['a', 'b', 'c', 'parasol', 'spotted', 'bell', 'funnel'];
    const gl = await Promise.all(names.map((v) => L.loadAsync(`assets/models/giant-mushroom-${v}.glb`)));
    const infos = gl.map((g) => {
      const root = g.scene,
        info = { root };
      root.traverse((o) => {
        if (!o.isMesh) return;
        const m = o.material,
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
          o.material = painted(
            new THREE_.MeshLambertMaterial({ map: m.map, vertexColors: true }),
            n === 'cap'
              ? { top: 0.5, selfLit: 0.5, rim: 0.45, rimColor: lin('#d8ccff'), shade: lin('#2a2350') }
              : { top: 0.35, selfLit: 0.3, rim: 0.25, rimColor: lin('#6fd8e8'), shade: lin('#2a2350') },
          );
          if (n !== 'cap') o.material.color.setScalar(0.62);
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
    const bakeKit = (gl) => {
      const out = {};
      gl.scene.updateMatrixWorld(true);
      gl.scene.traverse((o) => {
        if (!o.isMesh) return;
        const g = new THREE_.BufferGeometry();
        for (const [k, a] of Object.entries(o.geometry.attributes)) {
          const f = new Float32Array(a.count * a.itemSize);
          for (let i = 0; i < a.count; i++)
            for (let j = 0; j < a.itemSize; j++) f[i * a.itemSize + j] = a.getComponent(i, j);
          g.setAttribute(k, new THREE_.BufferAttribute(f, a.itemSize));
        }
        if (o.geometry.index) g.setIndex(o.geometry.index.clone());
        g.applyMatrix4(o.matrixWorld);
        g.computeBoundingSphere();
        out[o.name] = g;
      });
      return out;
    };
    KIT = bakeKit(await L.loadAsync('assets/models/groundcover.glb'));
    REEF = await L.loadAsync('assets/models/reef.glb').then(bakeKit, (e) => {
      console.warn('Reef kit unavailable:', e.message);
      return null;
    });
    return Object.fromEntries(names.map((n, i) => [n, infos[i]]));
  } catch (e) {
    console.warn('Mushroom models unavailable, using procedural ones:', e.message);
    KIT = null;
    return null;
  }
}
export function initModels1() {
  // hand-painted models made in Blender (tools/blender, assets/). If they can't load (offline, opened as a file),
  // the procedural mushrooms are used instead so the game always works.
  G.MODELS = null;
  KIT = null;
  REEF = null;
  G.REEFM = [];
  lin = (h) => new THREE_.Color(h).convertSRGBToLinear();
}
export { KIT, REEF };
