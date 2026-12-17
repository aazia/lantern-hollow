// Goblins: the goblin model, the lantern carriers and the village goblins at work.
// (Split from the single-file client in P2; behaviour unchanged.)
import type * as THREE from 'three';
import { pair, type Walker } from './anim.ts';
import { anchors, cone, cyl, glowB, lam, limb, mesh, sph, toLayer } from '../render/materials.ts';
import { scene } from '../render/renderer.ts';
import { wood } from '../world/glade.ts';
import { C, H, PLAZA, R, T, V, bankPt, edgeD, pick, rand, rw, rx, side } from '../world/terrain.ts';
import { CAVES, mouthToWorld, plinthOf } from '../sim/caves.ts';
import { houses } from '../world/village.ts';

/** What a working goblin does in place (village); kids run in circles. */
export type GoblinAct = 'fish' | 'wash' | 'stir' | 'hammer' | 'chat' | 'doze' | 'kid';
/** A fisher's rod, line, float and bite timer (d0: what it was doing before the last bite). */
export interface FisherGear {
  bob: THREE.Mesh;
  line: THREE.Line;
  bite: number;
  tip: THREE.Vector3;
  d0?: string;
}
export interface GoblinOpts {
  lantern?: number | boolean;
  sack?: number | boolean;
  tool?: 'hammer' | 'spoon' | 'cloth';
  small?: number;
  doing?: string;
  yaw?: number;
  lead?: Goblin;
  side?: number;
  dir?: number;
  act?: GoblinAct;
  route?: THREE.Vector3[];
  /** For each route stop, the cave it is the door of (the goblin goes in there for a while), or undefined. */
  caves?: (CaveVisit | undefined)[];
  layer?: number;
  ext?: FisherGear;
}
export interface Goblin extends Walker {
  g: THREE.Group;
  lantern: THREE.Group | null;
  tool: THREE.Object3D | null;
  name: string;
  doing: string;
  speed: number;
  tgt: THREE.Vector3 | null;
  wait: number;
  lead: Goblin | undefined;
  side: number | undefined;
  dir: number;
  lp: THREE.Vector3;
  h: number;
  sc: number;
  act: GoblinAct | undefined;
  route: THREE.Vector3[] | undefined;
  caves: (CaveVisit | undefined)[] | undefined;
  /** A visit to a cave in progress: climbing in, home in the dark, or coming back out. */
  visit: { stage: 'in' | 'home' | 'out'; cave: CaveVisit; left: number } | null;
  ri: number;
  home: THREE.Vector3;
  /** Fishers only. */
  ext: FisherGear | null;
  /** Kids: angle round the plaza. Wanderers: seconds spent on the current target. */
  ka?: number;
  tt?: number;
}

/** A cave mouth as a goblin sees it: its door (the route stop) and a point in the dark just past the threshold. */
export interface CaveVisit {
  door: THREE.Vector3;
  inside: THREE.Vector3;
}

