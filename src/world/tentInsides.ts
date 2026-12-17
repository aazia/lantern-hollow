// The furniture inside the tents (stool, pantry box, food bowl, mat; Astra's, made by Azia with Astra), placed by
// content/rules/tent-layouts.json (src/world/tent-layouts.ts) in tent-local metres and scaled with the tent. Decorative only: never solid, and
// it never touches the world's random stream. One InstancedMesh per item per level across every camp, so a whole
// camp costs at most 8 draws: LOD1 past insideLod[0], nothing past insideLod[1] (times the tent's scale).
import * as THREE from 'three';
import { painted } from '../art/painted.js';
import { TENT_LAYOUTS, type PlacedTent } from './tent-layouts.ts';
import type { TentKit } from './tents.ts';

export const INSIDE_ITEMS = ['stool', 'pantry-box', 'food-bowl', 'mat'] as const;
export type InsideItem = (typeof INSIDE_ITEMS)[number];
const LEVELS = ['', '_lod1'] as const;

/** Which furniture level a tent shows from this far away: 0, 1, or null (not drawn). */
export function insideLevel(distance: number, scale: number): 0 | 1 | null {
  const [near, far] = TENT_LAYOUTS.insideLod;
  return distance < near * scale ? 0 : distance < far * scale ? 1 : null;
}

const tentM = new THREE.Matrix4(),
  localM = new THREE.Matrix4(),
  q = new THREE.Quaternion(),
  up = new THREE.Vector3(0, 1, 0),
  v = new THREE.Vector3(),
  sv = new THREE.Vector3();
/** World matrices of every piece of furniture in these tents, by item and level, for a camera at `eye`. */
export function insideMatrices(
  tents: readonly PlacedTent[],
  eye: { x: number; y: number; z: number },
): Map<string, THREE.Matrix4[]> {
  const out = new Map<string, THREE.Matrix4[]>();
  for (const t of tents) {
    const level = insideLevel(Math.hypot(t.x - eye.x, t.y - eye.y, t.z - eye.z), t.scale);
    if (level === null) continue;
    tentM.compose(v.set(t.x, t.y, t.z), q.setFromAxisAngle(up, t.yaw), sv.setScalar(t.scale));
    for (const p of TENT_LAYOUTS.layouts[t.shape]) {
      const item = p.id.replace(/^tent-insides-/, '');
      if (!(INSIDE_ITEMS as readonly string[]).includes(item)) continue; // the stake and the frog are drawn elsewhere
      localM.compose(v.fromArray(p.position), q.setFromAxisAngle(up, p.yaw), sv.fromArray(p.scale));
      const key = `${item}${LEVELS[level]}`;
      let list = out.get(key);
      if (!list) out.set(key, (list = []));
      list.push(new THREE.Matrix4().multiplyMatrices(tentM, localM));
    }
  }
  return out;
}

/** The furniture of every standing tent, as a few instanced meshes. Add `.group` to the scene once. */
export class TentInsides {
  readonly group = new THREE.Group();
  private readonly meshes = new Map<string, THREE.InstancedMesh>();
  private tents: PlacedTent[] = [];
  private last = '';

  constructor(kit: TentKit, capacity = 64) {
    this.group.name = 'tentInsides';
    let mat: THREE.Material | null = null;
    for (const item of INSIDE_ITEMS)
      for (const l of LEVELS) {
        const geo = kit[`inside_${item}${l}`];
        if (!geo) continue; // ?props=old: the old tents file has no furniture
        mat ??= painted(
          new THREE.MeshLambertMaterial({
            vertexColors: true,
            map: (geo.userData.map as THREE.Texture) ?? null,
          }),
          { top: 0.35, selfLit: 0.4, rim: 0.2 },
        );
        const m = new THREE.InstancedMesh(geo, mat, capacity);
        m.name = `inside:${item}${l}`;
        m.count = 0;
        m.frustumCulled = false; // instances are spread over the camp; bounds would need recomputing every change
        this.meshes.set(`${item}${l}`, m);
        this.group.add(m);
      }
  }

  /** The standing tents changed (camps redrawn). */
  setTents(tents: readonly PlacedTent[]): void {
    this.tents = [...tents];
    this.last = '';
  }

  /** Each frame: rewrite the instances only when some tent changes level. */
  update(eye: { x: number; y: number; z: number }): void {
    const key = this.tents
      .map((t) => insideLevel(Math.hypot(t.x - eye.x, t.y - eye.y, t.z - eye.z), t.scale) ?? '-')
      .join('');
    if (key === this.last) return;
    this.last = key;
    const all = insideMatrices(this.tents, eye);
    for (const [k, m] of this.meshes) {
      const list = (all.get(k) ?? []).slice(0, m.instanceMatrix.count);
      list.forEach((x, i) => m.setMatrixAt(i, x));
      m.count = list.length;
      m.visible = list.length > 0;
      m.instanceMatrix.needsUpdate = true;
    }
  }

  /** Draw calls the furniture costs right now (for tests and the perf harness). */
  draws(): number {
    return [...this.meshes.values()].filter((m) => m.visible && m.count > 0).length;
  }
}
