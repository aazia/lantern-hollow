// The veil: while the veil-lace effect is on you (content/rules/effects.json "reveal"), the edges of your view go
// lacy (src/render/post.ts, `laceU`) and things you hadn't noticed show through: pale violet outlines of lace-capped
// mushrooms, blooms and rings of motes that stand in the hollow all the time but only show to someone under the veil.
// They are static (content/world/veil.json, from tools/world/veil-spots.ts), never solid, never on the map and not
// part of the seeded world. Nothing here decides anything; the effect state comes from src/player/effectLook.ts.
import * as THREE from 'three';
import VEIL from '../../content/world/veil.json' with { type: 'json' };
import { laceU } from '../render/post.ts';
import { scene, uT } from '../render/renderer.ts';
import { H } from './terrain.ts';

interface Thing {
  id: string;
  kind: string;
  x: number;
  z: number;
  scale: number;
  rotY: number;
}
const THINGS = VEIL.things as Thing[];
/** The veil seen from this far away fades out between FAR[0] and FAR[1] metres. */
const FAR = [16, 34] as const;
/** How quickly the veil comes and goes, seconds (a time constant: about three times this to be gone). */
const EASE_S = 1.1;

const u = {
  uA: { value: 0 },
  uC: { value: new THREE.Color('#e8d9ff') },
  uTime: { value: 0 },
};
let mat: THREE.ShaderMaterial | null = null;
let group: THREE.Group | null = null;
let amount = 0;
const reduced = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

function material(): THREE.ShaderMaterial {
  mat ??= new THREE.ShaderMaterial({
    uniforms: u,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `varying vec3 vN,vW;
void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform float uA,uTime;uniform vec3 uC;varying vec3 vN,vW;
void main(){vec3 v=normalize(cameraPosition-vW);float f=pow(1.-abs(dot(normalize(vN),v)),2.2);
float far=1.-smoothstep(${FAR[0].toFixed(1)},${FAR[1].toFixed(1)},distance(cameraPosition,vW));
float tw=.82+.18*sin(uTime*2.1+vW.x*1.7+vW.z*1.3);
float a=(.3+.7*f)*uA*far*tw;gl_FragColor=vec4(uC*(.7+.7*f)*a,a);}`,
  });
  return mat;
}

const part = (g: THREE.BufferGeometry, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0): THREE.Mesh => {
  const m = new THREE.Mesh(g, material());
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.rotation.x = rx;
  m.renderOrder = 999;
  m.frustumCulled = true;
  return m;
};
const makeGeos = () => ({
  stem: new THREE.CylinderGeometry(0.04, 0.07, 0.5, 8),
  cap: new THREE.SphereGeometry(0.3, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2),
  ring: new THREE.TorusGeometry(0.26, 0.012, 6, 24),
  petal: new THREE.SphereGeometry(0.12, 10, 6),
  mote: new THREE.SphereGeometry(0.04, 6, 4),
  wisp: new THREE.CylinderGeometry(0.008, 0.02, 0.7, 5),
});
let geos: ReturnType<typeof makeGeos> | null = null;

/** One thing, standing at the origin of its own group. */
function make(kind: string): THREE.Group {
  const g = new THREE.Group();
  const geo = (geos ??= makeGeos());
  if (kind === 'veilbloom') {
    g.add(part(geo.stem, 0, 0.25, 0, 0.5, 1, 0.5));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const petal = part(geo.petal, Math.cos(a) * 0.14, 0.56, Math.sin(a) * 0.14, 1.5, 0.35, 1.0);
      petal.rotation.y = -a;
      g.add(petal);
    }
    g.add(part(geo.petal, 0, 0.58, 0, 0.8, 0.8, 0.8));
  } else if (kind === 'whisper-ring') {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.add(part(geo.mote, Math.cos(a) * 0.5, 0.18 + 0.07 * Math.sin(a * 3), Math.sin(a) * 0.5));
    }
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.4;
      g.add(part(geo.wisp, Math.cos(a) * 0.2, 0.4, Math.sin(a) * 0.2));
    }
  } else {
    g.add(part(geo.stem, 0, 0.25, 0));
    g.add(part(geo.cap, 0, 0.46, 0, 1, 0.7, 1));
    g.add(part(geo.ring, 0, 0.45, 0, 1, 1, 1, Math.PI / 2));
  }
  return g;
}

/** Stand the hidden things in the world (hidden until the veil is on you). */
export function initVeil(): void {
  if (group) return;
  group = new THREE.Group();
  group.name = 'veil';
  group.visible = false;
  for (const t of THINGS) {
    const g = make(t.kind);
    g.position.set(t.x, H(t.x, t.z), t.z);
    g.rotation.y = t.rotY;
    g.scale.setScalar(t.scale);
    group.add(g);
  }
  // layer 1: seen by your camera, left out of the river's reflection
  group.traverse((o) => o.layers.set(1));
  scene.add(group);
}

const lace = new THREE.Color('#e8d9ff');
/** Each frame: ease the veil in or out, and set the lace on the edges of the view. */
export function updVeil(dt: number, on: boolean, tint: string | undefined): void {
  amount += ((on ? 1 : 0) - amount) * (1 - Math.exp(-dt / EASE_S));
  if (!on && amount < 0.003) amount = 0;
  if (!group) return;
  const show = amount > 0;
  group.visible = show;
  if (tint) lace.set(tint);
  if (show) {
    u.uA.value = amount;
    u.uC.value.copy(lace);
    u.uTime.value = reduced?.matches ? 0 : uT.value;
  }
  // the lace on the edges: off under reduced motion (its edge breathes)
  laceU.uLace.value = reduced?.matches ? 0 : amount;
  laceU.uLaceC.value.x = Math.min(1, lace.r + 0.15);
  laceU.uLaceC.value.y = Math.min(1, lace.g + 0.15);
  laceU.uLaceC.value.z = Math.min(1, lace.b + 0.15);
}

/** For tests: what the veil shows now. */
export const veilState = (): { amount: number; visible: boolean; things: number; lace: number } => ({
  amount,
  visible: group?.visible ?? false,
  things: group?.children.length ?? 0,
  lace: laceU.uLace.value,
});
