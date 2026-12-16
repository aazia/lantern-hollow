// Style test (dev only, ?styletest): Azia's style comparison, 2026-12-16. Loads the test giant
// mushroom and stump cluster (tools/blender/styletest.py: painted on a dense mesh, baked to
// colour and normal maps) and lets a screenshot script place them: window.__style.place(...).
// Never loaded in normal play; remove once a direction is chosen.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { painted } from '../art/painted.js';
import { scene } from '../render/renderer.ts';
import { H } from './terrain.ts';

type Piece = 'giant' | 'stump' | 'grass';

export async function loadStyleTest(): Promise<void> {
  const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('assets/models/styletest.glb');
  const parts: Record<string, THREE.Mesh> = {};
  g.scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const m = o.material as THREE.MeshStandardMaterial;
    if (o.name.includes('glow') || o.name.includes('babies'))
      o.material = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.1, 1.1, 1.1), toneMapped: false, side: THREE.DoubleSide });
    else if (m.map)  // the painted bake carries its own light: mostly self-lit, a soft top ramp and a teal rim
      o.material = painted(new THREE.MeshLambertMaterial({ map: m.map, normalMap: m.normalMap }), { top: 0.18, selfLit: 0.85, rim: 0.45 });
    else o.material = painted(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { top: 0.3, selfLit: 0.6, rim: 0.3 });
    parts[o.name] = o;
  });
  const group = (names: string[]) => {
    const out = new THREE.Group();
    for (const n of names) if (parts[n]) out.add(parts[n].clone());
    return out;
  };
  const SETS: Record<Piece, string[]> = {
    giant: ['st_giant', 'st_giant_glow', 'st_giant_babies'],
    stump: ['st_stump'],
    grass: ['st_grass'],
  };
  window.__style = {
    place(piece: Piece, x: number, z: number, scale: number, rotY = 0) {
      const o = group(SETS[piece]);
      o.position.set(x, H(x, z) - 0.05 * scale, z);
      o.scale.setScalar(scale);
      o.rotation.y = rotY;
      scene.add(o);
      return o.uuid;
    },
  };
}

declare global {
  interface Window {
    __style?: { place(piece: Piece, x: number, z: number, scale: number, rotY?: number): string };
  }
}
