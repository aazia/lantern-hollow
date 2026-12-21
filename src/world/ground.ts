// The ground: painted terrain mesh and moss texture.
// (Split from the single-file client in P2; behaviour unchanged.)
import type * as THREE from 'three';
import { ctex } from '../render/materials.ts';
import { renderer, scene } from '../render/renderer.ts';
import { C, H, T, WY, fbm, inVillage, rw, rx, sstep } from './terrain.ts';
import { PATHS, pathDistance } from '../core/paths.ts';
import { PONDS } from '../core/terrain.ts';
import { pondPlace } from '../core/ponds.ts';

let GW: number,
  GL: number,
  gg: THREE.PlaneGeometry,
  groundTex: THREE.CanvasTexture<HTMLCanvasElement>,
  groundMat: THREE.MeshPhongMaterial;
export function initGround1(): void {
  // ground
  GW = 220;
  GL = 480;
  gg = new T.PlaneGeometry(GW, GL, 200, 440);
  gg.rotateX(-Math.PI / 2);
  {
    const p = gg.getAttribute('position'),
      col = [],
      tc = new T.Color();
    const cBed = C('#0b1820'),
      cBank = C('#4a8a2e'),
      cMoss = C('#24502a'),
      cFar = C('#14261f'),
      cPur = C('#2c1a42'),
      cTeal = C('#0f4a48'),
      cPath = C('#4a3a2a'),
      cWet = C('#0d2a1c');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i);
      const d = Math.abs(x - rx(z)) - rw(z);
      // the visible riverbed sits under the water everywhere inside the river (walking still uses H)
      p.setY(i, d < 0.4 ? Math.min(H(x, z), WY - 0.12 + Math.min(d, 0) * 0.35) : H(x, z));
      tc.copy(cMoss).lerp(cFar, sstep(6, 28, d));
      tc.lerp(cBank, sstep(6, 1.5, d) * sstep(-0.5, 1.5, d) * (0.55 + 0.45 * fbm(x * 0.3, z * 0.3)));
      tc.lerp(cPur, sstep(0.55, 0.75, fbm(x * 0.07 + 50, z * 0.07)) * 0.7 * sstep(2, 6, d));
      tc.lerp(cTeal, sstep(0.6, 0.8, fbm(x * 0.05 - 30, z * 0.05 + 9)) * 0.6 * sstep(2, 6, d));
      if (inVillage(x, z)) tc.lerp(cPath, 0.55 * sstep(0.3, 0.7, fbm(x * 0.6, z * 0.6)));
      tc.lerp(cBed, sstep(1.5, -0.5, d));
      // round a pond: wet, dark, mossy soil, so the water's edge is soft (src/world/ponds.ts)
      for (const pd of PONDS) {
        if (Math.abs(x - pd.x) > pd.a + 3 || Math.abs(z - pd.z) > pd.a + 3) continue;
        const o = pondPlace(pd, x, z).out;
        tc.lerp(cWet, sstep(1.6, 0.1, o) * (0.6 + 0.25 * fbm(x * 0.9, z * 0.9)));
      }
      const n = 0.75 + 0.5 * fbm(x * 0.5, z * 0.5);
      col.push(tc.r * n, tc.g * n, tc.b * n);
    }
    gg.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    gg.computeVertexNormals();
  }
  // painted moss: soft brush dabs and clumps, averaging ~1 so the vertex colours still lead (own random keeps the layout seed)
  groundTex = ctex(
    512,
    512,
    (x, w, h) => {
      let sd = 11;
      const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      x.fillStyle = 'rgb(200,200,200)';
      x.fillRect(0, 0, w, h);
      const dab = (X: number, Y: number, rx: number, ry: number, a: number, col: string): void => {
        for (const ox of [-w, 0, w])
          for (const oy of [-h, 0, h]) {
            x.fillStyle = col;
            x.beginPath();
            x.ellipse(X + ox, Y + oy, rx, ry, a, 0, 7);
            x.fill();
          }
      };
      for (let i = 0; i < 900; i++) {
        const v = (140 + r() * 130) | 0,
          g = v + ((r() * 30) | 0);
        dab(
          r() * w,
          r() * h,
          6 + r() * 22,
          3 + r() * 9,
          r() * 3,
          `rgba(${v - 20},${g},${v - 30},${0.12 + r() * 0.2})`,
        );
      }
      for (let i = 0; i < 260; i++) {
        const X = r() * w,
          Y = r() * h,
          R0 = 4 + r() * 10;
        for (let k = 0; k < 7; k++)
          dab(
            X + (r() - 0.5) * R0 * 1.6,
            Y + (r() - 0.5) * R0 * 1.6,
            R0 * (0.3 + r() * 0.4),
            R0 * (0.3 + r() * 0.4),
            0,
            `rgba(${255},${255},${235},${0.08 + r() * 0.1})`,
          );
        dab(X + R0 * 0.3, Y + R0 * 0.4, R0 * 0.9, R0 * 0.5, 0, 'rgba(40,50,60,.16)');
      }
      for (let i = 0; i < 1400; i++) {
        x.strokeStyle = `rgba(${r() < 0.5 ? 60 : 255},${r() < 0.5 ? 80 : 255},${r() < 0.5 ? 70 : 230},${r() * 0.12})`;
        x.lineWidth = 1 + r() * 1.5;
        const X = r() * w,
          Y = r() * h,
          a = r() * 6.28,
          L = 3 + r() * 7;
        x.beginPath();
        x.moveTo(X, Y);
        x.lineTo(X + Math.cos(a) * L, Y + Math.sin(a) * L);
        x.stroke();
      }
    },
    true,
  );
  groundTex.repeat.set(GW / 5, GL / 5);
  groundTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  groundMat = new T.MeshPhongMaterial({
    vertexColors: true,
    map: groundTex,
    color: new T.Color(1.25, 1.25, 1.25),
    shininess: 4,
    specular: 0x050505,
  });
  pathMask(groundMat);
  scene.add(new T.Mesh(gg, groundMat));
}

