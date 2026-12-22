// What mushroom effects look like (content/rules/effects.json, src/sim/effects.ts): the closed set of primitives the
// server sends (`prims`), drawn here on your body and everyone's: size, tint and glow, sway and dance, a trail of
// beads, sparks or lace, a laugh now and then, a quieter world, and a faint wash of colour over your own view.
// Nothing here decides anything. `reveal` (the lace on the edges of the view and the hidden things showing through)
// is drawn by src/world/veil.ts.
import * as THREE from 'three';
import { setMuffle } from '../audio/audio.ts';
import { scene } from '../render/renderer.ts';
import { addBubble } from '../ui/bubbles.ts';
import { bodyLook, effectOf, myEffect, type Shown } from '../ui/effects.ts';
import { H } from '../world/terrain.ts';
import { settlerBodies } from './others.ts';
import { P } from './player.ts';
import { selfBody } from './view.ts';
import { updVeil } from '../world/veil.ts';

type Prims = Shown['prims'];
const num = (p: Prims, k: string, d: number): number => (typeof p[k] === 'number' ? (p[k] as number) : d);
const str = (p: Prims, k: string): string | undefined =>
  typeof p[k] === 'string' ? (p[k] as string) : undefined;

const TRAIL = {
  beads: { colour: '#ff9a3c', size: 0.16 },
  sparks: { colour: '#ffe27a', size: 0.1 },
  lace: { colour: '#e8d9ff', size: 0.14 },
} as const;
const MAX_PARTS = 96;
const LIFE_S = 1.6;
const partPos = new Float32Array(MAX_PARTS * 3);
const partCol = new Float32Array(MAX_PARTS * 3);
const partAge = new Float32Array(MAX_PARTS).fill(Infinity);
let points: THREE.Points | null = null;
let nextPart = 0;
function trailPoints(): THREE.Points {
  if (points) return points;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(partPos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(partCol, 3));
  points = new THREE.Points(
    g,
    new THREE.PointsMaterial({
      size: 0.14,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    }),
  );
  points.frustumCulled = false;
  scene.add(points);
  return points;
}
const tmp = new THREE.Color();
function spawn(x: number, y: number, z: number, kind: keyof typeof TRAIL): void {
  const i = nextPart++ % MAX_PARTS;
  partPos.set([x + (Math.random() - 0.5) * 0.2, y + 0.08, z + (Math.random() - 0.5) * 0.2], i * 3);
  tmp.set(TRAIL[kind].colour);
  partCol.set([tmp.r, tmp.g, tmp.b], i * 3);
  partAge[i] = 0;
}

// ---- tint and glow: a body's materials are shared, so an effect works on its own copies and puts the originals back ----
interface Painted {
  originals: Map<THREE.Mesh, THREE.Material | THREE.Material[]>;
  clones: THREE.Material[];
}
const painted = new WeakMap<THREE.Object3D, Painted>();
const baseScale = new WeakMap<THREE.Object3D, number>();

type Glowy = THREE.Material & { emissive?: THREE.Color; emissiveIntensity?: number; color?: THREE.Color };
function paint(obj: THREE.Object3D, look: ReturnType<typeof bodyLook>): void {
  const want = look.glow > 0 || look.tint !== null;
  let p = painted.get(obj);
  if (!want) {
    if (p) {
      for (const [m, o] of p.originals) m.material = o;
      for (const c of p.clones) c.dispose();
      painted.delete(obj);
    }
    return;
  }
  if (!p) {
    const made: Painted = { originals: new Map(), clones: [] };
    obj.traverse((n) => {
      const m = n as THREE.Mesh;
      if (!m.isMesh || !m.material) return;
      made.originals.set(m, m.material);
      const copy = (x: THREE.Material): THREE.Material => {
        const c = x.clone();
        made.clones.push(c);
        return c;
      };
      m.material = Array.isArray(m.material) ? m.material.map(copy) : copy(m.material);
    });
    painted.set(obj, (p = made));
  }
  for (const c of p.clones as Glowy[]) {
    if (c.emissive) {
      c.emissive.set(look.tint ?? '#ffffff');
      c.emissiveIntensity = look.glow * 1.4;
    }
  }
}

const laughAt = new Map<string, number>();
const seen = new Set<string>();
const shown: { id: string; scale: number; glowing: boolean; trail: string | null }[] = [];

