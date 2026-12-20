// Name labels over people's heads (settlers and townsfolk): one click-through layer, text only, placed each frame
// by projecting a world point. Hidden behind the camera, off screen, underwater, or farther than `range`.
import { eyePos } from '../player/view.ts';
import * as THREE from 'three';
import { camera } from '../render/renderer.ts';
import { G } from '../state.ts';

let layer: HTMLElement | null = null;
const v = new THREE.Vector3();

export function makeLabel(text: string, cls = ''): HTMLElement {
  if (!layer) {
    layer = document.createElement('div');
    layer.id = 'settlerNames';
    document.body.append(layer);
  }
  const el = document.createElement('div');
  el.className = 'settler-name' + (cls ? ' ' + cls : '');
  el.textContent = text;
  layer.append(el);
  return el;
}

/** Put a label over a world point (top of a head); returns whether it shows. */
export function placeLabel(el: HTMLElement, at: THREE.Vector3, visible: boolean, range = 25): boolean {
  const far = at.distanceTo(eyePos()) > range;
  v.copy(at).project(camera);
  const show =
    visible &&
    G.mode === 'land' &&
    G.ui !== 'map' &&
    !far &&
    v.z < 1 &&
    Math.abs(v.x) < 1.05 &&
    Math.abs(v.y) < 1.05;
  el.hidden = !show;
  if (show) {
    el.style.left = `${((v.x + 1) / 2) * innerWidth}px`;
    el.style.top = `${((1 - v.y) / 2) * innerHeight}px`;
  }
  return show;
}
