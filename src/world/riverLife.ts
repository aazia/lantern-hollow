// River life: dolphins, splashes and ripples, and their updates.
// (Split from the single-file client in P2; behaviour unchanged.)
import type * as THREE from 'three';
import { noise, panOf, soundOn } from '../audio/audio.ts';
import { colorize, lam, mesh, sph } from '../render/materials.ts';
import { camera, scene } from '../render/renderer.ts';
import { glowAttrs, glowGeo, glowMat, type DynAttrs } from './particles.ts';
import { C, R, T, WY, ZMAX, at, clamp, rand, rw, rx, sstep } from './terrain.ts';
import { btc } from './trees.ts';
import { G } from '../state.ts';

/** A river dolphin: its mesh, when it next surfaces, and the arc it is on. */
export interface Boto {
  g: THREE.Group;
  fl: THREE.Group;
  t: number;
  arc: number;
  n: number;
  dir: number;
  z: number;
  off: number;
  py: number;
  name: string;
}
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
let botos: Boto[],
  SPN: number,
  spl: THREE.BufferGeometry,
  splA: DynAttrs,
  splPts: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>,
  spp: Drop[],
  spI: number,
  ripG: THREE.RingGeometry,
  rips: Ripple[],
  ripI: number;
// pink river dolphins
export function dolphinMesh(s: number): { g: THREE.Group; fl: THREE.Group } {
  const g = new T.Group();
  g.rotation.order = 'YXZ';
  const pts = (
    [
      [0, 0],
      [0.035, 0.06],
      [0.07, 0.16],
      [0.12, 0.32],
      [0.16, 0.5],
      [0.17, 0.6],
      [0.16, 0.7],
      [0.15, 0.76],
      [0.12, 0.81],
      [0.07, 0.84],
      [0.045, 0.87],
      [0.035, 0.95],
      [0.02, 1.02],
      [0, 1.04],
    ] as const
  ).map(([x, y]) => new T.Vector2(x, y));
  const bg = new T.LatheGeometry(pts, 20);
  bg.rotateX(Math.PI / 2);
  bg.translate(0, 0, -0.5);
  bg.scale(1, 0.92, 1);
  colorize(bg, (x, y, z, ny) => btc.copy(C('#c86a90')).lerp(C('#ffc4d8'), sstep(0.3, -0.7, ny)));
  const pm = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, emissive: C('#3a0c20') }),
    pk = new T.MeshStandardMaterial({ color: C('#e88aac'), roughness: 0.4, emissive: C('#3a0c20') });
  g.add(
    new T.Mesh(bg, pm),
    mesh(sph, pk, [0, 0.05, 0.3], [0.12, 0.11, 0.13]),
    mesh(sph, pk, [0, 0.14, -0.1], [0.025, 0.05, 0.16]),
  );
  [-1, 1].forEach((s) =>
    g.add(
      mesh(sph, pk, [s * 0.17, -0.06, 0.16], [0.13, 0.015, 0.07], [0, s * 0.4, s * 0.45]),
      mesh(sph, lam('#1a0a10'), [s * 0.105, 0.03, 0.36], [0.012, 0.012, 0.012]),
    ),
  );
  const fl = new T.Group();
  fl.position.z = -0.48;
  g.add(fl);
  fl.add(mesh(sph, pk, [0, 0, -0.06], [0.27, 0.015, 0.08]));
  g.scale.setScalar(s);
  return { g, fl };
}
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
export function updBotos(dt: number, t: number): void {
  const pp = camera.position;
  botos.forEach((b) => {
    if (b.arc < 0) {
      b.t -= dt;
      if (b.t <= 0) {
        b.dir = R() < 0.5 ? 1 : -1;
        const fz = -Math.cos(G.yaw);
        let z0 = pp.z + fz * rand(8, 22) + rand(-5, 5);
        z0 = clamp(z0, -ZMAX + 12, ZMAX - 12);
        b.z = z0 - b.dir * 3.5;
        b.off = rand(-0.3, 0.3) * rw(z0);
        b.n = 1 + Math.floor(R() * 3);
        b.arc = 0;
        b.g.visible = true;
        b.py = -9;
      }
      return;
    }
    b.arc += dt / 1.9;
    const s = Math.min(b.arc, 1),
      z = b.z + b.dir * s * 7,
      x = rx(z) + b.off,
      y = WY - 1.4 + Math.sin(Math.PI * s) * 2.9;
    const dyds = 2.9 * Math.PI * Math.cos(Math.PI * s),
      dxds = ((rx(z + 0.1) - rx(z - 0.1)) / 0.2) * b.dir * 7;
    b.g.position.set(x, y, z);
    b.g.rotation.y = Math.atan2(dxds, b.dir * 7);
    b.g.rotation.x = -Math.atan2(dyds, 7);
    b.fl.rotation.x = Math.sin(t * 7) * 0.35;
    if ((b.py - WY) * (y - WY) < 0) {
      splash(x, z, y > b.py ? 26 : 34, 1.1);
      if (soundOn && y > b.py) {
        const d = Math.hypot(pp.x - x, pp.z - z);
        if (d < 30) noise(0.6, 1400, 0.7, 0.25 * Math.exp(-d / 10), panOf(b.g.position));
      }
    }
    b.py = y;
    if (b.arc >= 1) {
      b.n--;
      if (b.n > 0) {
        b.z = z;
        b.arc = 0;
      } else {
        b.arc = -1;
        b.g.visible = false;
        b.t = rand(9, 22);
      }
    }
  });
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
  botos = [...Array(3)].map((_, i) => {
    const d = dolphinMesh(rand(3.8, 4.8));
    d.g.visible = false;
    scene.add(d.g);
    return {
      ...d,
      t: i === 0 ? 5 : rand(10, 22),
      arc: -1,
      n: 0,
      dir: 1,
      z: 0,
      off: 0,
      py: -9,
      name: at(['Rosa', 'Iara', 'Boto Velho'], i),
    };
  });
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
export { botos };
