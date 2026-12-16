// Geometry and material helpers shared by the world: canvas textures, merging, tubes, instancing, sway, painted materials.
// (Split from the single-file client in P2; behaviour unchanged.)
import type * as THREE from 'three';
import { painted, type PaintedOptions } from '../art/painted.js';
import { C, T, V, lerp, pick } from '../world/terrain.ts';
import { scene, uT } from './renderer.ts';
import { clearable } from '../world/tents.ts';

/** A light anchor: a glowing thing the pool of point lights may light from (render/lights.ts). */
export interface Anchor {
  p: THREE.Vector3;
  r: number;
  i: number;
  c: THREE.Color;
  dyn?: number;
}
/** A round obstacle the player can't walk into: [x, z, radius]. */
export type Collider = [number, number, number];
/** A static glow sprite: [x, y, z, r, g, b, size]. */
export type GlowPt = [number, number, number, number, number, number, number];
/** One instance for inst(): position, rotation (a quaternion or Euler angles), scale, colour. */
export interface InstItem {
  x: number;
  y: number;
  z: number;
  q?: THREE.Quaternion;
  rx?: number;
  ry?: number;
  rz?: number;
  sx: number;
  sy?: number;
  sz?: number;
  c?: THREE.Color;
}
type Vec3 = [number, number, number];

let dummy: THREE.Object3D,
  thinable: THREE.InstancedMesh[],
  sph: THREE.SphereGeometry,
  cone: THREE.ConeGeometry,
  cyl: THREE.CylinderGeometry,
  colliders: Collider[],
  glowPts: GlowPt[],
  anchors: Anchor[];
