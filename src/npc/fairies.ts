// The small flying fairies and their update.
// (Split from the single-file client in P2; behaviour unchanged.)
import { chime, soundOn } from '../audio/audio.ts';
import { anchors, glowB, mesh, sph } from '../render/materials.ts';
import { camera, scene } from '../render/renderer.ts';
import { wingTex } from '../render/textures.ts';
import { shroomTops } from '../world/mushrooms.ts';
import { dpush } from '../world/particles.ts';
import type * as THREE from 'three';
import { H, R, T, V, WY, at, pick, rand } from '../world/terrain.ts';
import { angWrap, tmpV } from './anim.ts';
import { goblins } from './goblins.ts';
import { G } from '../state.ts';

/** A small flying fairy: wanders near its home under a mushroom cap, leaves a glowing trail. */
export interface Fairy {
  g: THREE.Group;
  /** Each wing's pivot and side (-1 left, 1 right). */
  wings: [THREE.Group, number][];
  home: THREE.Vector3;
  vel: THREE.Vector3;
  c: THREE.Color;
  hist: THREE.Vector3[];
  t0: number;
  curious: boolean;
  next: number;
  name: string;
}
let fNames: string[], fairies: Fairy[];
/** A new home spot under a random mushroom cap. */
function fairyHome(): THREE.Vector3 {
  const b = pick(shroomTops);
  return b.p.clone().add(V(rand(-b.r, b.r) * 0.7, rand(-4, -1), rand(-b.r, b.r) * 0.7));
}
function fairy(home: THREE.Vector3): void {
  const g = new T.Group(),
    hue = pick<[number, number, number]>([
      [0.5, 1.8, 3],
      [3, 0.9, 2.2],
      [3, 2.2, 0.7],
      [1.2, 3, 1.4],
      [2, 1.2, 3],
    ]),
    col = new T.Color(...hue);
  g.add(
    mesh(sph, glowB(hue[0] * 0.8, hue[1] * 0.8, hue[2] * 0.8), [0, 0, 0], [0.035, 0.1, 0.035]),
    mesh(sph, glowB(2.6, 2.3, 2), [0, 0.13, 0], [0.04, 0.04, 0.04]),
  );
  const wm = new T.MeshBasicMaterial({
    map: wingTex,
    color: col.clone().multiplyScalar(0.55),
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const wg = new T.PlaneGeometry(0.24, 0.36);
  wg.translate(0.12, 0.1, 0);
  const wings: [THREE.Group, number][] = [];
  [-1, 1].forEach((s) =>
    (
      [
        [1, 0.45],
        [0.7, -0.5],
      ] as const
    ).forEach(([k, tilt]) => {
      const p = new T.Group();
      p.position.set(0, 0.04, -0.03);
      const w = new T.Mesh(wg, wm);
      w.scale.set(s * k, k, 1);
      w.rotation.z = s * tilt;
      p.add(w);
      g.add(p);
      wings.push([p, s]);
    }),
  );
  g.position.copy(home);
  scene.add(g);
  const f: Fairy = {
    g,
    wings,
    home: home.clone(),
    vel: new T.Vector3(),
    c: col,
    hist: Array.from({ length: 16 }, () => home.clone()),
    t0: R() * 50,
    curious: R() < 0.35,
    next: rand(8, 20),
    name: at(fNames, fairies.length % fNames.length),
  };
  anchors.push({ p: g.position, r: 5, i: 1.1, c: col.clone().multiplyScalar(0.35), dyn: 1 });
  fairies.push(f);
}
export function updFairies(dt: number, t: number): void {
  const pp = camera.position;
  fairies.forEach((f) => {
    const o = f.g.position,
      tt = t + f.t0;
    f.next -= dt;
    if (f.next < 0) {
      f.home.copy(fairyHome());
      f.home.y = Math.max(f.home.y, H(f.home.x, f.home.z) + 1, WY + 1);
      f.next = rand(12, 28);
    }
    const dP = o.distanceTo(pp);
    let tgt: THREE.Vector3;
    if (f.curious && dP < 10) {
      tgt = tmpV.set(
        pp.x + Math.sin(tt * 0.9) * 1.4,
        pp.y + 0.2 + Math.sin(tt * 1.7) * 0.3,
        pp.z + Math.cos(tt * 0.9) * 1.4,
      );
    } else {
      if (dP < 2.5) {
        f.home.add(
          V(o.x - pp.x, 0, o.z - pp.z)
            .normalize()
            .multiplyScalar(dt * 4),
        );
      }
      tgt = tmpV.set(
        f.home.x + Math.sin(tt * 0.7) * 2.5,
        f.home.y + Math.sin(tt * 1.3) * 0.8,
        f.home.z + Math.cos(tt * 0.5) * 2.5,
      );
    }
    f.vel.lerp(tgt.sub(o).multiplyScalar(1.6), 1 - Math.exp(-dt * 2.5));
    o.addScaledVector(f.vel, dt);
    o.y = Math.max(o.y, H(o.x, o.z) + 0.4, WY + 0.3);
    const sp = Math.hypot(f.vel.x, f.vel.z);
    if (sp > 0.05)
      f.g.rotation.y += angWrap(Math.atan2(f.vel.x, f.vel.z) - f.g.rotation.y) * Math.min(1, dt * 5);
    f.g.rotation.x = Math.min(sp * 0.12, 0.6);
    const fl = Math.sin(tt * 38);
    f.wings.forEach(([p, s]) => (p.rotation.y = -s * (0.35 + fl * 0.55)));
    if (Math.sin(tt * 20) > 0) {
      f.hist.pop();
      f.hist.unshift(o.clone());
    }
    dpush(o.x, o.y + 0.05, o.z, f.c.r * 0.4, f.c.g * 0.4, f.c.b * 0.4, 1.1);
    f.hist.forEach((h, i) => {
      const a = 1 - i / f.hist.length;
      dpush(
        h.x + Math.sin(i * 7 + tt) * 0.03,
        h.y + 0.05 - i * 0.012,
        h.z,
        f.c.r * 0.3 * a,
        f.c.g * 0.3 * a,
        f.c.b * 0.3 * a,
        0.12 * a + 0.02,
      );
    });
    if (soundOn && dP < 3 && t > G.chimeT) {
      G.chimeT = t + rand(1.5, 4);
      chime(pick([1319, 1568, 1760, 2093]), 0.03);
    }
  });
  goblins.forEach((b) => {
    if (b.lantern) dpush(b.lp.x, b.lp.y, b.lp.z, 1.3, 0.65, 0.2, 1.6);
  });
}
export function initFairies1(): void {
  // small fairies
  fNames = [
    'Lumen',
    'Wisp',
    'Fennel',
    'Briar',
    'Sorrel',
    'Glimmer',
    'Thistle',
    'Mote',
    'Dew',
    'Fern',
    'Ember',
    'Quill',
    'Sable',
    'Pip',
    'Linnet',
    'Sylva',
  ];
  fairies = [];
  for (let i = 0; i < 18; i++) {
    const h =
      i < 6
        ? at(shroomTops, i % 3)
            .p.clone()
            .add(V(rand(-4, 4), -rand(1.5, 4), rand(-4, 4)))
        : fairyHome();
    h.y = Math.max(h.y, H(h.x, h.z) + 1, WY + 1);
    fairy(h);
  }
  // the little code-made fairies are gone (Azia, 2026-12-17; the Upper Years stay). Built first and taken away after,
  // so the world's random stream draws exactly what it did before.
  for (const f of fairies.splice(0)) {
    scene.remove(f.g);
    const light = anchors.findIndex((a) => a.p === f.g.position);
    if (light >= 0) anchors.splice(light, 1);
  }
}
export { fairies };
