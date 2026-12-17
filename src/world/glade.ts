// The fairy glade: market stalls, bonfire and the communing orb.
// (Split from the single-file client in P2; behaviour unchanged.)
import type * as THREE from 'three';
import {
  anchors,
  colliders,
  colorize,
  cyl,
  glowB,
  glowPts,
  lam,
  limb,
  merge,
  mesh,
  sph,
} from '../render/materials.ts';
import { scene, uT } from '../render/renderer.ts';
import { orbMat } from '../render/textures.ts';
import { amanitaMat, capMats } from './mushrooms.ts';
import type { Fae } from '../npc/fae.ts';
import { ACC, C, COMM, DANCE, H, R, STALLS, T, V, pal, pick, rand } from './terrain.ts';
import type { RGB } from './terrain.ts';
import { btc } from './trees.ts';

type Glow = THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
/** A market stall: where it stands, where its vendor and a customer stand, the two tokens they swap. */
export interface Stall {
  x: number;
  z: number;
  vp: THREE.Vector3;
  cp: THREE.Vector3;
  /** The customer trading here now, if any. */
  busy: Fae | null;
  tok: [Glow, Glow];
  goods: string | undefined;
  vendor?: Fae;
  /** The procedural stall itself (src/world/landmarks.ts hides stall 0 under Astra's model). */
  g: THREE.Group;
  /** Its lantern's light position (an anchor's own vector: moving it moves the light). */
  lamp: THREE.Vector3;
  /** Its glow points: glowPts[glow[0] .. glow[1]), the jars then the lantern. */
  glow: [number, number];
}
let wood: THREE.MeshLambertMaterial,
  wood2: THREE.MeshLambertMaterial,
  goods: string[],
  stalls: Stall[],
  fireC: THREE.Color,
  fireP: THREE.Vector3,
  orbC: THREE.Color,
  orb: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>,
  /** The dance fire's ring of leaning logs and stones (hidden under Astra's hearth by src/world/landmarks.ts). */
  fireRing: THREE.Mesh;
