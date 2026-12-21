// Where you look, on top of where you face (CLAUDE.md §3): ←/→ turn you (G.yaw); this adds a view offset that
// walking never follows. Two things move it:
// - Drag to look: hold the right button (or the left on the bare world, never on UI) and drag to look around and
//   up/down; let go and the view eases back. The cursor stays visible (grab state); no pointer lock.
// - Talking: the view eases to the NPC's face and zooms in a little, and eases back when the talk ends.
// Reduced motion: no easing (it snaps) and no zoom.
import { viewTilt } from './view.ts';
import * as THREE from 'three';
import { camera, renderer } from '../render/renderer.ts';
import { G } from '../state.ts';

/** Total pitch limit: you can see the sky and your feet without flipping over. */
export const PITCH_MAX = 1.3;
const DRAG_RAD_PER_PX = 0.005;
const EASE = 5;
const TALK_ZOOM = 0.85;

let offY = 0,
  offP = 0,
  zoom = 1;
let baseFov = 0;
let frame: (() => THREE.Vector3 | null) | null = null;
let drag: { x: number; y: number; id: number } | null = null;

export const reduced = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const clampP = (p: number): number => Math.max(-PITCH_MAX, Math.min(PITCH_MAX, p));

/** Look at a point while talking (a function, so it follows the NPC); null eases back. */
export function frameOn(at: (() => THREE.Vector3 | null) | null): void {
  frame = at;
}

export function dragging(): boolean {
  return drag !== null;
}

export function initLook(): void {
  baseFov = camera.fov;
  const el = renderer.domElement;
  // the browser menu would open over the world on right-drag; only here, never over UI
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' || G.mode !== 'land' || G.ui === 'creation') return;
    if (e.button !== 0 && e.button !== 2) return;
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
    document.body.classList.add('looking');
  });
  addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    offY = wrap(offY - (e.clientX - drag.x) * DRAG_RAD_PER_PX);
    offP = clampP(G.pitch + offP - (e.clientY - drag.y) * DRAG_RAD_PER_PX) - G.pitch;
    drag.x = e.clientX;
    drag.y = e.clientY;
  });
  const end = (): void => {
    drag = null;
    document.body.classList.remove('looking');
  };
  addEventListener('pointerup', end);
  addEventListener('pointercancel', end);
  addEventListener('blur', end);
}

const to = new THREE.Vector3();
/** Each frame on land: ease the offset and zoom, then set the camera's rotation. */
/** `view`: where the movement core is drawn this frame (between its last two steps); defaults to the state. */
export function applyLook(dt: number, view?: { yaw: number; pitch: number }): void {
  if (!baseFov) baseFov = camera.fov;
  let wantY = 0,
    wantP = 0,
    wantZ = 1;
  const at = frame?.();
  if (at) {
    to.copy(at).sub(camera.position);
    const flat = Math.hypot(to.x, to.z);
    if (flat > 0.05) {
      wantY = wrap(Math.atan2(-to.x, -to.z) - G.yaw);
      wantP = clampP(Math.atan2(to.y, flat)) - G.pitch;
    }
    wantZ = reduced() ? 1 : TALK_ZOOM;
  }
  if (!drag) {
    const k = reduced() ? 1 : 1 - Math.exp(-EASE * dt);
    offY += wrap(wantY - offY) * k;
    offP += (wantP - offP) * k;
  }
  const kz = reduced() ? 1 : 1 - Math.exp(-EASE * dt);
  zoom += (wantZ - zoom) * kz;
  const fov = baseFov * zoom;
  if (Math.abs(camera.fov - fov) > 1e-3) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  camera.rotation.set(clampP((view?.pitch ?? G.pitch) + offP + viewTilt()), (view?.yaw ?? G.yaw) + offY, 0);
}

/** Underwater, or on leaving land: no offset, no zoom, no drag. */
export function resetLook(): void {
  offY = offP = 0;
  zoom = 1;
  frame = null;
  drag = null;
  document.body.classList.remove('looking');
  if (baseFov && camera.fov !== baseFov) {
    camera.fov = baseFov;
    camera.updateProjectionMatrix();
  }
}

/** For tests. */
export function lookState(): {
  yaw: number;
  pitch: number;
  zoom: number;
  dragging: boolean;
  framing: boolean;
} {
  return { yaw: offY, pitch: offP, zoom, dragging: drag !== null, framing: !!frame };
}