function onBody(
  id: string,
  name: string,
  obj: THREE.Object3D,
  moving: boolean,
  p: Prims | undefined,
  t: number,
  dt: number,
): void {
  const look = bodyLook(p);
  if (!baseScale.has(obj)) baseScale.set(obj, obj.scale.x);
  const base = baseScale.get(obj) ?? 1;
  const k = 1 - Math.exp(-5 * dt);
  obj.scale.setScalar(obj.scale.x + (base * look.scale - obj.scale.x) * k);
  paint(obj, look);
  obj.rotation.z = look.sway > 0 || look.dance ? Math.sin(t * 2.2) * 0.14 * (look.dance ? 1 : look.sway) : 0;
  const trail = p ? str(p, 'trail') : undefined;
  if (trail && trail in TRAIL && moving && Math.random() < dt * 9)
    spawn(obj.position.x, obj.position.y, obj.position.z, trail as keyof typeof TRAIL);
  if (p?.laugh === true) {
    const due = laughAt.get(id) ?? t + 2;
    if (t >= due) {
      addBubble(
        name,
        ['Ha ha!', 'Hee hee!', 'Ahaha!'][Math.floor(Math.random() * 3)] ?? 'Ha!',
        obj.position.x,
        obj.position.z,
        () => obj.position.clone().setY(obj.position.y + 1.3),
      );
      laughAt.set(id, t + 5 + Math.random() * 6);
    } else laughAt.set(id, due);
  } else laughAt.delete(id);
  seen.add(id);
  shown.push({ id, scale: look.scale, glowing: look.glow > 0 || look.tint !== null, trail: trail ?? null });
}

let wash: HTMLElement | null = null;
let clockT = 0;
/** Each frame: draw everyone's effects, move the trail's beads, quieten the world, tint your own view. */
export function updEffectLook(dt: number): void {
  clockT += dt;
  shown.length = 0;
  seen.clear();
  for (const b of settlerBodies()) {
    if (b.ghost) continue;
    onBody(b.id, b.name, b.obj, b.moving, effectOf(b.id)?.prims, clockT, dt);
  }
  const me = selfBody();
  const mine = myEffect();
  updVeil(dt, mine?.prims.reveal === true, mine ? str(mine.prims, 'tint') : undefined);
  if (me) onBody('self', 'You', me.obj, me.moving, mine?.prims, clockT, dt);
  for (const id of [...laughAt.keys()]) if (!seen.has(id)) laughAt.delete(id);
  // your own laugh is heard even when the camera is first person and there is no body: a bubble over you
  if (!me && mine?.prims.laugh === true) {
    const due = laughAt.get('self') ?? clockT + 2;
    if (clockT >= due) {
      addBubble('You', 'Ha ha!', P.x, P.z, () => new THREE.Vector3(P.x, H(P.x, P.z) + 1.4, P.z));
      laughAt.set('self', clockT + 5 + Math.random() * 6);
    } else laughAt.set('self', due);
  }
  if (points || shown.some((s) => s.trail)) {
    const pts = trailPoints();
    for (let i = 0; i < MAX_PARTS; i++) {
      partAge[i] = (partAge[i] ?? Infinity) + dt;
      if ((partAge[i] ?? 0) > LIFE_S) partPos[i * 3 + 1] = -1000;
      else partPos[i * 3 + 1] = (partPos[i * 3 + 1] ?? 0) + dt * 0.25;
    }
    (pts.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (pts.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  }
  setMuffle(mine?.prims.mute === true ? 0.15 : 1);
  // a faint wash of the effect's colour over your own view (the veil's lace); a glowing body already shows its own
  const tint = mine ? str(mine.prims, 'tint') : undefined;
  const veil = tint && num(mine?.prims ?? {}, 'glow', 0) === 0 ? tint : null;
  if (veil && !wash) {
    wash = document.createElement('div');
    wash.id = 'effectWash';
    document.body.append(wash);
  }
  if (wash) {
    wash.hidden = !veil;
    if (veil) wash.style.background = veil;
  }
}

/** For tests: how big a settler's body is drawn now. */
export const settlerScale = (id: string): number =>
  settlerBodies().find((b) => b.id === id)?.obj.scale.x ?? 0;

/** For tests: what is drawn on whom now. */
export const effectLookState = (): typeof shown => [...shown];
