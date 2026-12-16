// The hollow's creatures as the server has them (survival.md §16.4, backend1's #223): every one out within ~60 m of
// you, each an individual built from its species' genome and its own DNA (visuals' buildCreature), walked along the
// server's `motion` by the server's clock, playing the clip for its mode. When one is gone (hunted, left, died) it
// plays out its vanish and is removed. Online only: solo, nothing here is drawn (the world's own creatures go on).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import type { CreatureState } from '../../shared/messages.ts';
import { buildCreature, type BuiltCreature } from '../creatures/assemble.js';
import { scene } from '../render/renderer.ts';
import { H, WY } from '../world/terrain.ts';
import { isWater } from '../core/terrain.ts';
import { P } from '../player/player.ts';
import { G } from '../state.ts';
import burrowling from '../../content/creatures/burrowling.json';
import capcrab from '../../content/creatures/capcrab.json';
import gillfinch from '../../content/creatures/gillfinch.json';
import lampwing from '../../content/creatures/lampwing.json';
import lunamoth from '../../content/creatures/lunamoth.json';
import mossback from '../../content/creatures/mossback.json';
import petalfish from '../../content/creatures/petalfish.json';
import puffhopper from '../../content/creatures/puffhopper.json';
import tallowslug from '../../content/creatures/tallowslug.json';
import thistlehound from '../../content/creatures/thistlehound.json';
import veilwing from '../../content/creatures/veilwing.json';
import whistlewhorl from '../../content/creatures/whistlewhorl.json';

type Genome = Record<string, unknown> & { id: string; name: string; plan: string };
const SPECIES: Record<string, Genome> = Object.fromEntries(
  [
    burrowling,
    capcrab,
    gillfinch,
    lampwing,
    lunamoth,
    mossback,
    petalfish,
    puffhopper,
    tallowslug,
    thistlehound,
    veilwing,
    whistlewhorl,
  ].map((g) => [g.id, g as unknown as Genome]),
);
/** A species' name, lower case, for the A menu and notes ("thistlehound"). */
export const speciesName = (id: string): string => (SPECIES[id]?.name ?? id).toLowerCase();

let gltf: GLTFLoader | null = null;
const loader = {
  loadAsync(url: string): Promise<unknown> {
    gltf ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const plan = /kit-([a-z]+)\.glb$/.exec(url)?.[1];
    return gltf.loadAsync(
      plan ? new URL(`../../assets/src/models/creatures/kit-${plan}.glb`, import.meta.url).href : url,
    );
  },
};

// Which clip a mode plays (visuals' content/plans modeClips, sent 2026-12-16; their clipForMode replaces this table
// when it lands). Until the kits have every clip, a missing one falls back to the plan's moving or resting clip.
type Mode = CreatureState['mode'] | 'alert';
const MODE_CLIPS: Record<string, Partial<Record<Mode, string>>> = {
  hexapod: { idle: 'idle', wander: 'walk', graze: 'graze', flee: 'run', stalk: 'stalk' },
  hopper: { idle: 'idle', wander: 'hop', graze: 'graze', flee: 'run', stalk: 'hop' },
  slug: { idle: 'idle', wander: 'crawl', graze: 'graze', flee: 'shrink', stalk: 'crawl' },
  bird: { idle: 'idle', wander: 'hop', graze: 'peck', flee: 'flap', stalk: 'hop' },
  flutter: { idle: 'rest', wander: 'fly', graze: 'rest', flee: 'dart', stalk: 'fly' },
  swimmer: { idle: 'idle', wander: 'swim', graze: 'graze', flee: 'dart', stalk: 'swim' },
};
const MOVE: Record<string, string> = {
  hexapod: 'walk',
  hopper: 'hop',
  slug: 'crawl',
  bird: 'hop',
  flutter: 'fly',
  swimmer: 'swim',
};
const REST: Record<string, string> = { flutter: 'rest' };
const MOVING: readonly Mode[] = ['wander', 'flee', 'stalk'];
export function clipFor(plan: string, mode: Mode): { want: string; fallback: string } {
  const want = mode === 'sleep' || mode === 'alert' ? mode : (MODE_CLIPS[plan]?.[mode] ?? 'idle');
  const fallback = MOVING.includes(mode) ? (MOVE[plan] ?? 'idle') : (REST[plan] ?? 'idle');
  return { want, fallback };
}
// How each goes (visuals' vanishFor: content/plans/index.json vanish, sent 2026-12-16).
type Why = 'hunted' | 'left' | 'died';
export const VANISH: Record<Why, { clip: string | null; fadeMs: number; spores: number }> = {
  hunted: { clip: 'curl', fadeMs: 900, spores: 24 },
  left: { clip: null, fadeMs: 1500, spores: 0 },
  died: { clip: null, fadeMs: 2500, spores: 6 },
};

