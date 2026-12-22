// Other settlers (multiplayer.md §12): drawn from the server's welcome / snap / joined / left. Each body is
// visuals' biped settler (./biped.ts), built from the settler preset until the server sends each settler's own look
// (settler creation); a soft placeholder shows while the kit loads, or if it can't. Poses ease toward the latest
// snapshot, walking or idling; a name label floats over each head and chat bubbles follow it.
import * as THREE from 'three';
import { GHOST_LOOK } from '../ui/ghost-look.ts';
import { camera, scene } from '../render/renderer.ts';
import { G } from '../state.ts';
import type { EntityState } from '../../shared/messages.ts';
import { buildPerson, genomeOf } from './biped.ts';
import type { SettlerLook } from '../../shared/settler.ts';
import { makeLabel, placeLabel } from '../ui/labels.ts';
import type { BuiltCreature } from '../creatures/assemble.js';

/** Height of the top of a placeholder's head above its feet (metres); a biped's is measured once it's built. */
export const HEAD = 1.15;
/** A player's rotY is their view's yaw (looking along (−sin, −cos): yaw 0 looks down −z); the model is built facing
 *  +z, so it turns half round to face where they look and walk (visuals found them walking backwards). */
const faceOf = (rotY: number): number => rotY + Math.PI;

/** The placeholder body, while the biped loads (or if it can't). Feet at y = 0, facing -z. */
export function makePlaceholder(): THREE.Object3D {
  const g = new THREE.Group();
  const cloth = new THREE.MeshStandardMaterial({ color: 0x8f7fc4, roughness: 0.85, emissive: 0x231a3a });
  const skin = new THREE.MeshStandardMaterial({ color: 0xe9cfc0, roughness: 0.7, emissive: 0x3a2418 });
  const glow = new THREE.MeshStandardMaterial({
    color: 0xffc070,
    emissive: 0xffa040,
    emissiveIntensity: 2.2,
  });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.42, 4, 12), cloth);
  body.position.y = 0.42;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), skin);
  head.position.y = 0.98;
  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), glow);
  lantern.position.set(0.27, 0.5, -0.12);
  g.add(body, head, lantern);
  return g;
}

interface Other {
  name: string;
  /** The settler's place in the world; its body (placeholder, then biped) is the only child. */
  obj: THREE.Object3D;
  body: BuiltCreature | null;
  head: number;
  walking: boolean;
  to: THREE.Vector3;
  rotY: number;
  label: HTMLElement;
  /** A ghost (survival.md §16.6): drawn as a faint shimmer, with its own copies of the materials. */
  ghost: boolean;
  faded: THREE.Material[] | null;
  /** The look the body was built from (JSON; '' for the drifter default). */
  lookKey: string;
}
const others = new Map<string, Other>();
const v = new THREE.Vector3();

function add(p: EntityState): Other {
  const obj = new THREE.Group();
  obj.add(makePlaceholder());
  obj.position.set(p.x, p.y, p.z);
  obj.rotation.y = faceOf(p.rotY);
  scene.add(obj);
  const label = makeLabel(p.name);
  const o: Other = {
    name: p.name,
    obj,
    body: null,
    head: HEAD,
    walking: false,
    to: new THREE.Vector3(p.x, p.y, p.z),
    rotY: p.rotY,
    label,
    ghost: p.ghost === true,
    faded: null,
    lookKey: '',
  };
  others.set(p.id, o);
  dress(p.id, o, p.look);
  return o;
}

