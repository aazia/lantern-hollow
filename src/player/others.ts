// Other settlers (multiplayer.md §12): drawn from the server's welcome / snap / joined / left. Each body comes from
// makeSettler(), the one place to swap this soft placeholder (a lantern-lit capsule) for visuals' biped settler.
// Poses ease toward the latest snapshot; a name label floats over each head and chat bubbles follow it.
import * as THREE from 'three';
import { camera, scene } from '../render/renderer.ts';
import { G } from '../state.ts';
import type { EntityState } from '../../shared/messages.ts';

/** Height of the top of a settler's head above its feet (metres): bubbles and names sit just above. */
export const HEAD = 1.15;
const NAME_RANGE = 25;

/** The placeholder body: swap this for the biped settler (assets §18) when it lands. Feet at y = 0, facing -z. */
export function makeSettler(): THREE.Object3D {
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
  obj: THREE.Object3D;
  to: THREE.Vector3;
  rotY: number;
  label: HTMLElement;
}
const others = new Map<string, Other>();
let labels: HTMLElement | null = null;
const v = new THREE.Vector3();

function add(p: EntityState): Other {
  if (!labels) {
    labels = document.createElement('div');
    labels.id = 'settlerNames';
    document.body.append(labels);
  }
  const obj = makeSettler();
  obj.position.set(p.x, p.y, p.z);
  obj.rotation.y = p.rotY;
  scene.add(obj);
  const label = document.createElement('div');
  label.className = 'settler-name';
  label.textContent = p.name;
  labels.append(label);
  const o = { name: p.name, obj, to: new THREE.Vector3(p.x, p.y, p.z), rotY: p.rotY, label };
  others.set(p.id, o);
  return o;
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
  if (o.name !== p.name) o.label.textContent = o.name = p.name;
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

/** Where a settler's head is now (for bubbles), or null if they aren't here. */
export function headOf(id: string): THREE.Vector3 | null {
  const o = others.get(id);
  return o ? o.obj.position.clone().setY(o.obj.position.y + HEAD) : null;
}

/** Each frame: ease toward the latest pose, and place the name labels. */
export function updOthers(dt: number): void {
  const k = 1 - Math.exp(-10 * dt);
  for (const o of others.values()) {
    o.obj.position.lerp(o.to, k);
    let d = o.rotY - o.obj.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    o.obj.rotation.y += d * k;
    o.obj.visible = G.mode === 'land';
    v.copy(o.obj.position).setY(o.obj.position.y + HEAD + 0.12);
    const far = v.distanceTo(camera.position) > NAME_RANGE;
    v.project(camera);
    const show = o.obj.visible && !far && v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05;
    o.label.hidden = !show;
    if (!show) continue;
    o.label.style.left = `${((v.x + 1) / 2) * innerWidth}px`;
    o.label.style.top = `${((1 - v.y) / 2) * innerHeight}px`;
  }
}

/** For tests. */
export function settlersState(): { id: string; name: string; x: number; z: number; label: boolean }[] {
  return [...others].map(([id, o]) => ({
    id,
    name: o.name,
    x: o.obj.position.x,
    z: o.obj.position.z,
    label: !o.label.hidden,
  }));
}