interface Wild {
  id: string;
  species: string;
  plan: string;
  state: CreatureState;
  obj: THREE.Group;
  body: BuiltCreature | null;
  clip: string;
  head: THREE.Object3D | null;
  /** Going: why, how long it has been fading, and its own materials (cloned so the shared ones never fade). */
  gone: { why: Why; t: number; mats: THREE.Material[] } | null;
}
const wild = new Map<string, Wild>();
/** DNA arrives only the first time the server shows you one; keep it for when it comes back into view. */
const dnaSeen = new Map<string, NonNullable<CreatureState['dna']>>();
let clockOffset = 0;

/** Where it is now, on the server's clock. */
function posOf(c: CreatureState, serverNow: number): { x: number; y: number; z: number } {
  const m = c.motion;
  const f = m.t1 > m.t0 ? Math.min(1, Math.max(0, (serverNow - m.t0) / (m.t1 - m.t0))) : 1;
  const x = m.x + (m.tx - m.x) * f,
    z = m.z + (m.tz - m.z) * f;
  // alt (spawns.json): metres above the ground; in water a negative alt is depth below the surface (never through the bed)
  const ground = H(x, z);
  const y = isWater(x, z) && m.alt < 0 ? Math.max(ground + 0.1, WY + m.alt) : ground + m.alt;
  return { x, y, z };
}

function add(c: CreatureState): Wild | null {
  const g = SPECIES[c.species];
  if (!g) return null; // a species this client doesn't know yet: skip it, never break
  const obj = new THREE.Group();
  obj.name = `wild:${c.id}`;
  scene.add(obj);
  const w: Wild = {
    id: c.id,
    species: c.species,
    plan: g.plan,
    state: c,
    obj,
    body: null,
    clip: '',
    head: null,
    gone: null,
  };
  wild.set(c.id, w);
  const dna = c.dna ?? dnaSeen.get(c.id);
  buildCreature(g, loader, dna ? { dna } : {})
    .then((b) => {
      if (wild.get(c.id) !== w || w.gone) return;
      obj.add(b.object);
      w.body = b;
      b.object.traverse((o) => {
        if (!w.head && /head/i.test(o.name) && (o as THREE.Bone).isBone) w.head = o;
      });
    })
    .catch(() => {}); // the creature just isn't drawn (§9: the world goes on)
  return w;
}

/** The server's creatures near you (`snap.creatures`, or a `creatures` update). Absence means unchanged. */
export function setCreatures(list: readonly CreatureState[], serverTime: number): void {
  clockOffset = serverTime - Date.now();
  for (const c of list) {
    if (c.dna) dnaSeen.set(c.id, c.dna);
    const w = wild.get(c.id);
    if (w && !w.gone) w.state = c;
    else if (!w) add(c);
  }
}

/** Creatures no longer out: each plays out its vanish (visuals' vanishFor), then is removed. */
export function creaturesGone(list: readonly { id: string; why: Why }[]): void {
  for (const { id, why } of list) {
    const w = wild.get(id);
    if (!w || w.gone) continue;
    const mats: THREE.Material[] = [];
    w.obj.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const own = (Array.isArray(m.material) ? m.material : [m.material]).map((x) => {
        const c = x.clone();
        c.transparent = true;
        mats.push(c);
        return c;
      });
      m.material = Array.isArray(m.material) ? own : (own[0] as THREE.Material);
    });
    w.gone = { why, t: 0, mats };
    const v = VANISH[why];
    if (v.clip && w.body) {
      const a = w.body.play(v.clip);
      if (a) {
        a.setLoop(THREE.LoopOnce, 1);
        a.clampWhenFinished = true;
        w.clip = v.clip;
      }
    }
    if (v.spores) puff(w.obj.position, v.spores);
  }
}