// helpers
export function ctex(
  w: number,
  h: number,
  draw: (x: CanvasRenderingContext2D, w: number, h: number) => void,
  rep?: boolean,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d');
  if (!x) throw new Error('2D canvas unavailable');
  draw(x, w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  if (rep) t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
}
export function merge(
  gs: THREE.BufferGeometry[],
  names = ['position', 'normal', 'color'],
): THREE.BufferGeometry {
  gs = gs.map((g) => (g.index ? g.toNonIndexed() : g));
  const out = new T.BufferGeometry();
  const attr = (
    g: THREE.BufferGeometry,
    n: string,
  ): THREE.BufferAttribute | THREE.InterleavedBufferAttribute => {
    const a = g.getAttribute(n);
    if (!a) throw new Error(`merge: missing attribute ${n}`);
    return a;
  };
  names.forEach((n) => {
    const sz = attr(gs[0] as THREE.BufferGeometry, n).itemSize;
    let L = 0;
    gs.forEach((g) => (L += attr(g, n).array.length));
    const a = new Float32Array(L);
    let o = 0;
    gs.forEach((g) => {
      a.set(attr(g, n).array, o);
      o += attr(g, n).array.length;
    });
    out.setAttribute(n, new T.BufferAttribute(a, sz));
  });
  return out;
}
export function colorize<G extends THREE.BufferGeometry>(
  g: G,
  fn: (x: number, y: number, z: number, ny: number) => THREE.Color,
): G {
  const p = g.getAttribute('position'),
    n = g.getAttribute('normal'),
    c: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const k = fn(p.getX(i), p.getY(i), p.getZ(i), n.getY(i));
    c.push(k.r, k.g, k.b);
  }
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  return g;
}
// smooth tapered tube along a curve (roots, branches): radius r1 at the start to r2 at the end
export function taperTube(
  cv: THREE.Curve<THREE.Vector3>,
  ts: number,
  rs: number,
  r1: number,
  r2: number,
): THREE.TubeGeometry {
  const g = new T.TubeGeometry(cv, ts, 1, rs, false),
    p = g.getAttribute('position'),
    c = new T.Vector3(),
    v = new T.Vector3();
  for (let i = 0; i <= ts; i++) {
    const t = i / ts,
      r = lerp(r1, r2, Math.pow(t, 0.8));
    cv.getPointAt(t, c);
    for (let j = 0; j <= rs; j++) {
      const k = i * (rs + 1) + j;
      v.fromBufferAttribute(p, k).sub(c).multiplyScalar(r).add(c);
      p.setXYZ(k, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals();
  return g;
}
export function limb(
  a: THREE.Vector3,
  b: THREE.Vector3,
  r1: number,
  r2: number,
  seg = 6,
  hs = 3,
): THREE.CylinderGeometry {
  const d = new T.Vector3().subVectors(b, a),
    L = d.length();
  const g = new T.CylinderGeometry(r2, r1, L, seg, hs, true);
  g.translate(0, L / 2, 0);
  g.applyMatrix4(
    new T.Matrix4().makeRotationFromQuaternion(
      new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()),
    ),
  );
  g.translate(a.x, a.y, a.z);
  return g;
}
export function inst(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  items: InstItem[],
  layer?: number,
  sc: THREE.Object3D = scene,
): THREE.InstancedMesh {
  // land plants (not the reef's own scene) vanish inside claimed tent circles at dawn (§16.2)
  if (sc === scene && !mat.userData.clearable) {
    clearable(mat);
    mat.userData.clearable = true;
  }
  const m = new T.InstancedMesh(geo, mat, items.length);
  items.forEach((it, i) => {
    dummy.position.set(it.x, it.y, it.z);
    if (it.q) dummy.quaternion.copy(it.q);
    else dummy.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0);
    dummy.scale.set(it.sx, it.sy ?? it.sx, it.sz ?? it.sx);
    dummy.updateMatrix();
    m.setMatrixAt(i, dummy.matrix);
    if (it.c) m.setColorAt(i, it.c);
  });
  m.userData.n = items.length;
  m.instanceMatrix.needsUpdate = true;
  if (m.instanceColor) m.instanceColor.needsUpdate = true;
  if (layer) {
    m.layers.set(layer);
    if (layer === 1) thinable.push(m);
  }
  m.frustumCulled = false;
  sc.add(m);
  return m;
}
export function sway<M extends THREE.Material>(mat: M, key: string, amp: number, down?: boolean): M {
  mat.customProgramCacheKey = () => key;
  mat.onBeforeCompile = (s) => {
    s.uniforms.uT = uT;
    s.vertexShader =
      'uniform float uT;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
 vec3 ip=vec3(instanceMatrix[3][0],instanceMatrix[3][1],instanceMatrix[3][2]);float hh=${down ? '-position.y' : 'max(position.y,0.)'};
 transformed.x+=sin(uT*1.1+ip.x*.6+ip.z*.4)*hh*hh*${amp};transformed.z+=cos(uT*.8+ip.z*.5+ip.x*.3)*hh*hh*${amp};`,
      );
  };
  return mat;
}
// psychedelic flowing colour bands on mushroom caps
export function psy<M extends THREE.Material>(m: M): M {
  m.customProgramCacheKey = () => 'psy';
  m.onBeforeCompile = (s) => {
    s.uniforms.uT = uT;
    s.vertexShader =
      'varying vec3 vWp;\n' +
      s.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;',
      );
    s.fragmentShader =
      'uniform float uT;varying vec3 vWp;\n' +
      s.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
 vec3 pc=.5+.5*cos(6.283*(vec3(0.,.33,.67)+vWp.y*.05+vWp.x*.015+uT*.04));float bd=.5+.5*sin(vWp.y*2.6-uT*1.1+sin(vWp.x*.4+vWp.z*.4)*2.5);
 totalEmissiveRadiance=totalEmissiveRadiance*.8+mix(vec3(.45,.35,.9),pc,.25)*(pow(bd,8.)*.12+.015);`,
      );
  };
  return m;
}
export function lam(c: THREE.ColorRepresentation): THREE.MeshLambertMaterial {
  return new T.MeshLambertMaterial({ color: C(c) });
}
// painted ground-cover material: vertex colours carry the painting, instance colour adds variety
export function plantMat(key: string, amp: number, o: PaintedOptions = {}): THREE.MeshLambertMaterial {
  return painted(sway(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), key, amp), {
    top: 0.3,
    selfLit: 0.3,
    rim: 0.25,
    rimColor: C('#6fd8e8'),
    shade: C('#1a2a40'),
    ...o,
  });
}
export function tints(a: readonly THREE.ColorRepresentation[]): THREE.Color {
  return C(pick(a));
}
export function glowB(r: number, g: number, b: number): THREE.MeshBasicMaterial {
  return new T.MeshBasicMaterial({ color: new T.Color(r, g, b) });
}
export function mesh<G extends THREE.BufferGeometry, M extends THREE.Material>(
  g: G,
  m: M,
  p?: Vec3,
  s?: Vec3,
  r?: Vec3,
): THREE.Mesh<G, M> {
  const o = new T.Mesh(g, m);
  if (p) o.position.set(...p);
  if (s) o.scale.set(...s);
  if (r) o.rotation.set(...r);
  return o;
}
export function toLayer(o: THREE.Object3D, l: number): void {
  o.traverse((c) => c.layers.set(l));
}
export function initMaterials1(): void {
  dummy = new T.Object3D();
  thinable = [];
  sph = new T.SphereGeometry(1, 14, 10);
  cone = new T.ConeGeometry(1, 1, 10);
  cyl = new T.CylinderGeometry(1, 1, 1, 14);
  colliders = [];
  glowPts = [];
  anchors = [];
}
export { dummy, thinable, sph, cone, cyl, colliders, glowPts, anchors };