/** Build this settler's body from their look (the drifter default without one); a newer look while it loads wins. */
function dress(id: string, o: Other, look: SettlerLook | undefined): void {
  o.lookKey = look ? JSON.stringify(look) : '';
  const key = o.lookKey;
  const g = genomeOf(look);
  (g ? buildPerson(g) : buildPerson())
    .then((b) => {
      if (others.get(id) !== o || o.lookKey !== key) return; // gone, or re-dressed, while it loaded
      b.object.updateMatrixWorld(true); // measured alone, so in the body's own space (feet at 0)
      const box = new THREE.Box3().setFromObject(b.object);
      if (Number.isFinite(box.max.y) && box.max.y > 0.3) o.head = box.max.y;
      o.obj.clear();
      o.obj.add(b.object);
      o.body = b;
      if (o.faded) unfade(o); // the new body gets faded next frame
      b.play('idle');
      o.walking = false;
    })
    .catch(() => {}); // the placeholder (or the body it had) stays; the world goes on (§9)
}

function remove(id: string): void {
  const o = others.get(id);
  if (!o) return;
  scene.remove(o.obj);
  o.label.remove();
  others.delete(id);
}

/** Set or update one settler (never yourself). */
export function upsertSettler(p: EntityState, myId: string): void {
  if (p.id === myId) return;
  const o = others.get(p.id) ?? add(p);
  o.to.set(p.x, p.y, p.z);
  o.rotY = p.rotY;
  const ghost = p.ghost === true;
  if (ghost !== o.ghost) {
    o.ghost = ghost;
    if (!ghost) unfade(o);
  }
  if (o.name !== p.name) o.label.textContent = o.name = p.name;
  // a new look (a first settler made, or a life begun again: the server re-sends `joined`); snaps never carry one
  if (p.look && JSON.stringify(p.look) !== o.lookKey) dress(p.id, o, p.look);
}

/** A full list (welcome, snap): anyone missing from it has gone. */
export function setSettlers(all: readonly EntityState[], myId: string): void {
  const keep = new Set(all.map((p) => p.id));
  for (const id of [...others.keys()]) if (!keep.has(id)) remove(id);
  for (const p of all) upsertSettler(p, myId);
}

export function removeSettler(id: string): void {
  remove(id);
}

/** Everyone else's bodies, for what is drawn on them (src/player/effectLook.ts). */
export function settlerBodies(): {
  id: string;
  name: string;
  obj: THREE.Object3D;
  moving: boolean;
  ghost: boolean;
}[] {
  return [...others].map(([id, o]) => ({ id, name: o.name, obj: o.obj, moving: o.walking, ghost: o.ghost }));
}

/** Where a settler stands now, or null when they aren't drawn (for how loud their voice is). */
export function settlerPos(id: string): { x: number; z: number } | null {
  const o = others.get(id);
  return o ? { x: o.obj.position.x, z: o.obj.position.z } : null;
}

/** A ring on the name of everyone speaking now (voice). */
export function markSpeaking(ids: ReadonlySet<string>): void {
  for (const [id, o] of others) o.label.classList.toggle('speaking', ids.has(id));
}

/** Where a settler's head is now (for bubbles), or null if they aren't here. */
export function headOf(id: string): THREE.Vector3 | null {
  const o = others.get(id);
  return o ? o.obj.position.clone().setY(o.obj.position.y + o.head) : null;
}

const originals = new WeakMap<THREE.Mesh, THREE.Material | THREE.Material[]>();
/** Give a ghost its own see-through copies of its materials (bodies share theirs with everyone else). */
function fade(o: Other): THREE.Material[] {
  const mats: THREE.Material[] = [];
  o.obj.traverse((n) => {
    const m = n as THREE.Mesh;
    if (!m.isMesh) return;
    originals.set(m, m.material);
    const copy = (x: THREE.Material): THREE.Material => {
      const c = x.clone();
      c.transparent = true;
      c.depthWrite = false;
      mats.push(c);
      return c;
    };
    m.material = Array.isArray(m.material) ? m.material.map(copy) : copy(m.material);
  });
  return mats;
}
function unfade(o: Other): void {
  o.obj.traverse((n) => {
    const m = n as THREE.Mesh;
    const orig = m.isMesh ? originals.get(m) : undefined;
    if (orig) m.material = orig;
  });
  for (const m of o.faded ?? []) m.dispose();
  o.faded = null;
}
let shimmerT = 0;