// a small puff of glowing spores where one was hunted or died (salmon-orange, like the gills)
const puffs: { pts: THREE.Points; v: Float32Array; t: number }[] = [];
let seed = 1;
const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
function puff(at: THREE.Vector3, n: number): void {
  const pos = new Float32Array(n * 3),
    v = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    pos.set([at.x, at.y + 0.15, at.z], i * 3);
    const a = rnd() * Math.PI * 2,
      h = 0.3 + rnd() * 0.6;
    v.set([Math.cos(a) * h, 0.4 + rnd() * 0.8, Math.sin(a) * h], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xffa070,
    size: 0.07,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const pts = new THREE.Points(geo, mat);
  scene.add(pts);
  puffs.push({ pts, v, t: 0 });
}
function updPuffs(dt: number): void {
  for (let i = puffs.length - 1; i >= 0; i--) {
    const p = puffs[i] as (typeof puffs)[number];
    p.t += dt;
    const a = p.pts.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let k = 0; k < a.count; k++) {
      a.setXYZ(
        k,
        a.getX(k) + (p.v[k * 3] ?? 0) * dt,
        a.getY(k) + (p.v[k * 3 + 1] ?? 0) * dt,
        a.getZ(k) + (p.v[k * 3 + 2] ?? 0) * dt,
      );
    }
    a.needsUpdate = true;
    (p.pts.material as THREE.PointsMaterial).opacity = Math.max(0, 0.9 * (1 - p.t / 1.4));
    if (p.t > 1.4) {
      scene.remove(p.pts);
      p.pts.geometry.dispose();
      (p.pts.material as THREE.Material).dispose();
      puffs.splice(i, 1);
    }
  }
}

function remove(w: Wild): void {
  scene.remove(w.obj);
  for (const m of w.gone?.mats ?? []) m.dispose();
  wild.delete(w.id);
}

/** Each frame: walk each along its motion, face its way, play its clip, and play out the ones going. */
export function updWild(dt: number): void {
  const now = Date.now() + clockOffset;
  const k = 1 - Math.exp(-8 * dt);
  for (const w of [...wild.values()]) {
    const p = posOf(w.state, now);
    if (!w.body) w.obj.position.set(p.x, p.y, p.z);
    else w.obj.position.lerp(new THREE.Vector3(p.x, p.y, p.z), k);
    let d = w.state.motion.rotY - w.obj.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    w.obj.rotation.y += d * k;
    w.obj.visible = G.mode === 'land';
    if (w.gone) {
      const v = VANISH[w.gone.why];
      w.gone.t += dt * 1000;
      const left = Math.max(0, 1 - w.gone.t / v.fadeMs);
      for (const m of w.gone.mats) m.opacity = left;
      // stand-in for the curl until the kits have it: fold down over 0.6 s
      if (v.clip && w.clip !== v.clip)
        w.obj.scale.setScalar(Math.max(0.35, 1 - Math.min(1, w.gone.t / 600) * 0.65));
      w.body?.mixer.update(dt);
      if (w.gone.t >= v.fadeMs) remove(w);
      continue;
    }
    if (w.body) {
      const { want, fallback } = clipFor(w.plan, w.state.mode);
      if (want !== w.clip) {
        if (!w.body.play(want) && !w.body.play(fallback)) w.body.play('idle');
        w.clip = want;
      }
      w.body.mixer.update(dt);
      // alert: the head turns to watch you
      if ((w.state.mode as Mode) === 'alert' && w.head) {
        const a = Math.atan2(P.x - w.obj.position.x, P.z - w.obj.position.z) - w.obj.rotation.y;
        w.head.rotation.y += Math.max(-0.8, Math.min(0.8, Math.atan2(Math.sin(a), Math.cos(a))));
      }
    }
  }
  updPuffs(dt);
}

/** The nearest creature still out within `r` m of (x, z), for A → Hunt. */
export function nearestWild(
  x: number,
  z: number,
  r: number,
): { id: string; species: string; d: number } | null {
  let best: { id: string; species: string; d: number } | null = null;
  for (const w of wild.values()) {
    if (w.gone) continue;
    const d = Math.hypot(w.obj.position.x - x, w.obj.position.z - z);
    if (d <= r && (!best || d < best.d)) best = { id: w.id, species: w.species, d };
  }
  return best;
}

/** For tests. */
export function wildState(): {
  id: string;
  species: string;
  x: number;
  z: number;
  clip: string;
  built: boolean;
  gone: string | null;
  opacity: number | null;
}[] {
  return [...wild.values()].map((w) => ({
    id: w.id,
    species: w.species,
    x: w.obj.position.x,
    z: w.obj.position.z,
    clip: w.clip,
    built: !!w.body,
    gone: w.gone?.why ?? null,
    opacity: w.gone ? (w.gone.mats[0]?.opacity ?? 0) : null,
  }));
}
