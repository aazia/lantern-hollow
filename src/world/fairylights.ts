// Fairy lights between neighbouring giant mushrooms (content/world/fairy-lights.json; pairs from
// tools/world/fairy-lights.ts). Every strand shares three draw calls: one merged cord, one instanced set of bulbs, one
// instanced set of drops. The bulbs twinkle slowly (steady with reduced motion); no real lights, only a few of the
// world's glow points under each strand.
import type * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import FL from '../../content/world/fairy-lights.json' with { type: 'json' };
import { glowPts } from '../render/materials.ts';
import { scene, uT } from '../render/renderer.ts';
import { T } from './terrain.ts';
import { giantHooks } from './mushrooms.ts';

export interface Pair {
  a: [number, number];
  b: [number, number];
  from: string;
  to: string;
  sag: number;
}
/** A strand's cord: the straight line between its hooks, dropping `sag` at the middle (a parabola). */
export function strandAt(
  p: THREE.Vector3,
  q: THREE.Vector3,
  sag: number,
  t: number,
  out: THREE.Vector3,
): THREE.Vector3 {
  out.copy(p).lerp(q, t);
  out.y -= 4 * sag * t * (1 - t);
  return out;
}
/** Where a strand's hooks are in the world, if both of its giants stand where the pair says. */
export function strandEnds(pr: Pair): [THREE.Vector3, THREE.Vector3] | null {
  const find = ([x, z]: [number, number]) => giantHooks.find((g) => Math.hypot(g.x - x, g.z - z) < 0.5);
  const A = find(pr.a),
    B = find(pr.b);
  const p = A?.hooks[pr.from],
    q = B?.hooks[pr.to];
  return p && q ? [p, q] : null;
}
/** Every bulb's world position, for the tests (the bottom of its glass). */
export const bulbs: [number, number, number][] = [];

const reduced = (): boolean =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function initFairyLights1(): void {
  bulbs.length = 0;
  const old = scene.getObjectByName('fairyLights');
  if (old) old.removeFromParent();
  const pairs = FL.pairs as Pair[];
  // ?fairylights=off: none (Azia's before/after, and the rollback)
  if (!giantHooks.length || !pairs.length || /[?&]fairylights=off\b/.test(location.search)) return;
  const cords: THREE.BufferGeometry[] = [];
  const tips: { p: THREE.Vector3; long: boolean; c: THREE.Color }[] = [];
  const v = new T.Vector3();
  for (const pr of pairs) {
    const ends = strandEnds(pr);
    if (!ends) continue;
    const [p, q] = ends;
    const pts = Array.from({ length: 33 }, (_, i) => strandAt(p, q, pr.sag, i / 32, new T.Vector3()));
    cords.push(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 48, 0.03, 4, false));
    const n = Math.max(3, Math.round(p.distanceTo(q) / FL.look.spacing));
    for (let i = 1; i < n; i++) {
      strandAt(p, q, pr.sag, i / n, v);
      tips.push({
        p: v.clone(),
        long: i % 3 === 0,
        c: new T.Color(FL.look.colors[i % FL.look.colors.length]),
      });
    }
    // soft warm pools under the strand, about one every 5 m
    const k = Math.max(1, Math.round(p.distanceTo(q) / 5));
    for (let i = 1; i <= k; i++) {
      strandAt(p, q, pr.sag, i / (k + 1), v);
      glowPts.push([v.x, v.y - 0.6, v.z, 1.0, 0.62, 0.3, 2.4]);
    }
  }
  if (!cords.length) return;
  const g = new T.Group();
  g.name = 'fairyLights';
  const cordMat = new T.MeshLambertMaterial({ color: new T.Color('#3a2a22') });
  const cord = new T.Mesh(mergeGeometries(cords), cordMat);
  cords.forEach((c) => c.dispose());
  const bulbMat = new T.MeshBasicMaterial({ toneMapped: false });
  const tw = reduced() ? 0 : FL.look.twinkle;
  bulbMat.customProgramCacheKey = () => 'fairy-bulb' + tw.toFixed(3);
  bulbMat.onBeforeCompile = (s) => {
    s.uniforms.uT = uT;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vTw;uniform float uT;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        { vec3 o = (instanceMatrix * vec4(0., 0., 0., 1.)).xyz;
          vTw = 1. - ${tw.toFixed(3)} * (.5 + .5 * sin(uT * (.7 + fract(o.x * 3.1) * .9) + o.z * 5.7 + o.x * 2.3)); }`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vTw;')
      .replace('#include <opaque_fragment>', 'outgoingLight *= vTw * 1.8;\n#include <opaque_fragment>');
  };
  const lamps = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), bulbMat, tips.length);
  const drops = new T.InstancedMesh(new T.CylinderGeometry(0.012, 0.016, 1, 4), cordMat, tips.length);
  const o = new T.Object3D();
  tips.forEach((t, i) => {
    const len = t.long ? 0.36 : 0.18,
      size = t.long ? 0.13 : 0.09;
    o.position.copy(t.p);
    o.position.y -= len / 2;
    o.scale.set(1, len, 1);
    o.updateMatrix();
    drops.setMatrixAt(i, o.matrix);
    o.position.copy(t.p);
    o.position.y -= len + size;
    o.scale.set(size, size * 1.2, size);
    o.updateMatrix();
    lamps.setMatrixAt(i, o.matrix);
    lamps.setColorAt(i, t.c);
    bulbs.push([o.position.x, o.position.y - size * 1.2, o.position.z]);
  });
  g.add(cord, drops, lamps);
  scene.add(g);
}