// The trails (content/world/paths.json), cobbled: a mask baked once into a small texture over the map's area (4 px a metre;
// the ground's vertices are a metre apart, too coarse for a 1.4 m trail), worn into the ground in its own shader:
// cobbles with the moss texture's grain, a little ragged at the edge. No extra draw.
const PM = { x0: -64, z0: -34, w: 128, d: 190, ppm: 4 };
function pathMask(mat: THREE.MeshPhongMaterial): void {
  const W = PM.w * PM.ppm,
    D = PM.d * PM.ppm,
    data = new Uint8Array(W * D),
    half = PATHS.width / 2;
  for (let j = 0; j < D; j++)
    for (let i = 0; i < W; i++) {
      const x = PM.x0 + (i + 0.5) / PM.ppm,
        z = PM.z0 + (j + 0.5) / PM.ppm;
      const d = pathDistance(x, z);
      if (d === Infinity) continue;
      data[j * W + i] = Math.round(255 * sstep(half + 0.35, half - 0.25, d));
    }
  const tex = new T.DataTexture(data, W, D, T.RedFormat, T.UnsignedByteType);
  tex.magFilter = tex.minFilter = T.LinearFilter;
  tex.needsUpdate = true;
  mat.onBeforeCompile = (s) => {
    s.uniforms.tPath = { value: tex };
    s.uniforms.uPathBox = { value: new T.Vector4(PM.x0, PM.z0, 1 / PM.w, 1 / PM.d) };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vPathXZ;')
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvPathXZ = (modelMatrix * vec4(transformed, 1.)).xz;',
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform sampler2D tPath; uniform vec4 uPathBox; varying vec2 vPathXZ;',
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          vec2 pu = (vPathXZ - uPathBox.xy) * uPathBox.zw;
          float pm = texture2D(tPath, pu).r;
          #ifdef USE_MAP
          float grain = texture2D(map, vMapUv * 1.7).g;
          #else
          float grain = .7;
          #endif
          // ragged edge: the texture's grain eats into the mask; moss creeps in from the sides
          pm = smoothstep(.25, .75, pm + (grain - .7) * .6);
          // cobbles: one stone per jittered cell, each its own shade, dark mortar where two meet; drawn in the shader
          vec2 q = vPathXZ * 3.1, qi = floor(q), qf = fract(q);
          float d1 = 8., d2 = 8., shade = 0.;
          for (int j = -1; j <= 1; j++)
            for (int i = -1; i <= 1; i++) {
              vec2 g = vec2(float(i), float(j)), c = qi + g;
              vec2 o = fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453);
              float d = length(g + .15 + .7 * o - qf);
              if (d < d1) { d2 = d1; d1 = d; shade = o.x; }
              else if (d < d2) d2 = d;
            }
          float mortar = smoothstep(.03, .16, d2 - d1);
          vec3 stone = mix(vec3(.34, .29, .33), vec3(.56, .44, .34), shade) * (.75 + .4 * grain) * (1.1 - .3 * d1);
          vec3 cobbles = mix(vec3(.12, .10, .09), stone, mortar);
          diffuseColor.rgb = mix(diffuseColor.rgb, cobbles, pm * .92);
        }`,
      );
  };
}
export { GW, GL };
