// Chat speech bubbles (multiplayer.md §12): a line said within CONFIG.chat.bubbleRange of you floats over where the
// speaker's head for CONFIG.chat.bubbleSec, then fades, following them as they walk (or over where they stood, if
// they aren't drawn: yourself, or someone gone). Text only, never HTML (§19.9). Purely visual: it never takes a click.
import { CONFIG } from '../config.ts';
import { camera } from '../render/renderer.ts';
import { G } from '../state.ts';
import { H } from '../world/terrain.ts';
import { P } from '../player/player.ts';
import * as THREE from 'three';

interface Bubble {
  el: HTMLElement;
  at: THREE.Vector3;
  /** Where the speaker's head is now, if they are drawn. */
  follow: (() => THREE.Vector3 | null) | null;
  age: number;
  /** Set for a bubble that something else can take down early (an NPC's opener, once you answer it). */
  key?: string;
}
const MAX = 6;
const bubbles: Bubble[] = [];
const v = new THREE.Vector3();
let layer: HTMLElement | null = null;

/** Whether a line said at (x, z) is close enough to you for a bubble. */
export function inBubbleRange(x: number, z: number): boolean {
  return Math.hypot(x - P.x, z - P.z) <= CONFIG.chat.bubbleRange;
}

export function addBubble(
  name: string,
  text: string,
  x: number,
  z: number,
  follow: (() => THREE.Vector3 | null) | null = null,
  cls = '',
  key?: string,
): void {
  if (!layer) {
    layer = document.createElement('div');
    layer.id = 'bubbles';
    document.body.append(layer);
  }
  const el = document.createElement('div');
  el.className = cls ? `bubble ${cls}` : 'bubble';
  const who = document.createElement('b');
  who.textContent = name;
  const said = document.createElement('span');
  said.textContent = text;
  el.append(who, said);
  layer.append(el);
  bubbles.push({ el, at: new THREE.Vector3(x, H(x, z) + 1.4, z), follow, age: 0, ...(key ? { key } : {}) });
  while (bubbles.length > MAX) bubbles.shift()?.el.remove();
}

/** Take down the bubbles with this key now (an opener answered: its line is in the talk box instead). */
export function dropBubbles(key: string): void {
  for (let i = bubbles.length - 1; i >= 0; i--)
    if (bubbles[i]?.key === key) {
      bubbles[i]?.el.remove();
      bubbles.splice(i, 1);
    }
}

/** Each frame: age, fade and place every bubble over its spot (hidden behind the camera or underwater). */
export function updBubbles(dt: number): void {
  const life = CONFIG.chat.bubbleSec;
  for (let i = bubbles.length - 1; i >= 0; i--) {
    const b = bubbles[i] as Bubble;
    b.age += dt;
    if (b.age >= life) {
      b.el.remove();
      bubbles.splice(i, 1);
      continue;
    }
    const head = b.follow?.();
    if (head) b.at.copy(head).setY(head.y + 0.25);
    v.copy(b.at).project(camera);
    const show = G.mode === 'land' && v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1;
    b.el.hidden = !show;
    if (!show) continue;
    b.el.style.left = `${((v.x + 1) / 2) * innerWidth}px`;
    b.el.style.top = `${((1 - v.y) / 2) * innerHeight}px`;
    b.el.style.opacity = String(Math.min(1, (life - b.age) / 0.8));
  }
}

/** Whether a bubble shows in the top band of the screen, where the name card (src/npc/tag.ts) sits. */
export function bubbleNearTop(): boolean {
  return bubbles.some((b) => !b.el.hidden && parseFloat(b.el.style.top) < 140);
}

/** For tests. */
export function bubbleTexts(): string[] {
  return bubbles.map((b) => b.el.textContent ?? '');
}
