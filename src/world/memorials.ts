// Memorial trees in the world (survival.md §16.6): Astra's Batch 6 (made by Azia with Astra). Where a settler died for
// good a tree grows, shaped like them: one of four stages (memorialStage, src/sim/memorial.ts) for their kin, posed
// with their death-time shape, scaled by growth × size, facing the river. Three levels (25 / 60 m). A change of stage
// cross-fades over 3 s. Not solid: people walk up to grieve. The map keeps using src/player/memorials.ts.
//
// The posing is a TypeScript port of her reference adapter (Batch 6 Runtime/memorial.mjs, read, never run): shape
// keys weighted by stage (0, .4, .8, 1) and clamped to her rig's ranges, the within-stage `grow` key, runtime bone
// stretches (shoulders, arms, legs, neck) and stoop, the top kept at her four metres, and tints for bark, leaf and
// blossom. Until the server sends the shape (backend1), a tree is a plain one of the dead life's kin (or drifter),
// size 1, neutral, with no crown (Azia, 2026-12-16): never a guess from a later life. Her optional accents (ear,
// wing, antennae, tusk and ruff buds) come with the shape.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { scene } from '../render/renderer.ts';
import { memorials, type Memorial } from '../player/memorials.ts';
import { MEMORIAL_STAGES, type MemorialStage, memorialStage, memorialStageGrow } from '../sim/memorial.ts';
import { doorToRiver } from '../core/tents.ts';
import type { KinId } from '../../shared/settler.ts';
import { H } from './terrain.ts';
import { clearClaims } from './tents.ts';
import { RIG, type TreeLook, clamp, tint, treeLook } from './memorialLook.ts';

/** Level distances (m), hers. */
export const MEMORIAL_LOD = [0, 25, 60] as const;
const LEVELS = ['', '_lod1', '_lod2'] as const;
/** Shape-key weight by stage (her `weight`): a seedling shows none of the person yet, a mature tree all. */
const STAGE_WEIGHT: Record<MemorialStage, number> = { seedling: 0, sapling: 0.4, young: 0.8, mature: 1 };
const FADE_S = 3;
/** Plants are cleared this far round a tree (m). */
export const CLEAR_R = 1.5;
const URL = 'assets/models/memorials/';

/** A stretch along a bone's direction by v (her `stretch`). */
function stretch(dir: THREE.Vector3, v: number): THREE.Matrix4 {
  const { x, y, z: w } = dir.normalize();
  return new THREE.Matrix4().set(
    1 + v * x * x,
    v * x * y,
    v * x * w,
    0,
    v * x * y,
    1 + v * y * y,
    v * y * w,
    0,
    v * x * w,
    v * y * w,
    1 + v * w * w,
    0,
    0,
    0,
    0,
    1,
  );
}

const ROLE: Record<string, 'bark' | 'leaf' | 'blossom' | undefined> = {
  bark_paint: 'bark',
  leaf: 'leaf',
  blossom_glow: 'blossom',
};

/** One level of one tree: her `prepare`, posed once (and again only when the growth or look changes). */
class TreeLevel {
  readonly root: THREE.Object3D;
  readonly subs: THREE.SkinnedMesh[] = [];
  private readonly orig = new Map<string, THREE.Vector3>();
  constructor(
    template: THREE.Object3D,
    private readonly stage: MemorialStage,
    atlas: THREE.Texture,
  ) {
    this.root = cloneSkinned(template);
    this.root.traverse((o) => {
      const s = o as THREE.SkinnedMesh;
      if (!s.isSkinnedMesh) return;
      const m = (s.material as THREE.MeshBasicMaterial).clone();
      m.map = atlas;
      s.material = m;
      this.subs.push(s);
    });
    if (!this.subs.length || this.subs[0]?.skeleton.bones.length !== RIG.bones.length)
      throw new Error('memorial: not her rig');
    for (const b of RIG.bones) {
      const o = this.root.getObjectByName(b.name);
      if (o) this.orig.set(b.name, o.position.clone());
    }
  }