export function initGlade1(): void {
  // fairy glade: market stalls, bonfire, communing orb
  wood = lam('#5a4030');
  wood2 = lam('#3a2a20');
  goods = [
    'glow-jars and bottled moonlight',
    'spore bread and dew honey',
    'river pearls and beetle-shell cups',
  ];
  stalls = STALLS.map(([x, z], si) => {
    const y = H(x, z);
    const g = new T.Group();
    g.position.set(x, y, z);
    g.rotation.y = Math.PI / 2;
    scene.add(g);
    (
      [
        [-0.8, -0.55],
        [0.8, -0.55],
        [-0.8, 0.55],
        [0.8, 0.55],
      ] as const
    ).forEach(([px, pz]) => g.add(mesh(cyl, wood, [px, 0.85, pz], [0.035, 1.7, 0.035])));
    const cap = new T.Mesh(
      new T.SphereGeometry(1, 28, 8, 0, 6.29, 0, Math.PI / 2),
      si ? amanitaMat : pick(capMats),
    );
    cap.position.y = 1.65;
    cap.scale.set(1.35, 0.5, 1.1);
    g.add(cap);
    g.add(
      mesh(cyl, wood, [0, 0.55, 0.12], [0.9, 0.06, 0.42]),
      mesh(cyl, wood2, [0, 0.27, 0.12], [0.25, 0.54, 0.25]),
    );
    const jars: [THREE.Mesh, RGB][] = [];
    for (let i = 0; i < 5; i++) {
      const c = pick<RGB>([
        [0.5, 2.4, 3],
        [3, 1, 2.4],
        [3, 2.4, 0.6],
        [1.2, 3, 1.2],
        [2.4, 0.8, 3],
      ]);
      const j = mesh(
        cyl,
        glowB(c[0] * 0.7, c[1] * 0.7, c[2] * 0.7),
        [-0.62 + i * 0.31, 0.67, 0.25 + rand(-0.1, 0.1)],
        [0.06, 0.18, 0.06],
      );
      g.add(j);
      jars.push([j, c]);
    }
    for (let i = 0; i < 7; i++)
      g.add(
        mesh(
          sph,
          lam(pick(['#a01040', '#5a1a8a', '#e05a20'])),
          [rand(-0.6, 0.6), 0.64, rand(-0.05, 0.05)],
          [0.05, 0.05, 0.05],
        ),
      );
    for (let i = 0; i < 3; i++)
      g.add(
        mesh(
          new T.OctahedronGeometry(1),
          new T.MeshStandardMaterial({ color: C('#a0e8ff'), emissive: C('#3080c0'), roughness: 0.2 }),
          [rand(-0.6, 0.6), 0.72, -0.1],
          [0.06, 0.12, 0.06],
          [0, R() * 3, 0],
        ),
      );
    const lan = mesh(sph, glowB(3.5, 1.8, 0.6), [0, 1.4, 0.5], [0.07, 0.09, 0.07]);
    g.add(lan);
    g.updateMatrixWorld(true);
    const glow0 = glowPts.length;
    jars.forEach(([j, c]) => {
      const p = j.getWorldPosition(V());
      glowPts.push([p.x, p.y, p.z, c[0] * 0.18, c[1] * 0.18, c[2] * 0.18, 0.7]);
    });
    const lp = lan.getWorldPosition(V());
    glowPts.push([lp.x, lp.y, lp.z, 1.2, 0.6, 0.2, 1.4]);
    anchors.push({ p: lp, r: 6, i: 2, c: C('#ffb070') });
    colliders.push([x, z, 1.05]);
    const token = (): Glow => {
      const m = mesh(sph, glowB(3, 2.2, 3), undefined, [0.045, 0.045, 0.045]);
      m.visible = false;
      scene.add(m);
      return m;
    };
    const tok: [Glow, Glow] = [token(), token()];
    return {
      x,
      z,
      vp: g.localToWorld(V(0, 0, -0.78)),
      cp: g.localToWorld(V(0, 0, 1.2)),
      busy: null,
      tok,
      goods: goods[si],
      g,
      lamp: lp,
      glow: [glow0, glow0 + 6],
    };
  });
  fireC = new T.Color(1, 0.6, 0.2);
  fireP = V(DANCE[0], H(...DANCE) + 0.5, DANCE[1]);
  {
    const lg = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 6.283;
      lg.push(
        colorize(
          limb(
            V(DANCE[0] + Math.cos(a) * 0.55, fireP.y - 0.5, DANCE[1] + Math.sin(a) * 0.55),
            V(DANCE[0], fireP.y + 0.3, DANCE[1]),
            0.07,
            0.04,
            6,
            1,
          ),
          () => btc.copy(C('#3a2618')),
        ),
      );
    }
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.283;
      lg.push(
        colorize(
          new T.IcosahedronGeometry(0.13, 1).translate(
            DANCE[0] + Math.cos(a) * 0.7,
            fireP.y - 0.45,
            DANCE[1] + Math.sin(a) * 0.7,
          ),
          () => btc.copy(C('#4a4a5a')),
        ),
      );
    }
    fireRing = new T.Mesh(merge(lg), new T.MeshLambertMaterial({ vertexColors: true }));
    scene.add(fireRing);
    anchors.push({ p: fireP, r: 14, i: 3.4, c: fireC });
    colliders.push([DANCE[0], DANCE[1], 0.8]);
  }
  orbC = new T.Color();
  orb = new T.Mesh(new T.SphereGeometry(0.32, 24, 16), orbMat());
  orb.position.set(COMM[0], H(...COMM) + 1, COMM[1]);
  scene.add(orb);
  anchors.push({ p: orb.position, r: 9, i: 2.4, c: orbC });
  {
    const y = H(...COMM);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.283;
      const c = pal(i / 9);
      scene.add(
        mesh(
          sph,
          glowB(c[0] * 1.5, c[1] * 1.5, c[2] * 1.5),
          [COMM[0] + Math.cos(a) * 0.6, y + 0.05, COMM[1] + Math.sin(a) * 0.6],
          [0.06, 0.04, 0.06],
        ),
      );
    }
    const col = new T.Mesh(
      new T.CylinderGeometry(0.22, 0.3, 14, 20, 1, true).translate(0, 7, 0),
      new T.ShaderMaterial({
        uniforms: { uT },
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        side: T.DoubleSide,
        vertexShader: `varying vec2 vU;varying vec3 vN,vW;void main(){vU=uv;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
        fragmentShader: `uniform float uT;varying vec2 vU;varying vec3 vN,vW;${ACC}void main(){vec3 v=normalize(cameraPosition-vW);float a=pow(abs(dot(v,vN)),2.)*(1.-vU.y)*(.6+.4*sin(vU.y*30.-uT*3.));vec3 c=acc(vU.y*2.-uT*.1);gl_FragColor=vec4(c*a*.35,1.);}`,
      }),
    );
    col.position.set(COMM[0], y, COMM[1]);
    col.layers.set(1);
    scene.add(col);
  }
}
export { wood, wood2, stalls, fireC, fireP, orbC, orb, fireRing };
