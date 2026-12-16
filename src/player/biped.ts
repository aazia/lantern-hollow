// People bodies from visuals' biped kit (assets §18.5): buildCreature with plan "biped". The kit .glb lives in
// assets/src, which the build doesn't copy, so Vite bundles it and the loader below maps the kit path to it.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { buildCreature, type BuiltCreature } from '../creatures/assemble.js';
import settlerPreset from '../../content/creatures/settler.json';

const KIT_URL = new URL('../../assets/src/models/creatures/kit-biped.glb', import.meta.url).href;
let gltf: GLTFLoader | null = null;
const loader = {
  loadAsync(url: string): Promise<unknown> {
    gltf ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    return gltf.loadAsync(url.endsWith('kit-biped.glb') ? KIT_URL : url);
  },
};

/** The neutral settler preset (content/creatures/settler.json), the base every settler starts from. */
export const SETTLER: Record<string, unknown> = settlerPreset;

/** Build one person from a biped genome (missing fields come from the settler preset; sanitizeGenome clamps). */
export function buildPerson(genome: Record<string, unknown> = SETTLER): Promise<BuiltCreature> {
  return buildCreature({ ...SETTLER, ...genome, plan: 'biped' }, loader);
}