  pose(growth: number, look: TreeLook): void {
    const g = clamp(growth, 0.08, 1),
      amt = STAGE_WEIGHT[this.stage];
    const v: Record<string, number> = Object.fromEntries(
      RIG.morphs.map((m) => [m.name, amt * clamp(look.morphs[m.name] ?? 0, m.range[0], m.range[1])]),
    );
    v.grow = memorialStageGrow(g);
    if (look.crown !== 'none') v[`hair_${look.crown}`] = amt;
    for (const o of this.subs) {
      for (const [k, i] of Object.entries(o.morphTargetDictionary ?? {}))
        if (o.morphTargetInfluences) o.morphTargetInfluences[i] = v[k] ?? 0;
      const role = ROLE[(o.material as THREE.Material).name];
      (o.material as THREE.MeshBasicMaterial).color.copy(
        role === 'bark'
          ? tint(undefined, 'bark')
          : role === 'leaf'
            ? tint(look.hairColour, 'leaf')
            : role === 'blossom'
              ? tint(look.glow, 'blossom')
              : new THREE.Color(1, 1, 1),
      );
    }
    // runtime bones: stretch along each bone, a child cancelling its parent's stretch; stoop bends the trunk
    const scales = new Map<string, THREE.Matrix4>();
    const at = new THREE.Vector3(),
      tail = new THREE.Vector3();
    for (const b of RIG.bones) {
      const o = this.root.getObjectByName(b.name);
      const home = this.orig.get(b.name);
      if (!o || !home) continue;
      const n = b.name;
      const amount = n.startsWith('shoulder_')
        ? 0.6 * (v.shoulders ?? 0)
        : n.startsWith('branch_')
          ? (v.arm_length ?? 0)
          : n === 'trunk_base' || n.startsWith('root_')
            ? (v.leg_length ?? 0)
            : n === 'neck'
              ? (v.neck_length ?? 0)
              : 0;
      const bend =
        ((['trunk_mid', 'trunk_top'].includes(n) ? 40 : n === 'neck' ? 20 : 0) * (v.stoop ?? 0) * Math.PI) /
        180;
      const scale = stretch(tail.fromArray(b.tail).sub(at.fromArray(b.head)), amount);
      scales.set(n, scale);
      const m = new THREE.Matrix4().makeTranslation(home);
      const ps = b.parent ? scales.get(b.parent) : undefined;
      if (ps) m.multiply(ps.clone().invert());
      o.matrixAutoUpdate = false;
      o.matrix.copy(m.multiply(new THREE.Matrix4().makeRotationX(bend)).multiply(scale));
      o.matrixWorldNeedsUpdate = true;
    }
    this.root.scale.setScalar(look.size * g);
    this.root.updateMatrixWorld(true);
    // keep the highest painted tip at her four metres (in the tree's own space)
    const main = this.subs[0] as THREE.SkinnedMesh;
    const p = new THREE.Vector3();
    let top = 0;
    const count = main.geometry.attributes.position?.count ?? 0;
    for (let i = 0; i < count; i++) top = Math.max(top, main.getVertexPosition(i, p).y);
    const root = this.root.getObjectByName('root');
    if (root && top > 0) {
      root.matrix.premultiply(new THREE.Matrix4().makeScale(1, 4 / top, 1));
      root.matrixWorldNeedsUpdate = true;
    }
    this.root.updateMatrixWorld(true);
    for (const o of this.subs) o.computeBoundingSphere();
  }

  fade(alpha: number): void {
    for (const o of this.subs) {
      const m = o.material as THREE.Material;
      m.opacity = clamp(alpha);
      const t = alpha < 1;
      if (t !== m.transparent) {
        m.transparent = t;
        m.depthWrite = !t;
        m.needsUpdate = true;
      }
    }
    this.root.visible = alpha > 0;
  }

  dispose(): void {
    for (const o of this.subs) (o.material as THREE.Material).dispose();
  }
}

/** One tree (all three levels) of one stage. */
interface Tree {
  stage: MemorialStage;
  lod: THREE.LOD;
  levels: TreeLevel[];
}
interface Planted {
  id: string;
  group: THREE.Group;
  name: string;
  key: string;
  tree: Tree | null;
  /** The tree being replaced, fading out, and the seconds since the new one came. */
  old: Tree | null;
  fadeT: number;
  loading: boolean;
}

// ---------- loading ----------
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const templates = new Map<string, Promise<THREE.Object3D>>();
let atlasP: Promise<THREE.Texture> | null = null;
const fileOf = (stage: MemorialStage, kin: KinId, level: string) =>
  `memorial-tree-${stage}-${kin}${level}.glb`;
function template(file: string): Promise<THREE.Object3D> {
  let p = templates.get(file);
  if (!p) templates.set(file, (p = loader.loadAsync(URL + file).then((g) => g.scene)));
  return p;
}
function atlas(): Promise<THREE.Texture> {
  return (atlasP ??= new THREE.TextureLoader().loadAsync(URL + 'atlas.webp').then((t) => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.flipY = false; // glTF's convention: her UVs were made for the embedded atlas
    return t;
  }));
}

