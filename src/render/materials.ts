// Geometry and material helpers shared by the world: canvas textures, merging, tubes, instancing, sway, painted materials.
// (Split from the single-file client in P2; behaviour unchanged.)
import { nearFade } from './nearFade.ts';
import type * as THREE from 'three';
import { PATHS, pathDistance } from '../core/paths.ts';
import { inSite } from '../core/terrain.ts';
import { CHESS_BOARDS } from '../sim/chess-boards.ts';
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
/** A round obstacle the player can't walk into: [x, z, radius], or [x, z, radius, y0, y1] when it only stops feet
 *  from y0 to y1 (a bridge's rails: src/core/collide.ts). */
export type Collider = [number, number, number] | [number, number, number, number, number];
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
/** The chess boards stand in a clearing: no plant grows through a table or over a court (client, chess D1). The radius
 * reaches 1 m past a table's seats, or past a ground board's court corners and stands; it follows
 * content/world/chess-boards.json, so it moves with a board. */
const BOARD_CLEAR = Object.values(CHESS_BOARDS.boards).map((b) => {
  const reach = Math.max(Math.hypot(...b.stand.w), Math.hypot(...b.stand.b), (b.court ?? 0) * Math.SQRT2);
  return { x: b.x, z: b.z, r: reach + 1 };
});
export const nearBoard = (x: number, z: number): boolean =>
  BOARD_CLEAR.some((c) => Math.hypot(x - c.x, z - c.z) < c.r);
/** Far enough from every path (out of every site and the chess boards' clearings) that offPaths leaves a plant as it is. */
export const clearOfPaths = (x: number, z: number): boolean =>
  pathDistance(x, z) - PATHS.width / 2 >= 1.5 && !inSite(x, z, 0.3) && !nearBoard(x, z);
/**
 * A material for plants big enough to be solid (they have colliders): the dawn clearing must not hide them, or a
 * claimed camp would hold an invisible wall. Tents can't be pitched on them anyway (their spot avoids colliders).
 */
export function solidMat<M extends THREE.Material>(mat: M): M {
  mat.userData.solid = true;
  return mat;
}
/** Plants on a path or a chess board's clearing go; plants within a metre and a bit of a path's edge are shorter (a
 * trail reads from a distance). */
