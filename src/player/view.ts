// The view (decisions/2026-12-17-visuals-third-person.md): high behind, almost bird's-eye (the default, Azia), over
// the shoulder, or first person. The first two are a camera on a boom (src/core/boom.ts decides where; this only places
// it and draws your body). V or ⚙ cycles; remembered on this device. Talking, chess, sleeping, the ghost and underwater are always
// first person: they keep their own cameras. Your body is the default settler until the server sends your own look;
// setSelfLook() takes it then.
import * as THREE from 'three';
import { BOOM, HIGH, boomCamera, type BoomWorld, type Cap } from '../core/boom.ts';
import type { Collider } from '../core/collide.ts';
import { camera, scene } from '../render/renderer.ts';
import { shroomTops } from '../world/mushrooms.ts';
import { H } from '../world/terrain.ts';
import { G } from '../state.ts';
import { isGhost } from '../ui/ghost.ts';
import { buildPerson } from './biped.ts';
import type { BuiltCreature } from '../creatures/assemble.js';

export type View = 'high' | 'third' | 'first';
const KEY = 'lh_view';
const read = (): string | null => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};
const isView = (v: string | null): v is View => v === 'high' || v === 'third' || v === 'first';
/** ?view= wins (tests and shots); else what you chose; else high (first person under ?shot, the tests' fixed eye). */
function startView(): View {
  const q = new URLSearchParams(location.search);
  const v = q.get('view') ?? read();
  return isView(v) ? v : q.has('shot') ? 'first' : 'high';
}
let view: View = startView();
const listeners = new Set<(v: View) => void>();

export const currentView = (): View => view;
export function setView(v: View): void {
  view = v;
  try {
    localStorage.setItem(KEY, v);
  } catch {}
  for (const f of listeners) f(v);
}
const NEXT: Record<View, View> = { high: 'third', third: 'first', first: 'high' };
export const toggleView = (): void => setView(NEXT[view]);
/** Called when the view changes (the ⚙ panel keeps its radio in step). */
export function onView(f: (v: View) => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}

/** Whether the boom is in use this frame: chosen, on land, walking about (no talk, board, sleep or ghost). */
export const boomOn = (): boolean =>
  view !== 'first' &&
  G.started &&
  G.mode === 'land' &&
  G.ui !== 'talk' &&
  G.ui !== 'chess' &&
  G.ui !== 'asleep' &&
  G.ui !== 'final' &&
  !isGhost();

let caps: Cap[] | null = null;
const capsNow = (): Cap[] => (caps ??= shroomTops.map((t) => ({ x: t.p.x, y: t.p.y, z: t.p.z, r: t.r })));

/** How far back the camera is drawn (eased, so a stem passing behind you doesn't snap it), m. */
let shown = 0;
/** Letting the boom out eases over about 0.15 s; pulling in for something in the way is at once (never through it). */
const OUT = 7;

/** How much the high view looks down, added to your own pitch (radians). */
export const viewTilt = (): number => (boomOn() && view === 'high' && shown > 0 ? HIGH.pitch : 0);
const eyeAt = new THREE.Vector3();
/** Where you are looking from, whatever the camera does: the camera itself in first person. */
export const eyePos = (): THREE.Vector3 => (shown > 0 ? eyeAt : camera.position);

/**
 * Place the camera for an eye at `eye`: at the eye in first person, else on the boom. Returns how far back it is
 * (0: first person). `reducedMotion`: no easing.
 */
export function placeView(
  eye: { x: number; y: number; z: number; yaw: number; pitch: number },
  feet: number,
  world: { colliders: readonly Collider[]; deck: BoomWorld['deck'] },
  dt: number,
  reducedMotion: boolean,
): number {
  let want = 0,
    b = { x: eye.x, y: eye.y, z: eye.z };
  eyeAt.set(eye.x, eye.y, eye.z);
  if (boomOn()) {
    const around = { colliders: world.colliders, caps: capsNow(), height: H, deck: world.deck };
    const r =
      view === 'high'
        ? boomCamera(eye, eye.yaw, HIGH.pitch, around, HIGH)
        : boomCamera(eye, eye.yaw, eye.pitch, around);
    want = r.length;
    b = r;
  }
  // never further out than the boom allows now; easing only ever pulls in quickly or lets out slowly
  const k = reducedMotion ? 1 : 1 - Math.exp(-OUT * dt);
  shown = Math.min(want, shown + (want - shown) * k);
  if (want > 0 && shown > 0) {
    const t = shown / want;
    camera.position.set(eye.x + (b.x - eye.x) * t, eye.y + (b.y - eye.y) * t, eye.z + (b.z - eye.z) * t);
  } else {
    shown = 0;
    camera.position.set(eye.x, eye.y, eye.z);
  }
  placeSelf(eye, feet, dt);
  return shown;
}

// ---- your own body, seen only from the boom ----
let self: { obj: THREE.Group; body: BuiltCreature | null; walking: boolean; look: unknown } | null = null;
let wanted: Record<string, unknown> | undefined;
/** Below this boom length the body hides: the camera would be in your head. */
const SHOW_FROM = BOOM.minLength;
const last = new THREE.Vector3();

function build(look: Record<string, unknown> | undefined): void {
  const s = self;
  if (!s) return;
  s.look = look;
  (look ? buildPerson(look) : buildPerson())
    .then((b) => {
      if (self !== s || s.look !== look) return; // replaced while it loaded
      s.obj.clear();
      s.obj.add(b.object);
      s.body = b;
      b.play('idle');
      s.walking = false;
    })
    .catch(() => {}); // no body: the boom still works
}

/** Your own look (the server's preset for you); undefined is the default settler. */
export function setSelfLook(look: Record<string, unknown> | undefined): void {
  wanted = look;
  if (self && self.look !== look) build(look);
}

/** Your own body, when the view shows it (src/player/effectLook.ts draws effects on it). */
export const selfBody = (): { obj: THREE.Object3D; moving: boolean } | null =>
  self && self.obj.visible ? { obj: self.obj, moving: self.walking } : null;

/** Off land (underwater, the reef): no boom, and your body isn't left standing where you dived (client, #460). */
export function hideSelf(): void {
  shown = 0;
  if (self) self.obj.visible = false;
}

function placeSelf(eye: { x: number; z: number; yaw: number }, feet: number, dt: number): void {
  const show = shown >= SHOW_FROM && G.mode === 'land';
  if (!show && !self) return;
  if (!self) {
    self = { obj: new THREE.Group(), body: null, walking: false, look: undefined };
    self.obj.name = 'self';
    scene.add(self.obj);
    build(wanted);
  }
  self.obj.visible = show;
  if (!show) return;
  const moving = Math.hypot(eye.x - last.x, eye.z - last.z) > 0.4 * dt;
  last.set(eye.x, 0, eye.z);
  self.obj.position.set(eye.x, feet, eye.z);
  self.obj.rotation.y = eye.yaw + Math.PI; // the body faces +z; the view at yaw 0 looks along -z
  if (self.body) {
    if (moving !== self.walking) self.body.play(moving ? 'walk' : 'idle');
    self.walking = moving;
    self.body.update(dt, camera);
  }
}
/** For tests. */
export const viewState = () => ({
  view,
  on: boomOn(),
  boom: shown,
  max: view === 'high' ? HIGH.length : BOOM.length,
  body: !!self?.obj.visible && !!self.body,
});