async function buildTree(stage: MemorialStage, look: TreeLook, growth: number): Promise<Tree> {
  const [tex, ...tpls] = await Promise.all([
    atlas(),
    ...LEVELS.map((l) => template(fileOf(stage, look.kin, l))),
  ]);
  const lod = new THREE.LOD();
  const levels = tpls.map((t, i) => {
    const level = new TreeLevel(t, stage, tex);
    level.pose(growth, look);
    lod.addLevel(level.root, MEMORIAL_LOD[i]);
    return level;
  });
  return { stage, lod, levels };
}
const dropTree = (p: Planted, t: Tree | null): void => {
  if (!t) return;
  p.group.remove(t.lod);
  t.levels.forEach((l) => l.dispose());
};

// ---------- the world's trees ----------
const OLD = typeof location !== 'undefined' && new URLSearchParams(location.search).get('props') === 'old';
const planted = new Map<string, Planted>();
let seen: readonly Memorial[] | null = null;
const group = new THREE.Group();
group.name = 'memorials';

function sync(list: readonly Memorial[]): void {
  if (!group.parent) scene.add(group);
  const keep = new Set<string>();
  for (const m of list) {
    keep.add(m.id);
    const look = treeLook(m);
    const stage = memorialStage(m.growth);
    let p = planted.get(m.id);
    if (!p) {
      const g = new THREE.Group();
      g.name = `memorial:${m.id}`;
      g.position.set(m.x, H(m.x, m.z), m.z);
      g.rotation.y = doorToRiver(m.x, m.z); // facing the river
      g.userData = { kind: 'memorial', name: m.name };
      group.add(g);
      p = { id: m.id, group: g, name: m.name, key: '', tree: null, old: null, fadeT: 0, loading: false };
      planted.set(m.id, p);
    }
    const key = JSON.stringify([stage, look, Math.round(m.growth * 200)]);
    if (key === p.key) continue;
    p.key = key;
    if (p.tree && p.tree.stage === stage && p.tree.levels.length) {
      // same stage: pose again (growth or look changed)
      p.tree.levels.forEach((l) => l.pose(m.growth, look));
      continue;
    }
    const target = p;
    target.loading = true;
    void buildTree(stage, look, m.growth)
      .then((t) => {
        if (planted.get(target.id) !== target || target.key !== key)
          return t.levels.forEach((l) => l.dispose());
        // a first tree just appears; a new stage cross-fades over the old one (hers: 3 s)
        if (target.tree) {
          dropTree(target, target.old);
          target.old = target.tree;
          target.fadeT = 0;
          t.levels.forEach((l) => l.fade(0));
        }
        target.tree = t;
        target.group.add(t.lod);
      })
      .catch(() => undefined) // a tree that can't load just isn't drawn; the map still shows it
      .finally(() => (target.loading = false));
  }
  // the plants step back round each tree (her 1.5 m clearance; the seedling stays walkable)
  clearClaims(
    list.map((m) => ({ x: m.x, z: m.z, r: CLEAR_R })),
    'memorials',
  );
  for (const [id, p] of planted)
    if (!keep.has(id)) {
      dropTree(p, p.tree);
      dropTree(p, p.old);
      group.remove(p.group);
      planted.delete(id);
    }
}

/** Each frame: follow the server's list, and run any stage cross-fades. */
export function updMemorials(dt: number): void {
  if (OLD) return;
  const list = memorials();
  if (list !== seen) {
    seen = list;
    sync(list);
  }
  for (const p of planted.values()) {
    if (!p.old || !p.tree) continue;
    p.fadeT += dt;
    const f = clamp(p.fadeT / FADE_S);
    p.old.levels.forEach((l) => l.fade(1 - f));
    p.tree.levels.forEach((l) => l.fade(f));
    if (f >= 1) {
      dropTree(p, p.old);
      p.old = null;
    }
  }
}

/** The trees standing, for the hover tag: where, whose, and how far grown. */
export function memorialTrees(): { name: string; at: THREE.Vector3; stage: MemorialStage | null }[] {
  return [...planted.values()].map((p) => ({
    name: p.name,
    at: p.group.position
      .clone()
      .add(new THREE.Vector3(0, 1.2 * (p.group.children[0]?.children[0]?.scale.y ?? 0.3), 0)),
    stage: p.tree?.stage ?? null,
  }));
}

/** For tests. */
export function memorialsState(): {
  id: string;
  stage: MemorialStage | null;
  kin: string | null;
  fading: boolean;
  loading: boolean;
}[] {
  return [...planted.values()].map((p) => ({
    id: p.id,
    stage: p.tree?.stage ?? null,
    kin: (JSON.parse(p.key || '[null,{"kin":null}]') as [unknown, { kin: string | null }])[1].kin,
    fading: !!p.old,
    loading: p.loading,
  }));
}
export const MEMORIAL_STAGE_NAMES = MEMORIAL_STAGES.map((s) => s.stage);