function offPaths(items: InstItem[]): InstItem[] {
  const half = PATHS.width / 2;
  const out: InstItem[] = [];
  for (const it of items) {
    const d = pathDistance(it.x, it.z) - half;
    if (d < 0.3 || inSite(it.x, it.z, 0.3) || nearBoard(it.x, it.z)) continue; // nothing grows in a site (src/core/clearings.ts) or a board's clearing
    if (d < 1.5) {
      const k = 0.55 + 0.45 * ((d - 0.3) / 1.2);
      out.push({ ...it, sy: (it.sy ?? it.sx) * k });
    } else out.push(it);
  }
  return out;
}
/** Land props are drawn in map tiles of this size (metres), so whatever is out of view isn't drawn at all. */
const TILE = 64;
/** Meshes lighter than this (triangles × instances) stay whole: splitting them would cost more draws than it saves. */
const TILE_MIN_TRIS = 150_000;
/** Group items by map tile, keeping their order within each. */
function byTile(items: InstItem[]): InstItem[][] {
  const tiles = new Map<string, InstItem[]>();
  for (const it of items) {
    const k = `${Math.floor(it.x / TILE)},${Math.floor(it.z / TILE)}`;
    const t = tiles.get(k);
    if (t) t.push(it);
    else tiles.set(k, [it]);
  }
  return [...tiles.values()];
}
export function inst(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  items: InstItem[],
  layer?: number,
  sc: THREE.Object3D = scene,
  name = '',
): THREE.InstancedMesh[] {
  // land plants (not the reef's own scene) vanish inside claimed tent circles at dawn (§16.2)
  if (sc === scene && !mat.userData.clearable && !mat.userData.solid) {
    clearable(mat);
    mat.userData.clearable = true;
  }
  // walk-through plants dissolve right in front of the eye instead of filling the screen (src/render/nearFade.ts)
  if (!mat.userData.solid) nearFade(mat);
  // land plants never grow on a path (content/world/paths.json), and are shorter near its edge; filtered here, after
  // the world's random stream has drawn them, so nothing else in the seeded world moves
  if (sc === scene) items = offPaths(items);
  if (!items.length) return [];
  const tris = (geo.index ?? geo.getAttribute('position')).count / 3;
  const tiled = sc === scene && tris * items.length >= TILE_MIN_TRIS;
  return (tiled ? byTile(items) : [items]).map((part) => {
    const m = new T.InstancedMesh(geo, mat, part.length);
    part.forEach((it, i) => {
      dummy.position.set(it.x, it.y, it.z);
      if (it.q) dummy.quaternion.copy(it.q);
      else dummy.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0);
      dummy.scale.set(it.sx, it.sy ?? it.sx, it.sz ?? it.sx);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      if (it.c) m.setColorAt(i, it.c);
    });
    m.name = name;
    m.userData.n = part.length;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    if (layer) {
      m.layers.set(layer);
      if (layer === 1) thinable.push(m);
    }
    if (tiled) {
      // the wind sways the tips past the instances' own bounds: a metre or so of margin
      m.computeBoundingSphere();
      if (m.boundingSphere) m.boundingSphere.radius += 1.5;
    } else m.frustumCulled = false;
    sc.add(m);
    return m;
  });
}
// Flattening (client, for talking, CLAUDE.md: tiny characters are never hidden): up to two points on the ground
// where grass and flowers bend down within a radius, and spring back after. Uniforms only: the shader does the work
// per vertex; the CPU eases two strengths a frame. Hanging plants (`down`) don't flatten.
// plain objects (three reads .x .y ...): this module loads before terrain.ts gives it THREE
const uFlat = { value: { x: 0, y: 0, z: 0, w: 0 } }; // x0, z0, x1, z1
const uFlatK = { value: { x: 0, y: 0 } }; // strength at each point, 0..1
const uFlatR = { value: 1.5 };
let flatPoints: (() => readonly { x: number; z: number }[]) | null = null;
/** Bend the ground cover down around these points (read each frame), or null to let it spring back. */
export function setFlatten(points: (() => readonly { x: number; z: number }[]) | null, radius = 1.5): void {
  flatPoints = points;
  uFlatR.value = radius;
}
/** Each frame: follow the points and ease the strengths (instant under reduced motion). */
export function updFlatten(dt: number, instant = false): void {
  const pts = flatPoints?.() ?? [];
  const v = uFlat.value,
    k = uFlatK.value;
  const p0 = pts[0],
    p1 = pts[1];
  if (p0) {
    v.x = p0.x;
    v.y = p0.z;
  }
  if (p1) {
    v.z = p1.x;
    v.w = p1.z;
  }
  const e = instant ? 1 : 1 - Math.exp(-6 * dt);
  k.x += ((p0 ? 1 : 0) - k.x) * e;
  k.y += ((p1 ? 1 : 0) - k.y) * e;
}
export const flattenState = (): { k: [number, number]; points: [number, number, number, number] } => ({
  k: [uFlatK.value.x, uFlatK.value.y],
  points: [uFlat.value.x, uFlat.value.y, uFlat.value.z, uFlat.value.w],
});
const FLAT_GLSL = `
 float fl0=uFlatK.x*(1.-smoothstep(uFlatR*.55,uFlatR,distance(ip.xz,uFlat.xy)));
 float fl1=uFlatK.y*(1.-smoothstep(uFlatR*.55,uFlatR,distance(ip.xz,uFlat.zw)));
 float fl=max(fl0,fl1);
 if(fl>.001){vec2 aw=fl0>=fl1?ip.xz-uFlat.xy:ip.xz-uFlat.zw;
  vec3 lw=transpose(mat3(instanceMatrix))*vec3(aw.x,0.,aw.y); // world -> instance space (scale cancels below)
  lw.xz/=max(length(lw.xz),.001);
  transformed.xz+=lw.xz*hh*.7*fl;transformed.y*=1.-.85*fl;}`;

export function sway<M extends THREE.Material>(mat: M, key: string, amp: number, down?: boolean): M {
  mat.customProgramCacheKey = () => key;
  mat.onBeforeCompile = (s) => {
    s.uniforms.uT = uT;
    if (!down) Object.assign(s.uniforms, { uFlat, uFlatK, uFlatR });
    s.vertexShader =
      'uniform float uT;\n' +
      (down ? '' : 'uniform vec4 uFlat;uniform vec2 uFlatK;uniform float uFlatR;\n') +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
 vec3 ip=vec3(instanceMatrix[3][0],instanceMatrix[3][1],instanceMatrix[3][2]);float hh=${down ? '-position.y' : 'max(position.y,0.)'};
 transformed.x+=sin(uT*1.1+ip.x*.6+ip.z*.4)*hh*hh*${amp};transformed.z+=cos(uT*.8+ip.z*.5+ip.x*.3)*hh*hh*${amp};${down ? '' : FLAT_GLSL}`,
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