let gNames: string[], gDo: string[], goblins: Goblin[], fishers: Goblin[];
function goblin(x: number, z: number, opts: GoblinOpts): Goblin {
  const g = new T.Group(),
    skin = lam(pick(['#5d8a3a', '#6f9a48', '#4c7a52', '#7a8a3a', '#5a7a6a'])),
    cloth = lam(pick(['#5a3a22', '#3d2f4a', '#6a2f2a', '#2f4a3a', '#4a2a5a'])),
    dark = lam('#2a1c14');
  const legs = pair((s) => {
    const p = new T.Group();
    p.position.set(s * 0.08, 0.32, 0);
    p.add(
      mesh(sph, dark, [0, -0.16, 0], [0.05, 0.17, 0.05]),
      mesh(sph, dark, [0, -0.31, 0.04], [0.06, 0.035, 0.09]),
    );
    g.add(p);
    return p;
  });
  const body = new T.Group();
  g.add(body);
  body.add(
    mesh(sph, cloth, [0, 0.5, 0], [0.2, 0.24, 0.17]),
    mesh(sph, dark, [0, 0.4, 0], [0.205, 0.035, 0.175]),
  );
  const head = new T.Group();
  head.position.set(0, 0.78, 0);
  body.add(head);
  head.add(
    mesh(sph, skin, undefined, [0.15, 0.14, 0.15]),
    mesh(cone, skin, [0, -0.015, 0.16], [0.035, 0.13, 0.035], [Math.PI / 2.2, 0, 0]),
  );
  [-1, 1].forEach((s) => {
    head.add(
      mesh(
        cone,
        skin,
        [s * 0.19, 0.04, -0.02],
        [0.05, 0.28, 0.035],
        [0, s * 0.35, -s * (Math.PI / 2 - 0.35)],
      ),
      mesh(sph, glowB(3.2, 2.4, 0.4), [s * 0.06, 0.035, 0.125], [0.026, 0.026, 0.02]),
    );
  });
  head.add(mesh(sph, dark, [0, -0.06, 0.13], [0.05, 0.012, 0.02]));
  if (R() < 0.6) head.add(mesh(cone, cloth, [0, 0.15, -0.02], [0.15, 0.3, 0.15], [-0.3, 0, rand(-0.3, 0.3)]));
  const arms = pair((s) => {
    const p = new T.Group();
    p.position.set(s * 0.19, 0.62, 0);
    p.rotation.z = s * 0.25;
    p.add(mesh(sph, skin, [0, -0.14, 0], [0.04, 0.15, 0.04]));
    body.add(p);
    return p;
  });
  const [, arm1] = arms;
  let lantern: THREE.Group | null = null;
  if (opts.lantern) {
    lantern = new T.Group();
    lantern.position.set(0, -0.3, 0.06);
    arm1.add(lantern);
    lantern.add(
      mesh(sph, dark, [0, 0, 0], [0.012, 0.08, 0.012]),
      mesh(sph, glowB(4, 2, 0.6), [0, -0.1, 0], [0.05, 0.06, 0.05]),
    );
  }
  if (opts.sack) body.add(mesh(sph, lam('#8a6a3a'), [0, 0.58, -0.2], [0.17, 0.2, 0.14]));
  let tool: THREE.Object3D | null = null;
  if (opts.tool === 'hammer') {
    tool = new T.Group();
    tool.position.set(0, -0.28, 0);
    arm1.add(tool);
    tool.add(
      mesh(cyl, wood, [0, 0, 0.1], [0.015, 0.22, 0.015], [Math.PI / 2, 0, 0]),
      mesh(cyl, lam('#6a6a7a'), [0, 0, 0.22], [0.04, 0.1, 0.04]),
    );
  }
  if (opts.tool === 'spoon') {
    tool = new T.Group();
    tool.position.set(0, -0.28, 0);
    arm1.add(tool);
    tool.add(mesh(cyl, wood, [0, -0.2, 0], [0.015, 0.45, 0.015]));
  }
  if (opts.tool === 'cloth') {
    tool = mesh(
      new T.PlaneGeometry(0.2, 0.2),
      new T.MeshLambertMaterial({ color: C(pick(['#c04080', '#40a0c0', '#d0c040'])), side: T.DoubleSide }),
      [0, -0.3, 0.05],
    );
    arm1.add(tool);
  }
  const sc = opts.small ? rand(0.55, 0.65) : rand(0.85, 1.1);
  g.scale.setScalar(sc);
  g.position.set(x, H(x, z), z);
  scene.add(g);
  const gb: Goblin = {
    g,
    body,
    head,
    legs,
    arms,
    lantern,
    tool,
    name: gNames[goblins.length % gNames.length] as string,
    doing: opts.doing || pick(gDo),
    speed: rand(0.9, 1.3) * (opts.small ? 1.6 : 1),
    phase: R() * 6,
    yaw: opts.yaw || 0,
    tgt: null,
    wait: 0,
    lead: opts.lead,
    side: opts.side,
    dir: opts.dir || 0,
    lp: new T.Vector3(),
    h: 0.85 * sc,
    sc,
    act: opts.act,
    route: opts.route,
    caves: opts.caves,
    visit: null,
    ri: 0,
    home: V(x, 0, z),
    ext: opts.ext ?? null,
  };
  if (lantern) anchors.push({ p: gb.lp, r: 7, i: 1.6, c: C('#ffb060'), dyn: 1 });
  if (opts.layer) toLayer(g, 1);
  goblins.push(gb);
  return gb;
}
function fisher(z: number, s: number, doing?: string): Goblin {
  const d = edgeD(z, s) + 0.15,
    [x] = side(s, z, d);
  const b = goblin(x, z, {
    act: 'fish',
    yaw: s > 0 ? -Math.PI / 2 : Math.PI / 2,
    layer: 1,
    doing: doing || 'fishing for glowfish',
  });
  const rod = new T.Mesh(limb(V(0.17, 0.45, 0.12), V(0.25, 1.25, 1.7), 0.018, 0.008, 4, 1), wood);
  b.body.add(rod);
  const bob = mesh(sph, glowB(3, 0.6, 0.5), undefined, [0.05, 0.05, 0.05]);
  scene.add(bob);
  const line = new T.Line(
    new T.BufferGeometry().setFromPoints([V(), V()]),
    new T.LineBasicMaterial({ color: C('#c8d8e8') }),
  );
  line.frustumCulled = false;
  scene.add(line);
  b.ext = { bob, line, bite: rand(8, 25), tip: V(0.25, 1.25, 1.7) };
  fishers.push(b);
  return b;
}
export function initGoblins1(): void {
  // goblins
  gNames = [
    'Mossbottom',
    'Pikk',
    'Grumbleroot',
    'Nettle',
    'Skarn',
    'Old Burl',
    'Tansy',
    'Wort',
    'Fizzwick',
    'Knobble',
    'Snig',
    'Bramm',
    'Gubbin',
    'Moldy Pell',
    'Hob',
    'Tick',
    'Rimble',
    'Dross',
    'Wenna',
    'Crumb',
    'Pobble',
    'Skrit',
    'Yarrow',
    'Muckle',
    'Fen',
    'Grub',
    'Lumpkin',
    'Sorrow-Sam',
    'Nib',
    'Toadie',
    'Quill',
    'Bodge',
    'Pimm',
    'Gorse',
  ];
  gDo = [
    'carrying a lantern downstream',
    'hauling a sack of spores',
    'looking for something shiny',
    'humming to itself',
    'on patrol',
    'following the others',
    'collecting snail shells',
    'counting pebbles',
  ];
  goblins = [];
  {
    const z0 = 110,
      s = -1;
    const lead = goblin(rx(z0) + s * (rw(z0) + 5), z0, {
      lantern: 1,
      side: s,
      dir: -1,
      doing: 'leading the lantern walk downstream',
    });
    goblin(lead.g.position.x - 0.6, z0 + 1.4, { lead, sack: 1, side: s, doing: 'following the lantern' });
    goblin(lead.g.position.x + 0.4, z0 + 2.8, { lead, lantern: 1, side: s, doing: 'following the lantern' });
    const z1 = 40,
      l2 = goblin(rx(z1) + (rw(z1) + 6), z1, {
        lantern: 1,
        side: 1,
        dir: 1,
        doing: 'leading the lantern walk upstream',
      });
    goblin(l2.g.position.x + 0.5, z1 - 1.4, { lead: l2, sack: 1, side: 1 });
    goblin(l2.g.position.x - 0.3, z1 - 2.8, { lead: l2, side: 1 });
    for (let i = 0; i < 12; i++) {
      const [x, z, sd] = bankPt(3, 16, i < 2 ? rand(112, 124) : undefined);
      goblin(x, z, { lantern: R() < 0.5, sack: R() < 0.4, side: sd });
    }
  }
  // village goblins at work
  fishers = [];
  fisher(61.5, 1);
  fisher(68.2, 1);
  fisher(77.6, 1, 'waiting for a bite');
  fisher(-20, -1, 'fishing alone, very patiently');
  fisher(30, 1, 'fishing and telling fibs about the big one');
  fisher(-70, -1);
  {
    const wd = edgeD(73.8, 1) + 0.1,
      [wx] = side(1, 73.8, wd);
    goblin(wx, 73.8, {
      act: 'wash',
      tool: 'cloth',
      yaw: -Math.PI / 2,
      layer: 1,
      doing: 'washing socks in the river',
    });
    const wd2 = edgeD(75.2, 1) + 0.1,
      [wx2] = side(1, 75.2, wd2);
    goblin(wx2, 75.2, {
      act: 'wash',
      tool: 'cloth',
      yaw: -Math.PI / 2,
      layer: 1,
      doing: 'scrubbing a tablecloth',
    });
    const [px, pz] = PLAZA;
    goblin(px + 0.75, pz, {
      act: 'stir',
      tool: 'spoon',
      yaw: -Math.PI / 2,
      layer: 1,
      doing: 'stirring a bubbling mushroom stew',
    });
    const [wx3, wz3] = side(1, 67.2, 7.4);
    goblin(wx3, wz3 + 0.6, {
      act: 'hammer',
      tool: 'hammer',
      yaw: Math.PI,
      layer: 1,
      doing: 'mending a fence post',
    });
    const [cx, cz] = side(1, 68.8, 5.2);
    goblin(cx, cz, { act: 'chat', yaw: 0, layer: 1, doing: 'gossiping about the fairies' });
    goblin(cx, cz + 1, { act: 'chat', yaw: Math.PI, layer: 1, doing: 'arguing about the price of spores' });
    const [lx, lz] = side(1, 71.8, 6.6);
    goblin(lx, lz, { act: 'doze', yaw: -2.3, layer: 1, doing: 'dozing after supper' });
    for (let i = 0; i < 3; i++)
      goblin(PLAZA[0] + 1.5, PLAZA[1] + i, {
        act: 'kid',
        small: 1,
        layer: 1,
        doing: pick(['playing tag', 'chasing the others', 'shrieking happily']),
      });
    // two goblins go round the caves and the plaza (the goblins live in caves: src/world/caves.ts), each stepping
    // into the dark at a mouth for a while
    const cave = (i: number): CaveVisit | undefined => {
      const m = CAVES.mouths[i],
        h = houses[i];
      if (!m || !h) return undefined;
      const p = mouthToWorld(m, 0, -0.9);
      return { door: h.door, inside: V(p.x, plinthOf(m).floor, p.z) };
    };
    const [c0, c1, c2] = [0, 1, 2].map(cave);
    if (!c0 || !c1 || !c2) throw new Error('the village needs three cave mouths');
    const pa = V(PLAZA[0] + 2.5, 0, PLAZA[1] - 3),
      pb = V(PLAZA[0] + 3, 0, PLAZA[1] + 2.5);
    const stops = [c0.door, pa, c1.door, pb, c2.door],
      visits = [c0, undefined, c1, undefined, c2];
    goblin(c0.door.x, c0.door.z, {
      sack: 1,
      route: stops,
      caves: visits,
      layer: 1,
      doing: 'carrying spores between the caves',
    });
    goblin(pb.x, pb.z, {
      sack: 1,
      route: stops.slice().reverse(),
      caves: visits.slice().reverse(),
      layer: 1,
      doing: 'delivering stew bowls',
    });
  }
}
export { goblins };
