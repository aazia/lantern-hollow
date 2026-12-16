// The water world under the river (the reef).
// (Split from the single-file client in P2; behaviour unchanged.)
import type * as THREE from 'three';
import { painted, paleTips, type PaintedOptions } from '../art/painted.js';
import { clicks, panOf, soundOn } from '../audio/audio.ts';
import { tV2 } from '../npc/anim.ts';
import {
  colorize,
  ctex,
  dummy,
  type GlowPt,
  type InstItem,
  glowB,
  inst,
  lam,
  limb,
  merge,
  mesh,
  sph,
  sway,
} from '../render/materials.ts';
import { LI, camera, uT } from '../render/renderer.ts';
import { jellyMesh, type JellyBody } from './fauna.ts';
import { REEF } from './models.ts';
import { glowAttrs, glowGeo, glowMat, points, shaftMat } from './particles.ts';
import { dolphinMesh } from './riverLife.ts';
import { C, R, T, V, at, clamp, fbm, pick, rand, sstep, type Pt, type RGB } from './terrain.ts';
import { G, type ReefMound, type ReefWorld, type Tag, type TagLook } from '../state.ts';

/** One fish in a school: offset in the school, dodge offset, phase, and (clownfish) its anemone. */
interface Fish {
  o: THREE.Vector3;
  d: THREE.Vector3;
  ph: number;
  home: THREE.Vector3 | null;
}
/** A school of fish swimming a slow loop (one instanced mesh). */
interface School {
  m: THREE.InstancedMesh;
  fish: Fish[];
  name: string;
  sc: number;
  cen: THREE.Vector3;
  vel: THREE.Vector3;
  A: number;
  B: number;
  w: number;
  ph: number;
  h: number;
}
/** A rising bubble: where it is, the vent it comes from, its speed and wobble phase. */
interface Bubble {
  p: THREE.Vector3;
  v: THREE.Vector3;
  s: number;
  w: number;
}

