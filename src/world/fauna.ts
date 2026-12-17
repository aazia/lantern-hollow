// Small creatures: frogs on lily pads, luna moths, glow snails, sky jellies, dragonflies, and their update.
// (Split from the single-file client in P2; behaviour unchanged.)
import { croak, panOf, soundOn } from '../audio/audio.ts';
import { angWrap } from '../npc/anim.ts';
import { glowB, lam, mesh, sph, toLayer } from '../render/materials.ts';
import { camera, scene, uT } from '../render/renderer.ts';
import { mothTex, wingMatF } from '../render/textures.ts';
import { lanternSpots } from './flowers.ts';
import { dpush } from './particles.ts';
import { ripple } from './riverLife.ts';
import { pads } from './riverPlants.ts';
import {
  ACC,
  C,
  H,
  R,
  T,
  V,
  WY,
  ZMAX,
  at,
  bankD,
  bankPt,
  clamp,
  pal,
  pick,
  rand,
  rw,
  rx,
  side,
  sstep,
} from './terrain.ts';
import type { RGB } from './terrain.ts';
import type * as THREE from 'three';
import type { Pad } from './riverPlants.ts';

/** A wing's pivot and side (-1 left, 1 right). */
type Wing = [THREE.Group, number];
export interface Frog {
  g: THREE.Group;
  sac: THREE.Mesh;
  pad: Pad;
  /** -1 sitting; 0..1 through a hop. */
  hop: number;
  t: number;
  cr: number;
  from: THREE.Vector3;
  to: THREE.Vector3;
  name: string;
}
export interface Moth {
  g: THREE.Group;
  wings: Wing[];
  home: THREE.Vector3;
  ph: number;
  prev: THREE.Vector3;
}
export interface Snail {
  g: THREE.Group;
  sm: THREE.MeshBasicMaterial;
  yaw: number;
  ph: number;
  name: string;
}
export interface JellyBody {
  g: THREE.Group;
  bell: THREE.Mesh;
  sz: number;
  ph: number;
}
export interface Jelly extends JellyBody {
  home: THREE.Vector3;
}
export interface Dragonfly {
  g: THREE.Group;
  wings: Wing[];
  from: THREE.Vector3;
  to: THREE.Vector3;
  t: number;
  hold: number;
  yaw: number;
}
let frogs: Frog[], moths: Moth[], snails: Snail[], jellies: Jelly[], dflies: Dragonfly[];
// sky jellies
export function jellyMesh(sz: number, fd: number, sc: THREE.Object3D): JellyBody {
  const g = new T.Group();
  const hue = R();
  const bm = new T.ShaderMaterial({
    uniforms: { uT, uH: { value: hue } },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    vertexShader: `varying vec3 vN,vV;varying float vY;void main(){vY=position.y;vec4 w=modelMatrix*vec4(position,1.);vN=normalize(mat3(modelMatrix)*normal);vV=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform float uT,uH;varying vec3 vN,vV;varying float vY;${ACC}void main(){float d=length(vV);float f=1.-abs(dot(vV/d,normalize(vN)));vec3 c=acc(uH+vY*.8+uT*.05);float a=(.12+pow(f,2.5)*1.2)*(.75+.25*sin(vY*30.-uT*3.));gl_FragColor=vec4(c*a*exp(-pow(d*${fd},2.)),1.);}`,
  });
  const bell = new T.Mesh(new T.SphereGeometry(0.5, 24, 12, 0, 6.29, 0, Math.PI * 0.55), bm);
  g.add(bell);
  const pos: number[] = [],
    N = 14;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * 6.28,
      r = 0.36 * rand(0.5, 1),
      L = rand(1.2, 2.8);
    for (let k = 0; k < 10; k++)
      pos.push(
        Math.cos(a) * r,
        (-k / 10) * L,
        Math.sin(a) * r,
        Math.cos(a) * r,
        (-(k + 1) / 10) * L,
        Math.sin(a) * r,
      );
  }
  const tg = new T.BufferGeometry();
  tg.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  const tl = new T.LineSegments(
    tg,
    new T.ShaderMaterial({
      uniforms: { uT, uH: { value: hue } },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `uniform float uT;varying float vY;void main(){vec3 p=position;vec3 o=modelMatrix[3].xyz;float ph=o.x*.7+o.z*.3;p.x+=sin(uT*1.7+p.y*2.5+ph+p.z*3.)*.12*(-p.y);p.z+=cos(uT*1.3+p.y*2.+ph)*.12*(-p.y);vY=p.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fragmentShader: `uniform float uT,uH;varying float vY;${ACC}void main(){vec3 c=acc(uH+vY*.3+uT*.05);gl_FragColor=vec4(c*.5*exp(vY*.8),1.);}`,
    }),
  );
  tl.frustumCulled = false;
  g.add(tl);
  g.scale.setScalar(sz);
  sc.add(g);
  return { g, bell, sz, ph: R() * 20 };
}
export function updSmall(dt: number, t: number): void {
  const pp = camera.position;
  frogs.forEach((f) => {
    const o = f.g.position;
    const dP = Math.hypot(pp.x - o.x, pp.z - o.z);
    if (f.hop < 0) {
      f.t -= dt;
      f.cr -= dt;
      const cr = f.cr < 0 && f.cr > -0.4;
      f.sac.scale.setScalar(cr ? 0.06 + Math.abs(Math.sin(t * 25)) * 0.06 : 0.06);
      if (f.cr < -0.4) {
        f.cr = rand(3, 10);
        if (soundOn && dP < 12) croak(panOf(o), 0.04 * Math.exp(-dP / 5));
      }
      if (f.t <= 0 || dP < 1.3) {
        const near = pads.filter((p) => p !== f.pad && Math.hypot(p.x - o.x, p.z - o.z) < 7);
        if (near.length) {
          f.from.copy(o);
          const np = pick(near);
          f.pad = np;
          f.to.set(np.x, WY + 0.04, np.z);
          f.hop = 0;
          f.g.rotation.y = Math.atan2(np.x - o.x, np.z - o.z);
        }
        f.t = rand(5, 15);
      }
    } else {
      f.hop += dt / 0.75;
      const u = Math.min(f.hop, 1);
      o.lerpVectors(f.from, f.to, u);
      o.y += Math.sin(u * Math.PI) * 1.3;
      if (f.hop >= 1) {
        f.hop = -1;
        ripple(o.x, o.z, 0.5);
      }
    }
  });
  moths.forEach((m) => {
    const tt = t + m.ph,
      o = m.g.position;
    o.set(
      m.home.x + Math.sin(tt * 0.53) * 2.2 + Math.sin(tt * 2.3) * 0.2,
      m.home.y + Math.sin(tt * 0.91) * 0.7 + Math.sin(tt * 3.1) * 0.1,
      m.home.z + Math.cos(tt * 0.41) * 2.2 + Math.cos(tt * 1.9) * 0.2,
    );
    const dx = o.x - m.prev.x,
      dz = o.z - m.prev.z;
    if (dx * dx + dz * dz > 1e-6) m.g.rotation.y = Math.atan2(dx, dz);
    m.prev.copy(o);
    m.wings.forEach(([p, s]) => (p.rotation.z = s * (0.15 + Math.sin(tt * 14) * 0.75)));
  });
  snails.forEach((s) => {
    const o = s.g.position;
    s.yaw += Math.sin(t * 0.13 + s.ph * 9) * 0.25 * dt;
    const d = bankD(o.x, o.z);
    if (d < 1.2 || d > 24) {
      const toR = Math.atan2(rx(o.z) - o.x, 0);
      s.yaw += angWrap((d < 1.2 ? toR + Math.PI : toR) - s.yaw) * dt * 0.5;
    }
    o.x += Math.sin(s.yaw) * 0.1 * dt;
    o.z += Math.cos(s.yaw) * 0.1 * dt;
    o.y = H(o.x, o.z);
    s.g.rotation.y = s.yaw;
    const c = pal(t * 0.05 + s.ph);
    s.sm.color.setRGB(c[0] * 2, c[1] * 2, c[2] * 2);
    dpush(o.x, o.y + 0.35, o.z, c[0] * 0.35, c[1] * 0.35, c[2] * 0.35, 1);
  });
  jellies.forEach((j) => {
    const tt = t + j.ph,
      p = Math.sin(tt * 1.6);
    j.g.position.set(
      j.home.x + Math.sin(tt * 0.07) * 4,
      j.home.y + Math.sin(tt * 0.2) * 1.2 + Math.max(0, p) * 0.15,
      j.home.z + Math.cos(tt * 0.05) * 4,
    );
    j.bell.scale.set(1 + p * 0.1, 1 - p * 0.13, 1 + p * 0.1);
  });
  dflies.forEach((d) => {
    const o = d.g.position;
    if (d.t < 1) {
      d.t += dt / 0.35;
      const u = sstep(0, 1, Math.min(d.t, 1));
      o.lerpVectors(d.from, d.to, u);
    } else {
      d.hold -= dt;
      o.x += Math.sin(t * 9 + d.hold) * 0.004;
      o.y += Math.cos(t * 7) * 0.003;
      if (d.hold <= 0) {
        d.from.copy(o);
        const z = clamp(o.z + rand(-6, 6), -ZMAX + 5, ZMAX - 5);
        d.to.set(rx(z) + rand(-0.8, 0.8) * rw(z), WY + rand(0.4, 2.4), z);
        d.t = 0;
        d.hold = rand(0.6, 2.6);
        d.yaw = Math.atan2(d.to.x - o.x, d.to.z - o.z);
      }
    }
    d.g.rotation.y += angWrap(d.yaw - d.g.rotation.y) * Math.min(1, dt * 10);
    d.wings.forEach(([p, s], i) => (p.rotation.z = s * Math.sin(t * 70 + i) * 0.5));
  });
}
/** A moth's home by the glade: a bank spot, raised to the glade's height plus 2 m. */
function spotNearGlade(): THREE.Vector3 {
  const [x, z] = side(-1, rand(90, 106), rand(3, 9));
  return V(x, H(...side(-1, 90, 5)) + 2, z);
}
export function initFauna1(): void {
  // frogs on lily pads
  frogs = [];
  for (let i = 0; i < 10; i++) {
    const pd = pads[Math.floor(R() * pads.length)];
    if (!pd) break;
    const g = new T.Group();
    const col = pick(['#18c8ff', '#ff7a18', '#8a3aff', '#30ff90', '#ff3a8a']);
    const skin = new T.MeshLambertMaterial({ color: C(col), emissive: C(col).multiplyScalar(0.35) }),
      dk2 = lam('#101418');
    g.add(
      mesh(sph, skin, [0, 0.13, 0], [0.2, 0.12, 0.24]),
      mesh(sph, skin, [0, 0.17, 0.17], [0.15, 0.09, 0.12]),
    );
    [-1, 1].forEach((s) =>
      g.add(
        mesh(sph, skin, [s * 0.08, 0.25, 0.18], [0.055, 0.055, 0.055]),
        mesh(sph, glowB(3, 2.6, 0.4), [s * 0.1, 0.26, 0.21], [0.03, 0.035, 0.03]),
        mesh(sph, skin, [s * 0.17, 0.07, -0.08], [0.07, 0.06, 0.16]),
        mesh(sph, skin, [s * 0.13, 0.03, 0.13], [0.04, 0.04, 0.07]),
      ),
    );
    for (let k = 0; k < 4; k++)
      g.add(mesh(sph, dk2, [rand(-0.12, 0.12), 0.24, rand(-0.15, 0.1)], [0.035, 0.012, 0.035]));
    const sac = mesh(sph, lam('#fff0c0'), [0, 0.08, 0.26], [0.06, 0.05, 0.04]);
    g.add(sac);
    g.scale.setScalar(rand(1.8, 2.4));
    g.position.set(pd.x, WY + 0.04, pd.z);
    g.rotation.y = R() * 6.28;
    toLayer(g, 1);
    scene.add(g);
    frogs.push({
      g,
      sac,
      pad: pd,
      hop: -1,
      t: rand(4, 14),
      cr: rand(2, 8),
      from: V(),
      to: V(),
      name: at(
        [
          'Glub',
          'Pondweed',
          'Sir Ribbit',
          'Blink',
          'Pepper',
          'Mallow',
          'Croaksworth',
          'Dot',
          'Bloop',
          'Lily',
        ],
        i,
      ),
    });
  }
  // luna moths
  moths = [];
  {
    const mg = new T.PlaneGeometry(0.7, 0.7);
    mg.translate(0.35, 0, 0);
    mg.rotateX(Math.PI / 2);
    const mm = new T.MeshBasicMaterial({
      map: mothTex,
      alphaTest: 0.35,
      side: T.DoubleSide,
      color: new T.Color(1.3, 1.6, 1.3),
    });
    for (let i = 0; i < 14; i++) {
      const g = new T.Group();
      g.add(mesh(sph, glowB(1.4, 1.6, 1.3), [0, 0, 0], [0.04, 0.04, 0.16]));
      const wings = [-1, 1].map((s): Wing => {
        const p = new T.Group();
        const w = new T.Mesh(mg, mm);
        w.scale.x = s;
        p.add(w);
        g.add(p);
        return [p, s];
      });
      const home = (i < 10 && lanternSpots.length ? pick(lanternSpots) : spotNearGlade()).clone();
      home.y += rand(0.5, 2);
      g.scale.setScalar(rand(1.4, 2));
      toLayer(g, 1);
      scene.add(g);
      moths.push({ g, wings, home, ph: R() * 20, prev: home.clone() });
    }
  }
  // the code-made moths are gone (Azia, 2026-12-17: only creatures from content/creatures fly). Built first and taken
  // away after, so the world's random stream draws exactly what it did before.
  for (const m of moths.splice(0)) scene.remove(m.g);
  // glow snails
  snails = [];
  for (let i = 0; i < 16; i++) {
    const [x, z] = bankPt(1.5, 20);
    const g = new T.Group();
    const body = new T.MeshLambertMaterial({ color: C('#c8d8c0'), emissive: C('#203028') });
    g.add(
      mesh(sph, body, [0, 0.04, 0], [0.07, 0.045, 0.26]),
      mesh(sph, body, [0, 0.08, 0.2], [0.05, 0.05, 0.07]),
    );
    [-1, 1].forEach((s) =>
      g.add(
        mesh(sph, body, [s * 0.025, 0.14, 0.24], [0.008, 0.05, 0.008], [0.4, 0, -s * 0.3]),
        mesh(sph, glowB(2, 2.4, 2), [s * 0.04, 0.19, 0.27], [0.015, 0.015, 0.015]),
      ),
    );
    const sm = new T.MeshBasicMaterial({ color: new T.Color() });
    const shell = new T.Group();
    shell.position.set(0, 0.15, -0.04);
    shell.rotation.y = Math.PI / 2;
    g.add(shell);
    shell.add(
      mesh(new T.TorusGeometry(0.085, 0.055, 10, 22), sm),
      mesh(new T.TorusGeometry(0.04, 0.032, 8, 16), sm, [0, 0.01, 0.03]),
      mesh(sph, sm, [0, 0.01, 0.05], [0.03, 0.03, 0.03]),
    );
    g.scale.setScalar(rand(1.8, 2.6));
    g.position.set(x, H(x, z), z);
    toLayer(g, 1);
    scene.add(g);
    snails.push({
      g,
      sm,
      yaw: R() * 6.28,
      ph: R(),
      name: at(['Slowpoke', 'Lady Glim', 'Trundle', 'Ooze', 'Sheen'], i % 5),
    });
  }
  jellies = [];
  for (let i = 0; i < 10; i++) {
    const z = rand(-120, 125),
      j = jellyMesh(rand(1.5, 3), 0.02, scene);
    jellies.push(Object.assign(j, { home: V(rx(z) + rand(-9, 9), WY + rand(5, 13), z) }));
  }
  // dragonflies
  dflies = [];
  for (let i = 0; i < 10; i++) {
    const g = new T.Group();
    const col = pick<RGB>([
        [0.4, 2.4, 3],
        [3, 0.6, 2],
        [0.6, 3, 1],
      ]),
      bm = glowB(col[0] * 0.5, col[1] * 0.5, col[2] * 0.5);
    g.add(
      mesh(sph, bm, [0, 0, -0.18], [0.018, 0.018, 0.3]),
      mesh(sph, bm, [0, 0, 0.08], [0.04, 0.035, 0.06]),
      mesh(sph, glowB(2, 2, 2), [0, 0.01, 0.13], [0.035, 0.03, 0.03]),
    );
    const wm = wingMatF(),
      wg = new T.PlaneGeometry(0.36, 0.07);
    wg.translate(0.18, 0, 0);
    wg.rotateX(-Math.PI / 2);
    const wings: Wing[] = [];
    (
      [
        [-1, 0.05],
        [1, 0.05],
        [-1, -0.04],
        [1, -0.04],
      ] as const
    ).forEach(([s, zz]) => {
      const p = new T.Group();
      p.position.set(0, 0.02, zz);
      const w = new T.Mesh(wg, wm);
      w.scale.x = s;
      p.add(w);
      g.add(p);
      wings.push([p, s]);
    });
    g.scale.setScalar(2.2);
    const z = rand(-120, 125);
    const p = V(rx(z), WY + rand(0.5, 2), z);
    g.position.copy(p);
    toLayer(g, 1);
    scene.add(g);
    dflies.push({ g, wings, from: p.clone(), to: p.clone(), t: 1, hold: rand(0.5, 2), yaw: 0 });
  }
}
export { frogs, moths, snails, jellies, dflies };
