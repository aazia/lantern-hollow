// River life: splashes and ripples, and their updates. (The pink river dolphins were removed by Azia, 2026-12-16.)
// (Split from the single-file client in P2; behaviour unchanged.)
import type * as THREE from 'three';
import { scene } from '../render/renderer.ts';
import { glowAttrs, glowGeo, glowMat, type DynAttrs } from './particles.ts';
import { C, R, T, WY, at, rand } from './terrain.ts';

/** A splash droplet: position, velocity, life (0 = gone). */
interface Drop {
  p: THREE.Vector3;
  v: THREE.Vector3;
  l: number;
}
interface Ripple {
  m: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  l: number;
  s: number;
}
let SPN: number,
  spl: THREE.BufferGeometry,
  splA: DynAttrs,
  splPts: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>,
  spp: Drop[],
  spI: number,
  ripG: THREE.RingGeometry,
  rips: Ripple[],
  ripI: number;
export function ripple(x: number, z: number, s = 1): void {
  const r = at(rips, ripI);
  ripI = (ripI + 1) % rips.length;
  r.m.position.set(x, WY + 0.04, z);
  r.l = 1;
  r.s = s;
  r.m.visible = true;
}
export function splash(x: number, z: number, n: number, pw: number): void {
  for (let k = 0; k < n; k++) {
    const s = at(spp, spI);
    spI = (spI + 1) % SPN;
    s.p.set(x + rand(-0.5, 0.5) * pw, WY + 0.05, z + rand(-0.5, 0.5) * pw);
    const a = R() * 6.28,
      h = rand(0.4, 2.2) * pw;
    s.v.set(Math.cos(a) * h, rand(1.5, 4.5) * pw, Math.sin(a) * h);
    s.l = 1;
  }
  ripple(x, z, pw);
}
export function updSplash(dt: number): void {
  const A = splA;
  spp.forEach((s, i) => {
    if (s.l <= 0) {
      A.aS.setX(i, 0);
      return;
    }
    s.l -= dt * 0.9;
    s.v.y -= 9 * dt;
    s.p.addScaledVector(s.v, dt);
    if (s.p.y < WY) s.l = 0;
    A.position.setXYZ(i, s.p.x, s.p.y, s.p.z);
    const k = Math.max(s.l, 0);
    A.aC.setXYZ(i, 0.5 * k, 0.8 * k, 1.1 * k);
    A.aS.setX(i, 0.14);
  });
  A.position.needsUpdate = A.aC.needsUpdate = A.aS.needsUpdate = true;
  rips.forEach((r) => {
    if (r.l <= 0) return;
    r.l -= dt * 0.55;
    const k = 1 - r.l;
    r.m.scale.setScalar((0.4 + k * 3.2) * r.s);
    r.m.material.opacity = Math.max(r.l, 0) * 0.8;
    if (r.l <= 0) r.m.visible = false;
  });
}
export function initRiverLife1(): void {
  // The dolphins (removed) drew five numbers from the world's seeded stream here (three sizes, two surfacing
  // times). Keep drawing them, so everything placed after this (fauna, lights, the reef) stays exactly where it was.
  for (let i = 0; i < 5; i++) R();
  // splashes and ripples
  SPN = 300;
  spl = glowGeo(SPN);
  splA = glowAttrs(spl);
  splPts = new T.Points(spl, glowMat(false));
  splPts.frustumCulled = false;
  scene.add(splPts);
  spp = [];
  spI = 0;
  for (let i = 0; i < SPN; i++) spp.push({ p: new T.Vector3(), v: new T.Vector3(), l: 0 });
  ripG = new T.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2);
  rips = [...Array(16)].map(() => {
    const m = new T.Mesh(
      ripG,
      new T.MeshBasicMaterial({
        color: C('#a8e0ff'),
        transparent: true,
        opacity: 0,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    m.layers.set(1);
    m.visible = false;
    scene.add(m);
    return { m, l: 0, s: 1 };
  });
  ripI = 0;
}
