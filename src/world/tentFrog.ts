// The tent frog (Astra's, made by Azia with Astra): one per standing tent, a 15 cm frog on its lily pad just outside
// the door (frogSpot in src/world/tent-layouts.ts), at its own size whatever the tent's. Three levels (near 8 m,
// mid 20 m); only the level on screen animates, and a new level picks up the clip where the old one was. It idles,
// blinks now and then, and croaks or hops when asked (playFrog). Not solid. Client's frog card (src/npc/frog.ts)
// finds the player's own frog with tentFrogOf (src/player/camps.ts) and targets it by userData.kind 'tent-frog'.
// Naming and awakening are later: setFrogName and setFrogAwake only keep the value for now.
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { painted } from '../art/painted.js';

const LEVELS = ['', '_lod1', '_lod2'] as const;
/** Where each level starts (m), from her manifest. */
export const FROG_LOD = [0, 8, 20] as const;
/** Past this the frog holds still (nobody can see a 15 cm frog breathe from there). */
const ANIMATE_WITHIN = 30;
export const FROG_CLIPS = ['idle', 'blink', 'croak', 'hop'] as const;
export type FrogClip = (typeof FROG_CLIPS)[number];

export interface FrogKit {
  scene: THREE.Object3D;
  clips: THREE.AnimationClip[];
}

interface Level {
  root: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  actions: Record<FrogClip, THREE.AnimationAction>;
}
interface FrogState {
  lod: THREE.LOD;
  levels: Level[];
  shown: number;
  /** Seconds to the next blink. */
  blinkIn: number;
  /** A small stable number from the owner, so frogs don't blink together. */
  seed: number;
  blinks: number;
}
const frogs = new Set<THREE.Object3D>();
const stateOf = new WeakMap<THREE.Object3D, FrogState>();

let mats: { body: THREE.Material; glow: THREE.Material; leaf: THREE.Material } | null = null;
const materials = () =>
  (mats ??= {
    body: painted(new THREE.MeshLambertMaterial({ vertexColors: true }), {
      top: 0.3,
      selfLit: 0.4,
      rim: 0.3,
    }),
    // her pads_glow: the toe pads light softly in her emissive green
    glow: painted(
      new THREE.MeshLambertMaterial({
        vertexColors: true,
        emissive: new THREE.Color(0.16, 0.47, 0.29),
        emissiveIntensity: 1.4,
      }),
      { selfLit: 0.8 },
    ),
    leaf: painted(new THREE.MeshLambertMaterial({ vertexColors: true }), {
      top: 0.35,
      selfLit: 0.35,
      rim: 0.2,
    }),
  });

/** Load the frog file (assets/models/tent-frog.glb). */
export async function loadTentFrog(
  loader: { loadAsync(url: string): Promise<{ scene: THREE.Object3D; animations: THREE.AnimationClip[] }> },
  url = 'assets/models/tent-frog.glb',
): Promise<FrogKit> {
  const g = await loader.loadAsync(url);
  for (const l of LEVELS) {
    if (!g.scene.getObjectByName(`frog${l}`) || !g.scene.getObjectByName(`pad${l}`))
      throw new Error(`tent-frog: no frog${l}`);
    for (const c of FROG_CLIPS)
      if (!g.animations.some((a) => a.name === `${c}${l}`)) throw new Error(`tent-frog: no clip ${c}${l}`);
  }
  return { scene: g.scene, clips: g.animations };
}

const hash = (s: string): number => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
};

/**
 * A frog on its pad for this owner. Its origin is the pad's centre on the ground, facing +Z (out of the door): put
 * it at frogSpot(). userData.kind is 'tent-frog' and userData.owner the owner's playerId.
 */
