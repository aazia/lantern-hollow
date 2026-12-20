// The fairy folk of the glade (your size): vendors, dancers, communers, and their update.
// (Split from the single-file client in P2; behaviour unchanged.)
import { cone, glowB, lam, mesh, sph, toLayer } from '../render/materials.ts';
import { scene } from '../render/renderer.ts';
import { wingMatF } from '../render/textures.ts';
import { takeOutIfOff } from '../ui/features.ts';
import { stalls } from '../world/glade.ts';
import type * as THREE from 'three';
import { pair } from './anim.ts';
import type { Stall } from '../world/glade.ts';
import type { Pt } from '../world/terrain.ts';
import { C, COMM, DANCE, H, R, T, at, pal, pick, rand, side } from '../world/terrain.ts';

export type FaeRole = 'vendor' | 'cust' | 'dance' | 'commune';
/** One of the fairy folk (your size): a stall vendor, a customer, a dancer round the fire, or a communer. */
export interface Fae {
  g: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  legs: [THREE.Group, THREE.Group];
  arms: [THREE.Group, THREE.Group];
  /** Each wing's pivot and side (-1 left, 1 right). */
  wings: [THREE.Group, number][];
  role: FaeRole;
  name: string;
  ph: number;
  yaw: number;
  spin: number;
  dress: THREE.Color;
  state: 'idle' | 'go' | 'trade';
  wait: number;
  /** Where a customer is walking to. */
  tgt: Pt | null;
  /** Seconds in the current state. */
  st: number;
  offer: string;
  want: string;
  /** Vendors: their stall. Customers: the stall they're heading to or trading at. */
  stall?: Stall;
  tStall?: Stall | null;
  /** Dancers: angle round the fire. */
  a?: number;
  dirA?: number;
  /** Walk cycle, once it has walked. */
  phase?: number;
  last?: string;
}
type FaeExtra = Pick<Fae, 'stall' | 'a' | 'dirA'>;
let faeNames: string[], offers: string[], wants: string[], faes: Fae[];
/** A random spot in the glade. */
function gladePt(): Pt {
  return side(-1, rand(91, 106), rand(3, 11));
}
function fae(x: number, z: number, role: FaeRole, ext: FaeExtra = {}): Fae {
  const g = new T.Group();
  const skin = lam(pick(['#f2d2c0', '#c9a08a', '#8a6a5a', '#b8c8f0', '#c8b0f0', '#a8e0c8', '#f0c0d8']));
  const hc = pick(['#ff5ab0', '#6ad0ff', '#b070ff', '#ffd050', '#50f0b0', '#ff8040', '#f0f0ff']),
    hair = new T.MeshLambertMaterial({ color: C(hc), emissive: C(hc).multiplyScalar(0.25) });
  const dc = pick(['#ff70c0', '#70a0ff', '#a070ff', '#60e0b0', '#ffb050', '#e0f070']),
    dress = new T.MeshLambertMaterial({ color: C(dc), emissive: C(dc).multiplyScalar(0.25) });
  const legs = pair((s) => {
    const p = new T.Group();
    p.position.set(s * 0.05, 0.42, 0);
    p.add(mesh(sph, skin, [0, -0.21, 0], [0.032, 0.21, 0.032]));
    g.add(p);
    return p;
  });
  const body = new T.Group();
  g.add(body);
  for (let i = 0; i < 7; i++) {
    const pv = new T.Group();
    pv.rotation.y = (i / 7) * 6.283;
    pv.position.y = 0.52;
    pv.add(mesh(sph, dress, [0, -0.09, 0.08], [0.075, 0.17, 0.03], [-0.45, 0, 0]));
    body.add(pv);
  }
  body.add(mesh(sph, dress, [0, 0.66, 0], [0.085, 0.15, 0.065]));
  const head = new T.Group();
  head.position.set(0, 0.9, 0);
  body.add(head);
  head.add(
    mesh(sph, skin, undefined, [0.09, 0.1, 0.09]),
    mesh(sph, hair, [0, 0.025, -0.02], [0.1, 0.095, 0.095]),
    mesh(sph, hair, [0, -0.11, -0.06], [0.08, 0.16, 0.05]),
  );
  [-1, 1].forEach((s) => {
    head.add(
      mesh(sph, glowB(2, 2.6, 3), [s * 0.035, 0.01, 0.08], [0.014, 0.016, 0.01]),
      mesh(cone, skin, [s * 0.095, 0.02, 0], [0.02, 0.09, 0.02], [0, 0, -s * 1.1]),
    );
  });
  const cc = pal(R());
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.283;
    head.add(
      mesh(
        sph,
        glowB(cc[0] * 3, cc[1] * 3, cc[2] * 3),
        [Math.cos(a) * 0.09, 0.08, Math.sin(a) * 0.09],
        [0.018, 0.018, 0.018],
      ),
    );
  }
  const arms = pair((s) => {
    const p = new T.Group();
    p.position.set(s * 0.1, 0.77, 0);
    p.rotation.z = s * 0.15;
    p.add(mesh(sph, skin, [0, -0.14, 0], [0.025, 0.14, 0.025]));
    body.add(p);
    return p;
  });
  const wm = wingMatF(),
    wg = new T.PlaneGeometry(0.5, 0.75);
  wg.translate(0.25, 0.15, 0);
  const wings: [THREE.Group, number][] = [];
  [-1, 1].forEach((s) =>
    (
      [
        [1, 0.35],
        [0.65, -0.6],
      ] as const
    ).forEach(([k, tilt]) => {
      const p = new T.Group();
      p.position.set(0, 0.72, -0.06);
      const w = new T.Mesh(wg, wm);
      w.scale.set(s * k, k, 1);
      w.rotation.z = s * tilt;
      p.add(w);
      body.add(p);
      wings.push([p, s]);
    }),
  );
  g.scale.setScalar(rand(0.95, 1.1));
  g.position.set(x, H(x, z), z);
  toLayer(g, 1);
  scene.add(g);
  const f: Fae = {
    g,
    body,
    head,
    legs,
    arms,
    wings,
    role,
    name: at(faeNames, faes.length % faeNames.length),
    ph: R() * 6,
    yaw: 0,
    spin: 0,
    dress: C(dc),
    state: 'idle',
    wait: rand(0, 4),
    tgt: null,
    st: 0,
    offer: '',
    want: '',
    ...ext,
  };
  f.offer = pick(offers);
  f.want = pick(wants);
  faes.push(f);
  return f;
}
export function initFae1(): void {
  // fairy folk, your size
  faeNames = [
    'Aelin',
    'Mira',
    'Oriel',
    'Peregrin',
    'Saffi',
    'Tamsin',
    'Iolo',
    'Vesper',
    'Wren',
    'Zephyrine',
    'Calla',
    'Rowan',
    'Nimue',
    'Faolan',
    'Elowen',
    'Lirael',
    'Corin',
    'Isla',
    'Bryony',
    'Thane',
  ];
  offers = [
    'a jar of moonlight',
    'three dewdrops',
    'a moth-wing scarf',
    'a firefly lantern',
    'a pocket of starseed',
    'a singing pebble',
    'a thimble of honey',
  ];
  wants = [
    'glow-honey',
    'a spore loaf',
    'a river pearl',
    'a beetle-shell cup',
    'dream tea',
    'a bottled breeze',
    'a spider-silk ribbon',
  ];
  faes = [];
  stalls.forEach((s) => {
    const v = fae(s.vp.x, s.vp.z, 'vendor', { stall: s });
    v.yaw = Math.PI / 2;
    s.vendor = v;
  });
  for (let i = 0; i < 5; i++) {
    const [x, z] = side(-1, rand(93, 103), rand(4, 10));
    fae(x, z, 'cust');
  }
  for (let i = 0; i < 7; i++) fae(DANCE[0], DANCE[1], 'dance', { a: (i / 7) * 6.283, dirA: 1 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * 6.283,
      x = COMM[0] + Math.cos(a) * 1.25,
      z = COMM[1] + Math.sin(a) * 1.25;
    const f = fae(x, z, 'commune');
    f.yaw = Math.atan2(COMM[0] - x, COMM[1] - z);
  }
}
/** The stall vendors, and the customers who walk up to them, leave the glade when the server says they're off. The
 *  dancers and communers stay. */
export function dropGladeVendors(): void {
  for (const f of takeOutIfOff('gladeVendors', faes, (f) => f.role === 'vendor' || f.role === 'cust')) {
    f.g.parent?.remove(f.g);
    if (f.stall) f.stall.vendor = undefined;
  }
}
export { offers, wants, faes, gladePt };
