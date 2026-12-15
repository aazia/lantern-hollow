// Geometry and material helpers shared by the world: canvas textures, merging, tubes, instancing, sway, painted materials.
// (Split from the single-file client in P2; behaviour unchanged.)
import { painted } from '../art/painted.js';
import { C, T, V, lerp, pick } from '../world/terrain.js';
import { scene, uT } from './renderer.js';

let dummy, thinable, lam, plantMat, tints, glowB, sph, cone, cyl, mesh, toLayer, colliders, glowPts, anchors;
// helpers
export function ctex(w, h, draw, rep) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  if (rep) t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
}
export function merge(gs, names = ['position', 'normal', 'color']) {
  gs = gs.map((g) => (g.index ? g.toNonIndexed() : g));
  const out = new T.BufferGeometry();
  names.forEach((n) => {
    const sz = gs[0].attributes[n].itemSize;
    let L = 0;
    gs.forEach((g) => (L += g.attributes[n].array.length));
    const a = new Float32Array(L);
    let o = 0;
    gs.forEach((g) => {
      a.set(g.attributes[n].array, o);
      o += g.attributes[n].array.length;
    });
    out.setAttribute(n, new T.BufferAttribute(a, sz));
  });
  return out;
}
export function colorize(g, fn) {
  const p = g.attributes.position,
    n = g.attributes.normal,
    c = [];
  for (let i = 0; i < p.count; i++) {
    const k = fn(p.getX(i), p.getY(i), p.getZ(i), n.getY(i));
    c.push(k.r, k.g, k.b);
  }
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  return g;
}
// smooth tapered tube along a curve (roots, branches): radius r1 at the start to r2 at the end
export function taperTube(cv, ts, rs, r1, r2) {
  const g = new T.TubeGeometry(cv, ts, 1, rs, false),
    p = g.attributes.position,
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
export function limb(a, b, r1, r2, seg = 6, hs = 3) {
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
export function inst(geo, mat, items, layer, sc = scene) {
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
export function sway(mat, key, amp, down) {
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
export function psy(m) {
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
export function initMaterials1() {
  dummy = new T.Object3D();
  thinable = [];
  lam = (c) => new T.MeshLambertMaterial({ color: C(c) });
  // painted ground-cover material: vertex colours carry the painting, instance colour adds variety
  plantMat = (key, amp, o = {}) =>
    painted(sway(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), key, amp), {
      top: 0.3,
      selfLit: 0.3,
      rim: 0.25,
      rimColor: C('#6fd8e8'),
      shade: C('#1a2a40'),
      ...o,
    });
  tints = (a) => C(pick(a));
  glowB = (r, g, b) => new T.MeshBasicMaterial({ color: new T.Color(r, g, b) });
  sph = new T.SphereGeometry(1, 14, 10);
  cone = new T.ConeGeometry(1, 1, 10);
  cyl = new T.CylinderGeometry(1, 1, 1, 14);
  mesh = (g, m, p, s, r) => {
    const o = new T.Mesh(g, m);
    if (p) o.position.set(...p);
    if (s) o.scale.set(...s);
    if (r) o.rotation.set(...r);
    return o;
  };
  toLayer = (o, l) => o.traverse((c) => c.layers.set(l));
  colliders = [];
  glowPts = [];
  anchors = [];
}
export {
  dummy,
  thinable,
  lam,
  plantMat,
  tints,
  glowB,
  sph,
  cone,
  cyl,
  mesh,
  toLayer,
  colliders,
  glowPts,
  anchors,
};