export function makeTentFrog(kit: FrogKit, owner: { playerId: string }): THREE.Object3D {
  const m = materials();
  const group = new THREE.Group();
  group.name = `tentFrog:${owner.playerId}`;
  group.userData = { kind: 'tent-frog', owner: owner.playerId, name: null, awake: 0 };
  const lod = new THREE.LOD();
  const levels: Level[] = LEVELS.map((l, i) => {
    const root = new THREE.Group();
    const frog = cloneSkinned(kit.scene.getObjectByName(`frog${l}`) as THREE.Object3D);
    const pad = (kit.scene.getObjectByName(`pad${l}`) as THREE.Object3D).clone();
    frog.position.set(0, 0.0063, 0); // she seats the frog 6 mm up, on the pad
    frog.traverse((o) => {
      const s = o as THREE.SkinnedMesh;
      if (!s.isMesh) return;
      s.material = /glow/.test(s.name) ? m.glow : m.body;
      s.frustumCulled = false; // skinned bounds don't follow the clips; it's tiny and LOD-limited anyway
    });
    pad.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = m.leaf;
    });
    root.add(pad, frog);
    lod.addLevel(root, FROG_LOD[i]);
    const mixer = new THREE.AnimationMixer(frog);
    const actions = Object.fromEntries(
      FROG_CLIPS.map((c) => {
        const clip = kit.clips.find((a) => a.name === `${c}${l}`) as THREE.AnimationClip;
        const a = mixer.clipAction(clip);
        if (c !== 'idle') {
          a.setLoop(THREE.LoopOnce, 1);
          a.clampWhenFinished = false;
        }
        return [c, a];
      }),
    ) as Record<FrogClip, THREE.AnimationAction>;
    actions.idle.play();
    return { root, mixer, actions };
  });
  group.add(lod);
  const seed = hash(owner.playerId);
  stateOf.set(group, { lod, levels, shown: 0, blinkIn: 2 + seed * 4, seed, blinks: 0 });
  frogs.add(group);
  return group;
}

/** The frog is gone with its tent: stop animating it. */
export function disposeTentFrog(group: THREE.Object3D): void {
  const s = stateOf.get(group);
  s?.levels.forEach((l) => l.mixer.stopAllAction());
  frogs.delete(group);
}

/** Play a one-off clip (blink, croak, hop) on every level, so a change of level doesn't cut it. */
export function playFrog(group: THREE.Object3D, clip: Exclude<FrogClip, 'idle'>): void {
  stateOf.get(group)?.levels.forEach((l) => l.actions[clip].reset().play());
}

/** Later (naming): the frog's name. Kept for now; nothing shows it yet. */
export function setFrogName(group: THREE.Object3D, name: string | null): void {
  group.userData.name = name;
}
/** Later (awakening): how awake the frog is, 0..1. Kept for now; nothing shows it yet. */
export function setFrogAwake(group: THREE.Object3D, level: number): void {
  group.userData.awake = Math.max(0, Math.min(1, level));
}

const wp = new THREE.Vector3();
/** Each frame: animate each near frog's shown level; a new level takes over the old one's time. */
export function updTentFrogs(dt: number, eye: THREE.Vector3): void {
  for (const g of frogs) {
    const s = stateOf.get(g);
    if (!s || !g.parent) continue;
    g.getWorldPosition(wp);
    const d = wp.distanceTo(eye);
    if (d > ANIMATE_WITHIN) continue;
    const cur = s.lod.getCurrentLevel();
    const now = s.levels[cur],
      was = s.levels[s.shown];
    if (!now || !was) continue;
    if (cur !== s.shown) {
      // keep each clip's time across the change of detail
      for (const c of FROG_CLIPS) {
        now.actions[c].time = was.actions[c].time;
        if (was.actions[c].isRunning() && !now.actions[c].isRunning()) now.actions[c].play();
      }
      s.shown = cur;
    }
    s.blinkIn -= dt;
    if (s.blinkIn <= 0) {
      playFrog(g, 'blink');
      s.blinks++;
      s.blinkIn = 3 + ((s.seed + s.blinks * 0.618) % 1) * 4; // 3–7 s, never in step with the next tent's
    }
    now.mixer.update(dt);
  }
}

/** For tests: how many frogs are alive. */
export function tentFrogsState(): { frogs: number } {
  return { frogs: frogs.size };
}