let SURF: number, caustGL: string;
function uwM(x: number, z: number): number {
  let m = 0;
  for (const [cx, cz, r, h] of G.REEFM) {
    const d2 = ((x - cx) ** 2 + (z - cz) ** 2) / (r * r);
    if (d2 < 4) m += h * Math.exp(-d2 * 2.2);
  }
  return m ? m * (0.7 + 0.6 * fbm(x * 0.18 + 5, z * 0.18)) : 0;
}
/** Height of the reef world's floor at (x, z). */
export function uwH(x: number, z: number): number {
  let h = fbm(x * 0.03 + 3, z * 0.03) * 6 + fbm(x * 0.12, z * 0.12) * 1.5 - 2 + uwM(x, z);
  const r = Math.hypot(x, z);
  h += Math.pow(Math.max(0, r - 85), 1.2) * 0.45;
  return h;
}
/** Add moving caustic light to a material (key: its shader-cache name, str: strength). */
function caustify<M extends THREE.Material>(mat: M, key: string, str: number): M {
  mat.customProgramCacheKey = () => 'cau' + key;
  mat.onBeforeCompile = (s) => {
    s.uniforms.uT = uT;
    s.vertexShader =
      'varying vec3 vWp;\n' +
      s.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
 vec4 cw=vec4(transformed,1.);
 #ifdef USE_INSTANCING
 cw=instanceMatrix*cw;
 #endif
 vWp=(modelMatrix*cw).xyz;`,
      );
    s.fragmentShader =
      'uniform float uT;varying vec3 vWp;\n' +
      caustGL +
      s.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
 totalEmissiveRadiance+=vec3(.45,.85,1.)*caust(vWp.xz*.22+vWp.y*.04,uT*.5)*${str}*smoothstep(${SURF}.,0.,vWp.y);`,
      );
  };
  return mat;
}
export function buildUW(): ReefWorld {
  const S = new T.Scene(),
    FC = C('#043852');
  S.fog = new T.FogExp2(FC, REEF ? 0.024 : 0.03);
  S.background = FC.clone();
  S.add(new T.HemisphereLight(C('#6fc8ff'), C('#1a0c34'), 0.6 * LI));
  const sun = new T.DirectionalLight(C('#a8e8ff'), 0.7 * LI);
  sun.position.set(-10, 60, -30);
  S.add(sun);
  const tc = new T.Color(),
    tc2 = new T.Color();
  const tags: [THREE.Vector3, Tag, number][] = [];
  const reefs: Pt[] = [];
  for (let i = 0; i < 18; i++) {
    if (i < 4) reefs.push([rand(-16, 16), rand(22, 50)]);
    else {
      const a = R() * 6.28,
        r = 10 + Math.sqrt(R()) * 65;
      reefs.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
  }
  G.REEFM = REEF
    ? reefs.map(([x, z], i): ReefMound => [x, z, rand(9, 14), i < 4 ? rand(2, 3) : rand(2.5, 4.5)])
    : [];
  // sea floor
  {
    const fg = new T.PlaneGeometry(260, 260, 170, 170);
    fg.rotateX(-Math.PI / 2);
    const p = fg.getAttribute('position'),
      col = [];
    const sand = C(REEF ? '#857468' : '#c8b088'),
      sand2 = C('#7a6a9a'),
      alg = C('#2a8a6a'),
      dkc = C('#3a3050'),
      rk = C('#3a3658'),
      rk2 = C('#6a3a6a');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i),
        y = uwH(x, z);
      p.setY(i, y);
      tc.copy(sand)
        .lerp(sand2, fbm(x * 0.05 + 9, z * 0.05))
        .lerp(alg, sstep(0.55, 0.75, fbm(x * 0.08 - 4, z * 0.08 + 2)) * 0.8)
        .lerp(dkc, sstep(85, 105, Math.hypot(x, z)));
      if (REEF) {
        const m = uwM(x, z);
        tc.lerp(tc2.copy(rk).lerp(rk2, sstep(0.45, 0.7, fbm(x * 0.3, z * 0.3 + 7))), sstep(0.4, 1.6, m));
      }
      const n = 0.45 + 0.4 * fbm(x * 0.6, z * 0.6);
      col.push(tc.r * n, tc.g * n, tc.b * n);
    }
    fg.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    fg.computeVertexNormals();
    S.add(
      new T.Mesh(fg, caustify(new T.MeshLambertMaterial({ vertexColors: true }), 'floor', REEF ? 0.15 : 0.4)),
    );
  }
  // the surface from below
  {
    const m = new T.Mesh(
      new T.PlaneGeometry(700, 700).rotateX(Math.PI / 2),
      new T.ShaderMaterial({
        uniforms: { uT, fc: { value: FC } },
        side: T.DoubleSide,
        vertexShader: `varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
        fragmentShader: `uniform float uT;uniform vec3 fc;varying vec3 vW;float h2(vec2 i){return fract(sin(dot(i,vec2(127.1,311.7)))*43758.5453);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
  void main(){vec3 d=vW-cameraPosition;float L=length(d);vec3 v=d/L;float win=smoothstep(.62,.9,v.y);float w=n2(vW.xz*.15+uT*.2)*n2(vW.xz*.23-uT*.17);
  vec3 c=mix(fc*1.4,vec3(.35,.7,.95)*1.3,win)+vec3(.5,.85,1.)*pow(w,3.)*1.4*(.3+win);c+=(.5+.5*cos(6.283*(vec3(0.,.33,.67)+n2(vW.xz*.05)+uT*.02)))*.08*win;
  gl_FragColor=vec4(mix(fc,c,exp(-L*.012)),1.);}`,
      }),
    );
    m.position.y = SURF;
    S.add(m);
  }
  // god rays
  {
    const sm = shaftMat.clone();
    const uK = sm.uniforms.uK;
    if (!uK) throw new Error('the light-shaft shader has no uK');
    uK.value = 0.07;
    const q = new T.Quaternion().setFromUnitVectors(V(0, -1, 0), V(0.15, -1, 0.1).normalize());
    for (let i = 0; i < 12; i++) {
      const g = new T.CylinderGeometry(rand(1.5, 4), rand(3, 7), 40, 20, 1, true);
      g.translate(0, -20, 0);
      g.rotateX(Math.PI);
      const s = new T.Mesh(g, sm);
      s.position.set(rand(-60, 60), SURF, rand(-60, 60));
      s.quaternion.copy(q);
      S.add(s);
    }
  }
  // reefs
  const clowns: THREE.Vector3[] = [],
    cg: THREE.BufferGeometry[] = [],
    tips: GlowPt[] = [],
    tubes: InstItem[] = [],
    fans: InstItem[] = [],
    anBase: InstItem[] = [],
    anTen: InstItem[] = [],
    kelp: InstItem[] = [],
    grass: InstItem[] = [],
    stars: InstItem[] = [],
    clams: THREE.Vector3[] = [];
  const palet = (
    [
      ['#ff5a8a', '#ffd0e0'],
      ['#ff8a2a', '#ffe080'],
      ['#9a4aff', '#e8b8ff'],
      ['#2ad0c0', '#c0fff0'],
      ['#ffd23a', '#fff4b0'],
      ['#ff3a5a', '#ffb0c0'],
      ['#4a8aff', '#c0e0ff'],
    ] as const
  ).map(([a, b]): [THREE.Color, THREE.Color] => [C(a), C(b)]);
  function branch(x: number, z: number, s: number): void {
    const pc = pick(palet),
      y0 = uwH(x, z) - 0.2;
    const br = (a: THREE.Vector3, dir: THREE.Vector3, len: number, r: number, d: number): void => {
      const b = a.clone().addScaledVector(dir, len);
      cg.push(
        colorize(limb(a, b, r, r * 0.72, 5, 1), (X, Y) =>
          tc.copy(pc[0]).lerp(pc[1], sstep(y0, y0 + s * 1.8, Y) * 0.55),
        ),
      );
      if (d > 0) {
        const n = d > 2 ? 2 : R() < 0.5 ? 2 : 3;
        for (let i = 0; i < n; i++)
          br(
            b,
            dir
              .clone()
              .add(V(rand(-0.75, 0.75), rand(0.1, 0.6), rand(-0.75, 0.75)))
              .normalize(),
            len * rand(0.65, 0.85),
            r * 0.72,
            d - 1,
          );
      } else tips.push([b.x, b.y, b.z, pc[1].r * 0.5, pc[1].g * 0.5, pc[1].b * 0.5, 0.4]);
    };
    for (let i = 0; i < 3 + ((R() * 3) | 0); i++)
      br(
        V(x + rand(-0.3, 0.3), y0, z + rand(-0.3, 0.3)),
        V(rand(-0.4, 0.4), 1, rand(-0.4, 0.4)).normalize(),
        s * rand(0.4, 0.6),
        s * 0.08,
        3,
      );
  }
  function brain(x: number, z: number, s: number): void {
    const pc = pick(palet),
      g = new T.IcosahedronGeometry(1, 4),
      p = g.getAttribute('position'),
      ph = R() * 30,
      y0 = uwH(x, z);
    const gv: number[] = [];
    for (let i = 0; i < p.count; i++) {
      const v = V(p.getX(i), p.getY(i), p.getZ(i));
      const gr = Math.sin(v.x * 9 + fbm(v.y * 2 + ph, v.z * 2) * 9) * 0.5 + 0.5;
      gv.push(gr);
      const k = 1 - 0.06 * gr;
      p.setXYZ(i, v.x * k * s + x, Math.max(v.y, -0.3) * k * s * 0.7 + y0, v.z * k * s + z);
    }
    g.computeVertexNormals();
    let j = 0;
    cg.push(colorize(g, () => tc.copy(pc[0]).lerp(pc[1], at(gv, j++) * 0.45)));
  }
  function plate(x: number, z: number, s: number): void {
    const pc = pick(palet),
      y0 = uwH(x, z) + s * 0.6,
      g = new T.CylinderGeometry(s, s * 0.25, s * 0.12, 28, 1),
      p = g.getAttribute('position'),
      ph = R() * 9;
    for (let i = 0; i < p.count; i++) {
      const X = p.getX(i),
        Z = p.getZ(i),
        r = Math.hypot(X, Z);
      p.setXYZ(
        i,
        X + x,
        p.getY(i) + y0 + Math.sin(Math.atan2(Z, X) * 5 + ph) * 0.12 * s * (r / s) + r * 0.15,
        Z + z,
      );
    }
    g.computeVertexNormals();
    cg.push(
      colorize(g, (X, Y, Z) => tc.copy(pc[0]).lerp(pc[1], sstep(s * 0.4, s, Math.hypot(X - x, Z - z)))),
      colorize(limb(V(x, y0 - s * 0.7, z), V(x, y0, z), s * 0.12, s * 0.1, 6, 1), () => tc.copy(pc[0])),
    );
  }
  if (REEF) {
    // reef kit: corals tinted per instance (pale tips kept), rock/kelp/grass in their own colours
    const coralM = (k: string): THREE.MeshLambertMaterial =>
      paleTips(
        painted(
          caustify(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), 'r' + k, 0.18),
          { top: 0.35, selfLit: 0.55, rim: 0.4, rimColor: C('#7fe8ff'), shade: C('#2a1a50') },
        ),
        0.4,
      );
    const swayM = (k: string, a: number, o: PaintedOptions = {}): THREE.MeshLambertMaterial =>
      painted(sway(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), 'rs' + k, a), {
        top: 0.3,
        selfLit: 0.35,
        rim: 0.3,
        rimColor: C('#7fe8ff'),
        shade: C('#1a2a40'),
        ...o,
      });
    const TINT = ['#ff5a8a', '#ff8a4a', '#b070ff', '#30d8c8', '#ffcc40', '#ff4a6a', '#5a9aff', '#ff70c0'];
    const Lr: Record<string, InstItem[]> = {};
    const add = (n: string, it: InstItem): number => (Lr[n] ||= []).push(it);
    reefs.forEach(([cx, cz], ri) => {
      const rad = at(G.REEFM, ri)[2],
        pal = [pick(TINT), pick(TINT), pick(TINT)];
      const P = (f: number): [number, number, number] => {
        const a = R() * 6.28,
          r = Math.sqrt(R()) * rad * f,
          x = cx + Math.cos(a) * r,
          z = cz + Math.sin(a) * r;
        return [x, uwH(x, z), z];
      };
      const put = (
        n: string,
        cnt: number,
        s0: number,
        s1: number,
        f: number,
        tint: boolean,
        sink = 0.1,
      ): void => {
        for (let i = 0; i < cnt; i++) {
          const [x, y, z] = P(f),
            sc = rand(s0, s1);
          add(n, {
            x,
            y: y - sink * sc,
            z,
            sx: sc,
            ry: R() * 6.28,
            c: tint
              ? C(R() < 0.75 ? pick(pal) : pick(TINT)).multiplyScalar(rand(1, 1.35))
              : C('#ffffff').multiplyScalar(rand(0.8, 1.1)),
          });
        }
      };
      put('reefrock', 3, 1.6, 3, 0.6, false, 0.45);
      put('branch', 24, 1.8, 3.8, 1, true);
      put('brain', 9, 1.4, 3, 0.9, true, 0.15);
      put('table', 3, 2.4, 4, 0.85, true, 0.05);
      put('tubes', 9, 1.4, 2.8, 1, true);
      put('fan', 7, 2.2, 4, 1, true, 0.02);
      put('finger', 14, 1.4, 2.8, 1, true);
      put('bubble', 9, 1.2, 2.4, 1, true, 0.12);
      for (let i = 0; i < 3; i++) {
        const [x, y, z] = P(0.8),
          sc = rand(1.2, 1.8);
        add('anemone', {
          x,
          y: y - 0.05,
          z,
          sx: sc,
          ry: R() * 6,
          c: C(pick(['#ff60a0', '#40ffa0', '#a060ff', '#ff9040', '#ffd040'])),
        });
        if (ri % 3 === 0) clowns.push(V(x, y + sc * 0.6, z));
        tips.push([x, y + sc * 0.6, z, 0.3, 0.3, 0.3, 1.4]);
      }
      put('seagrass', 45, 0.8, 1.6, 1.4, false, 0);
      for (let i = 0; i < 5; i++) {
        const [x, y, z] = P(1.1);
        stars.push({
          x,
          y: y + 0.02,
          z,
          sx: rand(0.25, 0.55),
          ry: R() * 6,
          c: C(pick(['#ff6a3a', '#c040ff', '#ff3a5a', '#ffb030', '#40c0ff'])),
        });
      }
      if (ri % 3 === 1) {
        const [x, y, z] = P(1.2);
        clams.push(V(x, y, z));
      }
      // glowing polyps drifting just above the reef
      for (let i = 0; i < 14; i++) {
        const [x, y, z] = P(0.9),
          c = C(pick(pal));
        tips.push([x, y + rand(0.5, 2.5), z, c.r * 0.6, c.g * 0.6, c.b * 0.6, 0.35]);
      }
    });
    for (let i = 0; i < 14; i++) {
      const a = R() * 6.28,
        r = rand(40, 80),
        cx = Math.cos(a) * r,
        cz = Math.sin(a) * r;
      for (let k = 0; k < 22; k++) {
        const x = cx + rand(-7, 7),
          z = cz + rand(-7, 7);
        if (Math.hypot(x, z - 62) < 16 || uwM(x, z) > 1) continue;
        add('kelp', {
          x,
          y: uwH(x, z) - 0.2,
          z,
          sx: rand(9, 17),
          ry: R() * 6.28,
          c: C('#ffffff').multiplyScalar(rand(0.8, 1.1)),
        });
      }
    }
    // seagrass meadows on the sand between reefs
    for (let i = 0; i < 3200; i++) {
      const a = R() * 6.28,
        r = Math.sqrt(R()) * 90,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      if (fbm(x * 0.05 + 20, z * 0.05) < 0.45) continue;
      add('seagrass', {
        x,
        y: uwH(x, z),
        z,
        sx: rand(1, 2.2),
        ry: R() * 6,
        c: C('#ffffff').multiplyScalar(rand(0.8, 1.1)),
      });
    }
    for (let i = 0; i < 120; i++) {
      const a = R() * 6.28,
        r = Math.sqrt(R()) * 85,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      if (uwM(x, z) > 0.5) continue;
      const n = pick(['brain', 'bubble', 'finger', 'branch', 'tubes']),
        sc = rand(0.8, 1.8);
      add(n, {
        x,
        y: uwH(x, z) - 0.1 * sc,
        z,
        sx: sc,
        ry: R() * 6.28,
        c: C(pick(TINT)).multiplyScalar(rand(1, 1.3)),
      });
    }
    for (const [n, items] of Object.entries(Lr)) {
      const g = REEF[n];
      if (!g) continue;
      const mat =
        n === 'kelp'
          ? swayM('kelp', 0.1, { selfLit: 0.45 })
          : n === 'seagrass'
            ? swayM('sg', 0.2)
            : n === 'fan'
              ? paleTips(swayM('fan', 0.05, { selfLit: 0.4 }))
              : n === 'anemone'
                ? paleTips(swayM('an', 0.25, { selfLit: 0.45 }))
                : n === 'reefrock'
                  ? painted(caustify(new T.MeshLambertMaterial({ vertexColors: true }), 'rock', 0.3), {
                      top: 0.35,
                      selfLit: 0.3,
                      rim: 0.25,
                      rimColor: C('#7fe8ff'),
                      shade: C('#1a1a40'),
                    })
                  : coralM(n);
      inst(g, mat, items, 0, S);
    }
  } else {
    reefs.forEach(([cx, cz], ri) => {
      const P2 = (): Pt => [cx + rand(-8, 8), cz + rand(-8, 8)];
      for (let i = 0; i < 4; i++) {
        const [x, z] = P2();
        branch(x, z, rand(2.2, 4.5));
      }
      for (let i = 0; i < 2; i++) {
        const [x, z] = P2();
        brain(x, z, rand(1, 2.4));
      }
      if (R() < 0.8) {
        const [x, z] = P2();
        plate(x, z, rand(1.5, 3));
      }
      for (let i = 0; i < 4; i++) {
        const [x, z] = P2(),
          c = pick(['#a040ff', '#ff8030', '#ffd040', '#ff4080', '#40e0ff']);
        for (let k = 0; k < rand(3, 7); k++) {
          const xx = x + rand(-0.6, 0.6),
            zz = z + rand(-0.6, 0.6);
          tubes.push({
            x: xx,
            y: uwH(xx, zz) - 0.1,
            z: zz,
            sx: rand(0.15, 0.35),
            sy: rand(0.8, 3),
            rx: rand(-0.15, 0.15),
            rz: rand(-0.15, 0.15),
            c: C(c),
          });
        }
      }
      for (let i = 0; i < 4; i++) {
        const [x, z] = P2();
        fans.push({
          x,
          y: uwH(x, z) - 0.1,
          z,
          sx: rand(1.8, 3.6),
          sy: rand(1.8, 3.4),
          ry: R() * 6.28,
          c: C(pick(['#c040ff', '#ff6040', '#ff40a0', '#ffc040'])),
        });
      }
      for (let i = 0; i < 4; i++) {
        const [x, z] = P2(),
          y = uwH(x, z) - 0.05,
          r = rand(0.35, 0.6),
          h = rand(0.4, 0.8),
          c = pick<[string, string]>([
            ['#ff60a0', '#ffe0f0'],
            ['#40ffa0', '#d0ffe0'],
            ['#a060ff', '#ffd0ff'],
            ['#ff9040', '#fff0a0'],
          ]);
        anBase.push({ x, y, z, sx: r, sy: h, c: C(c[0]).multiplyScalar(0.6) });
        for (let k = 0; k < 30; k++) {
          const a = (k / 30) * 6.283 + rand(-0.1, 0.1),
            rr = r * rand(0.3, 0.9),
            phi = rand(0.2, 0.9) * (rr / r);
          const dir = V(Math.cos(a) * Math.sin(phi), Math.cos(phi), Math.sin(a) * Math.sin(phi));
          anTen.push({
            x: x + Math.cos(a) * rr,
            y: y + h,
            z: z + Math.sin(a) * rr,
            sx: rand(0.05, 0.08),
            sy: rand(0.5, 0.95),
            q: new T.Quaternion().setFromUnitVectors(V(0, 1, 0), dir),
            c: C(c[1]),
          });
        }
        if (ri % 3 === 0) clowns.push(V(x, y + h + 0.5, z));
        tips.push([x, y + h + 0.3, z, 0.3, 0.3, 0.3, 1.4]);
      }
      for (let i = 0; i < 30; i++) {
        const [x, z] = P2();
        grass.push({
          x,
          y: uwH(x, z) - 0.05,
          z,
          sx: rand(0.8, 1.6),
          sy: rand(0.6, 1.8),
          ry: R() * 6,
          c: C(pick(['#3a9a5a', '#2a8a7a', '#5aaa4a'])),
        });
      }
      for (let i = 0; i < 5; i++) {
        const [x, z] = P2();
        stars.push({
          x,
          y: uwH(x, z) + 0.02,
          z,
          sx: rand(0.25, 0.55),
          ry: R() * 6,
          c: C(pick(['#ff6a3a', '#c040ff', '#ff3a5a', '#ffb030', '#40c0ff'])),
        });
      }
      if (ri % 3 === 1) {
        const [x, z] = P2();
        clams.push(V(x, uwH(x, z), z));
      }
    });
    for (let i = 0; i < 14; i++) {
      const a = R() * 6.28,
        r = rand(40, 80),
        cx = Math.cos(a) * r,
        cz = Math.sin(a) * r;
      for (let k = 0; k < 22; k++) {
        const x = cx + rand(-7, 7),
          z = cz + rand(-7, 7);
        kelp.push({
          x,
          y: uwH(x, z) - 0.2,
          z,
          sx: rand(0.6, 1.1),
          sy: rand(9, 19),
          sz: rand(0.6, 1.1),
          ry: R() * 6.28,
          c: C(pick(['#5a8a2a', '#7a9a3a', '#4a7a3a', '#8aa040'])),
        });
      }
    }
    S.add(
      new T.Mesh(
        merge(cg),
        caustify(new T.MeshLambertMaterial({ vertexColors: true, emissive: C('#1a0820') }), 'coral', 0.22),
      ),
    );
    {
      const g = new T.CylinderGeometry(1, 0.75, 1, 10, 1, true);
      g.translate(0, 0.5, 0);
      inst(
        g,
        caustify(new T.MeshLambertMaterial({ side: T.DoubleSide, emissive: C('#1a0a20') }), 'tube', 0.2),
        tubes,
        0,
        S,
      );
    }
    {
      const fanTex = ctex(128, 128, (x, w, h) => {
        x.strokeStyle = '#fff';
        x.lineCap = 'round';
        const b = (X: number, Y: number, a: number, L: number, d: number): void => {
          const X2 = X + Math.cos(a) * L,
            Y2 = Y - Math.sin(a) * L;
          x.lineWidth = d * 1.1 + 0.6;
          x.beginPath();
          x.moveTo(X, Y);
          x.lineTo(X2, Y2);
          x.stroke();
          if (d > 0) {
            b(X2, Y2, a + rand(0.2, 0.5), L * 0.78, d - 1);
            b(X2, Y2, a - rand(0.2, 0.5), L * 0.78, d - 1);
          }
        };
        b(w / 2, h, Math.PI / 2, 30, 6);
        x.globalAlpha = 0.5;
        x.lineWidth = 0.8;
        for (let i = 0; i < 40; i++) {
          x.beginPath();
          const yy = R() * h * 0.9;
          x.moveTo(rand(10, 40), yy);
          x.lineTo(rand(88, 118), yy + rand(-10, 10));
          x.stroke();
        }
      });
      const g = new T.PlaneGeometry(1, 1);
      g.translate(0, 0.5, 0);
      inst(
        g,
        sway(
          new T.MeshLambertMaterial({
            map: fanTex,
            alphaTest: 0.4,
            side: T.DoubleSide,
            emissive: C('#2a0a2a'),
          }),
          'fan',
          0.06,
        ),
        fans,
        0,
        S,
      );
    }
    {
      const g = new T.CylinderGeometry(1, 1.2, 1, 12);
      g.translate(0, 0.5, 0);
      inst(g, caustify(new T.MeshLambertMaterial({ emissive: C('#200818') }), 'anb', 0.2), anBase, 0, S);
      const tg = new T.ConeGeometry(0.5, 1, 5);
      tg.translate(0, 0.5, 0);
      inst(tg, sway(new T.MeshLambertMaterial({ emissive: C('#3a1030') }), 'anTen', 1.6), anTen, 0, S);
    }
    {
      const pl = new T.PlaneGeometry(1, 1, 1, 16);
      pl.translate(0, 0.5, 0);
      const p = pl.getAttribute('position');
      for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (0.6 + 0.4 * Math.sin(p.getY(i) * Math.PI)));
      const kg = merge([pl, pl.clone().rotateY(Math.PI / 2)], ['position', 'normal', 'uv']);
      inst(
        kg,
        sway(new T.MeshLambertMaterial({ side: T.DoubleSide, emissive: C('#0a1a08') }), 'kelp', 1.4),
        kelp,
        0,
        S,
      );
    }
    {
      const g = new T.PlaneGeometry(0.1, 1, 1, 4);
      g.translate(0, 0.5, 0);
      inst(
        merge([g, g.clone().rotateY(1.05), g.clone().rotateY(2.1)], ['position', 'normal', 'uv']),
        sway(new T.MeshLambertMaterial({ side: T.DoubleSide, emissive: C('#06180c') }), 'sgrass', 0.35),
        grass,
        0,
        S,
      );
    }
  }
  {
    const sh = new T.Shape();
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * 6.283 + Math.PI / 2,
        r = i % 2 ? 0.4 : 1;
      if (i) sh.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      else sh.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const g = new T.ExtrudeGeometry(sh, {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.07,
      bevelSize: 0.08,
      bevelSegments: 2,
    });
    g.rotateX(-Math.PI / 2);
    inst(g, new T.MeshLambertMaterial({ emissive: C('#200a0a') }), stars, 0, S);
  }
  // giant clams with glowing pearls
  const clamO = clams.map((p, i) => {
    const g = new T.Group();
    g.position.copy(p);
    g.rotation.y = R() * 6.28;
    S.add(g);
    const m = new T.MeshLambertMaterial({
      color: C(pick(['#7a5ab0', '#4a8ab0', '#a05a8a'])),
      emissive: C('#1a1030'),
      side: T.DoubleSide,
    });
    g.add(
      mesh(
        new T.SphereGeometry(1, 22, 8, 0, 6.29, Math.PI / 2, Math.PI / 2),
        m,
        [0, 0.35, 0],
        [1.1, 0.5, 0.85],
      ),
    );
    const lid = new T.Group();
    lid.position.set(0, 0.35, -0.8);
    g.add(lid);
    lid.add(mesh(new T.SphereGeometry(1, 22, 8, 0, 6.29, 0, Math.PI / 2), m, [0, 0, 0.8], [1.1, 0.5, 0.85]));
    g.add(mesh(sph, glowB(3, 2.8, 3.4), [0, 0.45, 0.1], [0.22, 0.22, 0.22]));
    const pw = g.localToWorld(V(0, 0.5, 0.1));
    tips.push([pw.x, pw.y, pw.z, 1, 1, 1.2, 2.4]);
    if (i < 3) {
      const L = new T.PointLight(C('#e0d8ff'), 2.2 * LI, 12, 1.6);
      L.position.copy(pw);
      S.add(L);
    }
    tags.push([pw, ['Giant clam', 'guarding a moon pearl'], 8]);
    return { lid, ph: R() * 6, pw };
  });
  points(tips, false, S, 0.03);
  // plankton
  {
    const pl: GlowPt[] = [];
    for (let i = 0; i < 2200; i++) {
      const a = R() * 6.28,
        r = Math.sqrt(R()) * 90,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r,
        k = R();
      pl.push([
        x,
        rand(uwH(x, z) + 0.5, SURF - 1),
        z,
        ...((k < 0.6 ? [0.3, 1.4, 1.2] : k < 0.8 ? [1.2, 0.5, 1.6] : [1.4, 1.2, 0.5]) satisfies RGB),
        0.07,
      ]);
    }
    points(pl, true, S, 0.03);
  }
  // bubbles
  const vents = clamO
    .map((c) => c.pw)
    .concat(
      [...Array(10)].map(() => {
        const [x, z] = pick(reefs);
        const xx = x + rand(-6, 6),
          zz = z + rand(-6, 6);
        return V(xx, uwH(xx, zz), zz);
      }),
    );
  const BN = 260,
    bg = glowGeo(BN),
    bgA = glowAttrs(bg),
    bub: Bubble[] = [];
  for (let i = 0; i < BN; i++) {
    const v = pick(vents);
    bub.push({ p: V(v.x, rand(v.y, SURF), v.z), v, s: rand(1, 2.4), w: R() * 6 });
    bg.getAttribute('aC').setXYZ(i, 0.35, 0.5, 0.65);
    bg.getAttribute('aS').setX(i, rand(0.08, 0.22));
  }
  const bp = new T.Points(bg, glowMat(false, 0.03));
  bp.frustumCulled = false;
  S.add(bp);
  // fish schools
  const fishMat = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    emissive: C('#101018'),
  });
  fishMat.customProgramCacheKey = () => 'fish';
  fishMat.onBeforeCompile = (s) => {
    s.uniforms.uT = uT;
    s.vertexShader =
      'uniform float uT;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
  float ph=instanceMatrix[3][0]*.9+instanceMatrix[3][2]*.7+instanceMatrix[3][1]*1.3;transformed.x+=sin(uT*13.+ph+position.z*7.)*.06*smoothstep(.1,-.5,position.z);`,
      );
  };
  const mkFish = (st: number): THREE.BufferGeometry => {
    const b = new T.SphereGeometry(1, 12, 8);
    b.scale(0.07, 0.16, 0.3);
    const tail = new T.BufferGeometry();
    tail.setAttribute(
      'position',
      new T.Float32BufferAttribute([0, 0, -0.25, 0, 0.15, -0.5, 0, -0.15, -0.5], 3),
    );
    tail.setAttribute('normal', new T.Float32BufferAttribute([1, 0, 0, 1, 0, 0, 1, 0, 0], 3));
    const fin = new T.BufferGeometry();
    fin.setAttribute(
      'position',
      new T.Float32BufferAttribute([0, 0.12, 0.08, 0, 0.24, -0.12, 0, 0.12, -0.2], 3),
    );
    fin.setAttribute('normal', new T.Float32BufferAttribute([1, 0, 0, 1, 0, 0, 1, 0, 0], 3));
    const cf = (x: number, y: number, z: number, ny: number): THREE.Color => {
      const v = 0.75 + 0.35 * ny;
      if (st && (Math.abs(z - 0.12) < 0.035 || Math.abs(z + 0.1) < 0.03)) return tc.setRGB(1.6, 1.6, 1.6);
      if (Math.abs(x) > 0.04 && z > 0.17 && Math.abs(y - 0.03) < 0.03) return tc.setRGB(0.05, 0.05, 0.05);
      return tc.setRGB(v, v, v);
    };
    return merge([colorize(b, cf), colorize(tail, cf), colorize(fin, cf)]);
  };
  const fgeo = [mkFish(0), mkFish(1)] as const;
  const schools: School[] = [];
  const sdef: [string, string, 0 | 1, number, number][] = [
    ['blue tangs', '#3a7aff', 0, 60, 1],
    ['butterflyfish', '#ffd23a', 0, 50, 0.9],
    ['clownfish', '#ff7a20', 1, 0, 0.8],
    ['anthias', '#ff4aa0', 0, 80, 0.6],
    ['chromis', '#40e0c0', 0, 90, 0.55],
    ['angelfish', '#a060ff', 1, 30, 1.2],
    ['sergeant majors', '#e0f060', 1, 45, 0.8],
  ];
  sdef.forEach(([name, col, st, n, sc]) => {
    const cnt = name === 'clownfish' ? clowns.length * 3 : n;
    if (!cnt) return;
    const m = new T.InstancedMesh(fgeo[st], fishMat, cnt);
    m.frustumCulled = false;
    const cc = C(col);
    const fish: Fish[] = [];
    for (let i = 0; i < cnt; i++) {
      m.setColorAt(i, cc.clone().multiplyScalar(rand(0.8, 1.25)));
      fish.push({
        o: V(rand(-1, 1), rand(-0.6, 0.6), rand(-1, 1)).multiplyScalar(
          rand(1, name === 'clownfish' ? 0.3 : 4.5),
        ),
        d: V(),
        ph: R() * 6,
        home: name === 'clownfish' ? (clowns[Math.floor(i / 3)] ?? null) : null,
      });
    }
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    S.add(m);
    schools.push({
      m,
      fish,
      name,
      sc,
      cen: V(),
      vel: V(),
      A: rand(25, 55),
      B: rand(20, 50),
      w: rand(0.03, 0.06) * (R() < 0.5 ? -1 : 1),
      ph: R() * 6,
      h: rand(3, 12),
    });
  });
  // mantas
  const mg = new T.PlaneGeometry(1, 0.7, 28, 14);
  mg.rotateX(-Math.PI / 2);
  {
    const p = mg.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i),
        ax = Math.abs(x) * 2,
        prof = Math.max(0.04, 1 - Math.pow(ax, 1.6));
      p.setXYZ(
        i,
        x,
        0.06 * prof * (1 - Math.pow(z / 0.35, 2)),
        -Math.pow(ax, 1.5) * 0.12 + z * (0.12 + 0.88 * prof),
      );
    }
    mg.computeVertexNormals();
  }
  colorize(mg, (x) => {
    const ax = Math.abs(x) * 2;
    const k = sstep(0.75, 1, ax);
    return tc.setRGB(0.08 + k * 0.2, 0.12 + k * 0.9, 0.2 + k * 1.1);
  });
  const mMat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, emissive: C('#06101a') });
  mMat.customProgramCacheKey = () => 'manta';
  mMat.onBeforeCompile = (s) => {
    s.uniforms.uT = uT;
    s.vertexShader =
      'uniform float uT;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
  transformed.y+=sin(uT*1.3-abs(position.x)*3.)*pow(abs(position.x)*2.,1.6)*.14;`,
      );
  };
  const mantas = [0, 1].map((i) => {
    const g = new T.Group();
    g.rotation.order = 'YXZ';
    g.add(new T.Mesh(mg, mMat));
    [-1, 1].forEach((s) => g.add(mesh(sph, lam('#1a2a40'), [s * 0.07, 0.01, 0.37], [0.025, 0.012, 0.07])));
    g.add(new T.Mesh(limb(V(0, 0, -0.3), V(0, 0, -0.95), 0.012, 0.003, 4, 1), lam('#1a2a40')));
    g.scale.setScalar(rand(7, 10));
    S.add(g);
    const mt = { g, a: R() * 6, r: rand(28, 45), h: rand(6, 12), sp: rand(0.08, 0.11) * (i ? 1 : -1) };
    tags.push([g.position, ['Manta ray', 'gliding in slow circles'], 32]);
    return mt;
  });
  // jellies and dolphins
  const uj: (JellyBody & { p: THREE.Vector3 })[] = [];
  for (let i = 0; i < 16; i++) {
    const j = Object.assign(jellyMesh(rand(1, 2.2), 0.03, S), {
      p: V(rand(-70, 70), rand(3, SURF - 3), rand(-70, 70)),
    });
    uj.push(j);
    tags.push([j.g.position, ['Moon jelly', 'pulsing slowly upward'], 14]);
  }
  const udol = [0, 1, 2].map((i) => {
    const body = dolphinMesh(rand(3.4, 4.4));
    S.add(body.g);
    const d = Object.assign(body, {
      pos: V(rand(-30, 30), rand(5, 12), rand(-30, 30)),
      vel: V(rand(-1, 1), 0, rand(-1, 1)).setLength(5),
      a: R() * 6,
      visit: rand(8, 20),
      click: rand(1, 4),
    });
    tags.push([
      d.g.position,
      ['Boto · ' + at(['Rosa', 'Iara', 'Boto Velho'], i), 'a pink river dolphin, curious about you'],
      22,
    ]);
    return d;
  });
  schools.forEach((s) =>
    tags.push([
      s.cen,
      ['Reef fish', s.name === 'clownfish' ? 'clownfish tucked in the anemones' : 'a school of ' + s.name],
      16,
    ]),
  );
  const tagsFn = (look: TagLook): void => {
    tags.forEach(([p, txt, md]) => look(p.clone(), txt, md));
  };
  const q = new T.Quaternion(),
    e = new T.Euler(0, 0, 0, 'YXZ'),
    sc3 = V(1, 1, 1);
  function update(dt: number, t: number): void {
    const pp = camera.position;
    schools.forEach((s) => {
      const a = t * s.w + s.ph;
      const c = V(Math.sin(a) * s.A, s.h + Math.sin(a * 2.3) * 2.5, Math.sin(a * 1.7) * s.B);
      s.vel.subVectors(c, s.cen).divideScalar(Math.max(dt, 1e-3));
      s.cen.copy(c);
      s.fish.forEach((f, i) => {
        let base: THREE.Vector3;
        if (f.home) {
          base = tV2
            .copy(f.home)
            .add(
              V(
                Math.sin(t * 0.8 + f.ph) * 0.6,
                Math.sin(t * 1.1 + f.ph) * 0.3,
                Math.cos(t * 0.7 + f.ph) * 0.6,
              ),
            );
        } else
          base = tV2
            .copy(c)
            .add(f.o)
            .add(
              V(
                Math.sin(t * 0.9 + f.ph) * 0.4,
                Math.sin(t * 1.3 + f.ph) * 0.25,
                Math.cos(t * 0.8 + f.ph) * 0.4,
              ),
            );
        const dx = base.x + f.d.x - pp.x,
          dy = base.y + f.d.y - pp.y,
          dz = base.z + f.d.z - pp.z,
          dd = Math.hypot(dx, dy, dz);
        if (dd < 3.5) f.d.add(V(dx, dy, dz).multiplyScalar((dt * 5) / Math.max(dd, 0.3)));
        f.d.multiplyScalar(Math.exp(-dt * 0.5));
        base.add(f.d);
        let vx = s.vel.x,
          vy = s.vel.y,
          vz = s.vel.z;
        if (f.home) {
          vx = Math.cos(t * 0.8 + f.ph);
          vz = -Math.sin(t * 0.7 + f.ph);
          vy = 0;
        }
        e.set(
          -Math.atan2(vy, Math.hypot(vx, vz)) * 0.6,
          Math.atan2(vx, vz) + Math.sin(t * 2 + f.ph) * 0.15,
          0,
        );
        q.setFromEuler(e);
        sc3.setScalar(s.sc);
        dummy.matrix.compose(base, q, sc3);
        s.m.setMatrixAt(i, dummy.matrix);
      });
      s.m.instanceMatrix.needsUpdate = true;
    });
    mantas.forEach((m) => {
      m.a += dt * m.sp;
      const x = Math.cos(m.a) * m.r,
        z = Math.sin(m.a) * m.r,
        y = m.h + Math.sin(m.a * 2) * 2;
      m.g.position.set(x, y, z);
      m.g.rotation.y = Math.atan2(-Math.sin(m.a) * Math.sign(m.sp), Math.cos(m.a) * Math.sign(m.sp));
      m.g.rotation.z = 0.25 * Math.sign(m.sp);
      m.g.rotation.x = -Math.cos(m.a * 2) * 0.1;
    });
    uj.forEach((j) => {
      const tt = t + j.ph,
        p = Math.sin(tt * 1.4);
      j.p.y += dt * (0.25 + Math.max(0, p) * 0.4);
      if (j.p.y > SURF - 1) {
        j.p.y = uwH(j.p.x, j.p.z) + 2;
      }
      j.g.position.set(j.p.x + Math.sin(tt * 0.1) * 2, j.p.y, j.p.z + Math.cos(tt * 0.08) * 2);
      j.bell.scale.set(1 + p * 0.12, 1 - p * 0.15, 1 + p * 0.12);
    });
    udol.forEach((d) => {
      d.a += dt * 0.15;
      d.visit -= dt;
      let tg: THREE.Vector3;
      if (d.visit < 0 && d.visit > -7)
        tg = V(pp.x + Math.cos(t + d.a) * 4, pp.y + Math.sin(t * 0.7) * 1.5, pp.z + Math.sin(t + d.a) * 4);
      else {
        if (d.visit < -7) d.visit = rand(15, 35);
        tg = V(Math.cos(d.a) * 35, 8 + Math.sin(d.a * 3) * 4, Math.sin(d.a * 1.3) * 35);
      }
      const des = tg.sub(d.pos).setLength(6);
      d.vel.lerp(des, 1 - Math.exp(-dt * 0.8));
      d.pos.addScaledVector(d.vel, dt);
      d.pos.y = clamp(d.pos.y, uwH(d.pos.x, d.pos.z) + 2, SURF - 2);
      d.g.position.copy(d.pos);
      d.g.rotation.y = Math.atan2(d.vel.x, d.vel.z);
      d.g.rotation.x = -Math.atan2(d.vel.y, Math.hypot(d.vel.x, d.vel.z)) + Math.sin(t * 4 + d.a) * 0.05;
      d.fl.rotation.x = Math.sin(t * 5 + d.a) * 0.45;
      d.click -= dt;
      const dist = d.pos.distanceTo(pp);
      if (d.click < 0) {
        d.click = rand(1.5, 5);
        if (soundOn && dist < 25) clicks(panOf(d.pos), 0.03 * Math.exp(-dist / 10));
      }
    });
    clamO.forEach((c) => (c.lid.rotation.x = -(0.25 + 0.3 * (0.5 + 0.5 * Math.sin(t * 0.4 + c.ph)))));
    const A = bgA;
    bub.forEach((b, i) => {
      b.p.y += b.s * dt;
      b.p.x += Math.sin(t * 3 + b.w) * 0.01;
      if (b.p.y > SURF) {
        b.p.set(b.v.x + rand(-0.3, 0.3), b.v.y + 0.3, b.v.z + rand(-0.3, 0.3));
      }
      A.position.setXYZ(i, b.p.x, b.p.y, b.p.z);
    });
    A.position.needsUpdate = true;
  }
  return { S, update, tags: tagsFn };
}
export function initReef1(): void {
  // ===== the water world =====
  SURF = 22;
  caustGL = `float caust(vec2 p,float t){vec2 q=p;float c=0.;for(int i=0;i<3;i++){q+=.7*vec2(sin(q.y*1.3+t+float(i)),cos(q.x*1.1-t*.9));c+=pow(1.-abs(sin(q.x*.9)*sin(q.y*.9)),12.);}return c*.45;}\n`;
}
export { SURF };