/** Each frame: ease toward the latest pose, and place the name labels. */
export function updOthers(dt: number): void {
  const k = 1 - Math.exp(-10 * dt);
  shimmerT += dt;
  const L = GHOST_LOOK;
  const pulse = L.settlerOpacity + L.shimmerAmount * Math.sin(shimmerT * Math.PI * 2 * L.shimmerHz);
  for (const o of others.values()) {
    if (o.ghost) {
      o.faded ??= fade(o);
      for (const m of o.faded) m.opacity = pulse;
    }
    const moving = o.obj.position.distanceTo(o.to) > 0.05;
    o.obj.position.lerp(o.to, k);
    if (o.body) {
      if (moving !== o.walking) o.body.play(moving ? 'walk' : 'idle');
      o.walking = moving;
      o.body.update(dt, camera);
    }
    let d = faceOf(o.rotY) - o.obj.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    o.obj.rotation.y += d * k;
    o.obj.visible = G.mode === 'land';
    v.copy(o.obj.position).setY(o.obj.position.y + o.head + 0.12);
    placeLabel(o.label, v, o.obj.visible);
  }
}

const feet = new THREE.Vector3(),
  top = new THREE.Vector3();
/**
 * The settler under a point on the screen (client coordinates), or null: the nearest one whose body, from feet to
 * head as drawn, passes within a few pixels of it. Only settlers you can see, within label range.
 */
export function settlerAt(
  cx: number,
  cy: number,
  camera: THREE.Camera,
  rect: DOMRect,
): { id: string; name: string } | null {
  let best: { id: string; name: string } | null = null,
    bestD = Infinity;
  for (const [id, o] of others) {
    if (!o.obj.visible || o.label.hidden) continue;
    feet.copy(o.obj.position).project(camera);
    top
      .copy(o.obj.position)
      .setY(o.obj.position.y + o.head + 0.1)
      .project(camera);
    if (feet.z > 1 || top.z > 1) continue; // behind you
    const sx = (p: THREE.Vector3): number => rect.left + ((p.x + 1) / 2) * rect.width;
    const sy = (p: THREE.Vector3): number => rect.top + ((1 - p.y) / 2) * rect.height;
    const fy = sy(feet),
      ty = sy(top);
    const halfW = Math.max(14, (fy - ty) * 0.3); // a body is roughly a third as wide as it is tall
    if (cy < ty - 6 || cy > fy + 6) continue;
    const dx = Math.abs(cx - (sx(feet) + sx(top)) / 2);
    if (dx > halfW || dx >= bestD) continue;
    bestD = dx;
    best = { id, name: o.name };
  }
  return best;
}

/** For tests. */
export const ghostsState = (): string[] =>
  [...others].filter(([, o]) => o.ghost && o.faded).map(([id]) => id);
export function settlersState(): {
  id: string;
  name: string;
  x: number;
  z: number;
  label: boolean;
  biped: boolean;
  /** Built from their own look (else the drifter default). */
  look: boolean;
  /** Which way the model faces on the ground, as a unit (x, z). */
  facing: { x: number; z: number };
}[] {
  return [...others].map(([id, o]) => ({
    id,
    name: o.name,
    x: o.obj.position.x,
    z: o.obj.position.z,
    label: !o.label.hidden,
    biped: !!o.body,
    look: o.lookKey !== '',
    facing: { x: Math.sin(o.obj.rotation.y), z: Math.cos(o.obj.rotation.y) },
  }));
}

/** Settlers within `rangeM` metres of (x, z), nearest first (for telling a friend something). */
export function settlersNear(x: number, z: number, rangeM: number): { id: string; name: string }[] {
  return [...others.entries()]
    .map(([id, o]) => ({ id, name: o.name, d: Math.hypot(o.obj.position.x - x, o.obj.position.z - z) }))
    .filter((o) => o.d <= rangeM)
    .sort((a, b) => a.d - b.d)
    .map(({ id, name }) => ({ id, name }));
}
