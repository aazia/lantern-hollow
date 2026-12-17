// Hand-painted models made in Blender (tools/blender, assets/), loaded at start.
// (Split from the single-file client in P2; behaviour unchanged.)
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as THREE_ from 'three';
import { painted } from '../art/painted.js';
import type { GLTF, GLTFLoader as GLTFLoaderT } from 'three/addons/loaders/GLTFLoader.js';
import { G } from '../state.ts';

/** One giant-mushroom model: its scene, cap radius, where its gills are, and its stem radius. */
export interface ModelInfo {
  root: THREE_.Object3D;
  gill?: THREE_.Vector3;
  capR?: number;
  stemR: number;
  /** Batch 1 giants: the other caps' undersides, and extra solid circles [x, z, r] where side stems and small
   * mushrooms meet the ground. All in the model's own 1 m-tall space, like gill and stemR. */
  gills?: THREE_.Vector3[];
  feet?: [number, number, number][];
  /** Batch 1 giants: this type's stalk colour at the top and at the base (linear), before place and age shift it. */
  stalk?: [THREE_.Color, THREE_.Color];
  /** Drawn at its own height in metres (with a little jitter), not the height its place asks for: the Moonbell. */
  fixedH?: number;
  /** Batch 1 giants and the Moonbell: the main cap's rim hooks for fairy lights (light_hook_00..07), in the 1 m-tall
   * space. */
  hooks?: Record<string, THREE_.Vector3>;
}
/** The loaded mushroom models by name ('a', 'b', 'c', 'parasol', 'spotted', 'bell', 'funnel'). */
export type Models = Record<string, ModelInfo>;
/** A kit of baked geometries by mesh name (ground cover, reef). */
export type Kit = Record<string, THREE_.BufferGeometry>;

/** The ground-cover kit (assets/models/groundcover.glb): one geometry per plant. */
export interface GroundKit {
  spike: THREE_.BufferGeometry;
  blooms: THREE_.BufferGeometry;
  smallstem: THREE_.BufferGeometry;
  smallcap: THREE_.BufferGeometry;
  puffball: THREE_.BufferGeometry;
  grass: THREE_.BufferGeometry;
  fern: THREE_.BufferGeometry;
}
function groundKit(k: Kit): GroundKit {
  const get = (n: string): THREE_.BufferGeometry => {
    const g = k[n];
    if (!g) throw new Error(`groundcover.glb has no ${n}`);
    return g;
  };
  return {
    spike: get('spike'),
    blooms: get('blooms'),
    smallstem: get('smallstem'),
    smallcap: get('smallcap'),
    puffball: get('puffball'),
    grass: get('grass'),
    fern: get('fern'),
  };
}
let KIT: GroundKit | null, REEF: Kit | null, BOARD: Kit | null;
function lin(h: THREE_.ColorRepresentation): THREE_.Color {
  return new THREE_.Color(h).convertSRGBToLinear();
}
/** glTF materials load as MeshStandardMaterial: a map, an emissive colour, and a name that says which part they are. */
type GltfMaterial = THREE_.MeshStandardMaterial;
function errMsg(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
export async function loadModels(): Promise<Models | null> {
  if (location.protocol === 'file:') return null;
  try {
    const L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const names = ['a', 'b', 'c', 'parasol', 'spotted', 'bell', 'funnel'];
    const gl = await Promise.all(names.map((v) => L.loadAsync(`assets/models/giant-mushroom-${v}.glb`)));
    const infos = gl.map((g) => {
      const root = g.scene,
        info: ModelInfo = { root, stemR: 0 };
      root.traverse((o) => {
        if (!(o instanceof THREE_.Mesh)) return;
        const m = o.material as GltfMaterial,
          n = m.name;
        if (n === 'gill') {
          o.material = new THREE_.MeshBasicMaterial({
            map: m.map,
            color: new THREE_.Color(0.6, 0.46, 0.48),
            side: THREE_.DoubleSide,
          });
          const b = new THREE_.Box3().setFromObject(o);
          info.gill = b.getCenter(new THREE_.Vector3());
          info.gill.y = b.min.y;
        } else if (n === 'bell' || n === 'funnel') {
          o.material = new THREE_.MeshBasicMaterial({
            map: m.map,
            color: new THREE_.Color(1, 1, 1).multiplyScalar(n === 'bell' ? 1.3 : 0.62),
            side: THREE_.DoubleSide,
          });
          const b = new THREE_.Box3().setFromObject(o);
          info.gill = b.getCenter(new THREE_.Vector3());
          info.capR = Math.max(info.capR || 0, (b.max.x - b.min.x) / 2);
        } else if (n === 'spots')
          o.material = new THREE_.MeshBasicMaterial({ color: new THREE_.Color(1.0, 0.82, 0.68) });
        else if (n.startsWith('glow'))
          o.material = new THREE_.MeshBasicMaterial({ color: m.emissive.clone().multiplyScalar(1.4) });
        else {
          const pm = painted(
            new THREE_.MeshLambertMaterial({ map: m.map, vertexColors: true }),
            n === 'cap'
              ? { top: 0.5, selfLit: 0.5, rim: 0.45, rimColor: lin('#d8ccff'), shade: lin('#2a2350') }
              : { top: 0.35, selfLit: 0.3, rim: 0.25, rimColor: lin('#6fd8e8'), shade: lin('#2a2350') },
          );
          o.material = pm;
          if (n !== 'cap') pm.color.setScalar(0.62);
          if (n === 'cap') {
            const b = new THREE_.Box3().setFromObject(o);
            info.capR = (b.max.x - b.min.x) / 2;
          }
        }
      });
      info.stemR = 0.07;
      return info;
    });
    // compressed meshes keep positions in a -1..1 box plus a node scale: bake that scale in (as plain floats)
    const bakeKit = (gl: GLTF): Kit => {
      const out: Kit = {};
      gl.scene.updateMatrixWorld(true);
      gl.scene.traverse((o) => {
        if (!(o instanceof THREE_.Mesh)) return;
        const geo: THREE_.BufferGeometry = o.geometry;
        const g = new THREE_.BufferGeometry();
        for (const [k, a] of Object.entries(geo.attributes)) {
          const f = new Float32Array(a.count * a.itemSize);
          for (let i = 0; i < a.count; i++)
            for (let j = 0; j < a.itemSize; j++) f[i * a.itemSize + j] = a.getComponent(i, j);
          g.setAttribute(k, new THREE_.BufferAttribute(f, a.itemSize));
        }
        if (geo.index) g.setIndex(geo.index.clone());
        g.applyMatrix4(o.matrixWorld);
        g.computeBoundingSphere();
        out[o.name] = g;
      });
      return out;
    };
    KIT = groundKit(bakeKit(await L.loadAsync('assets/models/groundcover.glb')));
    REEF = await L.loadAsync('assets/models/reef.glb').then(bakeKit, (e: unknown) => {
      console.warn('Reef kit unavailable:', errMsg(e));
      return null;
    });
    BOARD = await L.loadAsync('assets/models/board.glb').then(bakeKit, (e: unknown) => {
      console.warn('Forum board model unavailable:', errMsg(e));
      return null;
    });
    const models: Models = {};
    infos.forEach((info, i) => {
      const n = names[i];
      if (n) models[n] = info;
    });
    // Astra's batch 1 giants replace them unless ?giants=old asks for the Blender set (Azia compares, and it is the
    // rollback). Same names, same 1 m-tall space, so every placement, height and draw of the seeded world is unchanged.
    if (!/[?&]giants=old\b/.test(location.search)) Object.assign(models, await loadGiants(L));
    return models;
  } catch (e) {
    console.warn('Mushroom models unavailable, using procedural ones:', errMsg(e));
    KIT = null;
    return null;
  }
}
/** Our names for the giants → Astra's batch 1 ids (assets/models/giants/giant-mushroom-<id>[_lod1|_lod2].glb). */
const GIANT_IDS: Record<string, string> = {
  a: 'dome-a',
  b: 'dome-b',
  c: 'dome-c',
  parasol: 'parasol',
  bell: 'bell',
  funnel: 'funnel',
};
/** Each type's stalk, suited to its cap like a real mushroom's (Azia): [top, base]. Place and age shift these a
 * little per giant (mushrooms.ts). The spotted one is cream, the parasol keeps Astra's purple, deeper at the foot. */
const STALKS: Record<string, [string, string]> = {
  a: ['#d2bdf6', '#8a6ed2'], // dome: pale lavender
  b: ['#f2e2c8', '#b89f84'], // tiered dome: bone white
  c: ['#f0a8cc', '#94557f'], // crooked dome: dusky rose-lilac
  parasol: ['#cbb4ef', '#7458b8'], // lavender-violet, deeper toward the base
  spotted: ['#f6dcb2', '#cfa676'], // warm off-white to beige
  bell: ['#b4ccf2', '#6a82c2'], // soft blue-grey
  funnel: ['#ffd0a2', '#d97c40'], // peach cream, amber at the base
};

/** Camera distances (m) where the giants switch to their lighter levels (Astra's contract). */
export const GIANT_LOD_AT = [0, 30, 60] as const;
/** Astra models are 20 m tall; ours live in a 1 m-tall space. */
const ASTRA_H = 20;
/** Below this fraction of the height, mesh that reaches outside the stem's circle is solid ground contact. */
const FOOT_H = 0.08;

/** The night look for a batch 1 giant: painted (map × vertex colour, violet shade, teal rim), and its undersides
 * self-lit, the warm glow under every cap; stems and cap tops stay lit by the scene (no glow over the trunk). */
/** Per-giant stalk colours, set just before each giant draws (mushrooms.ts puts them on the meshes' userData), so
 * every giant shares its type's one material and program. */
const uStalkTop = { value: new THREE_.Color(1, 1, 1) },
  uStalkBase = { value: new THREE_.Color(1, 1, 1) };
export function stalkTint(
  this: THREE_.Object3D,
  _r: unknown,
  _s: unknown,
  _c: unknown,
  _g: unknown,
  m: THREE_.Material,
): void {
  const st = this.userData.stalk as [THREE_.Color, THREE_.Color] | undefined;
  if (!st) return;
  uStalkTop.value.copy(st[0]);
  uStalkBase.value.copy(st[1]);
  (m as THREE_.Material & { uniformsNeedUpdate: boolean }).uniformsNeedUpdate = true;
}

/** How much each vertex is stalk (0..1), from its painted colour (texture × vertex colour: Astra paints every stalk
 * lavender-violet, caps red, purple, teal, green or orange) and where it is: nothing above a cap's own gill is stalk,
 * so the purple dome tops stay. `gills` in Astra's 20 m space; the first is the main cap. */
function stalkMask(mesh: THREE_.Mesh, img: ImageData | null, gills: THREE_.Vector3[], bell: boolean): void {
  const g = mesh.geometry,
    p = g.getAttribute('position'),
    c = g.getAttribute('color'),
    uv = g.getAttribute('uv');
  const out = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    if (gills.some((q, k) => y > q.y - 0.3 && Math.hypot(x - q.x, z - q.z) < (k === 0 && !bell ? 11 : 3.2)))
      continue;
    let r = c ? c.getX(i) : 1,
      gr = c ? c.getY(i) : 1,
      b = c ? c.getZ(i) : 1;
    if (img && uv) {
      const u = Math.min(img.width - 1, Math.max(0, Math.floor((((uv.getX(i) % 1) + 1) % 1) * img.width)));
      const v = Math.min(img.height - 1, Math.max(0, Math.floor((((uv.getY(i) % 1) + 1) % 1) * img.height)));
      const o = (v * img.width + u) * 4;
      r *= (img.data[o] ?? 0) / 255;
      gr *= (img.data[o + 1] ?? 0) / 255;
      b *= (img.data[o + 2] ?? 0) / 255;
    }
    const mx = Math.max(r, gr, b),
      mn = Math.min(r, gr, b),
      d = mx - mn;
    if (mx <= 0 || d / mx < 0.12) continue;
    let h = mx === r ? ((gr - b) / d) % 6 : mx === gr ? (b - r) / d + 2 : (r - gr) / d + 4;
    h = (h * 60 + 360) % 360;
    if (h > 225 && h < 335) out[i] = 1;
  }
  g.setAttribute('aStalk', new THREE_.BufferAttribute(out, 1));
}
function pixels(t: THREE_.Texture | null): ImageData | null {
  const im = t?.image as (CanvasImageSource & { width: number; height: number }) | undefined;
  if (!im?.width) return null;
  const cv = document.createElement('canvas');
  cv.width = im.width;
  cv.height = im.height;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  if (!cx) return null;
  cx.drawImage(im, 0, 0);
  return cx.getImageData(0, 0, im.width, im.height);
}

/** The gills light from inside (Azia's pick, option B of four): light seems to come through the gill plates, brightest
 * at the roots and stem top, fading to the cap edge; soft peach-rose turning lavender at the edge. Root, middle and edge
 * colours (sRGB), how strongly the gills light themselves, and how much Astra's painted gill lines show. `?gills=old`
 * keeps the painted gills as they were (the rollback). */
export const GILL_LOOK: { c: [string, string, string]; glow: number; lines: number } | null =
  /[?&]gills=old\b/.test(location.search)
    ? null
    : { c: ['#ffe0c8', '#f6a6b6', '#a68ee8'], glow: 1.5, lines: 0.6 };
/** One cap's underside for the gill look, in the model's own units: centre and radius. */
type GillCap = [number, number, number, number];
const glsl = (h: string): string => {
  const c = lin(h);
  return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`;
};
/** `under`: how much the underside lights itself (the Moonbell's painted gill stripes want less, so they stay lines). */
function giantMat(
  map: THREE_.Texture | null,
  under = 0.35,
  caps: GillCap[] = [],
): THREE_.MeshLambertMaterial {
  const m = painted(new THREE_.MeshLambertMaterial({ map, vertexColors: true }), {
    top: 0.45,
    selfLit: 0.4,
    rim: 0.35,
    rimColor: lin('#b8c8ff'),
    shade: lin('#2a2350'),
  });
  const prev = m.onBeforeCompile,
    prevKey = m.customProgramCacheKey();
  const look = GILL_LOOK && caps.length ? GILL_LOOK : null;
  m.customProgramCacheKey = () =>
    prevKey + 'under' + under + (look ? JSON.stringify(caps) + JSON.stringify(look) : '');
  m.onBeforeCompile = (sh, r) => {
    prev.call(m, sh, r);
    sh.uniforms.uStalkTop = uStalkTop;
    sh.uniforms.uStalkBase = uStalkBase;
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float aStalk;varying float vStalk;varying float vSY;',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvStalk = aStalk; vSY = position.y / 20.;',
      );
    if (look)
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vMP;varying float vMNy;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMP = position; vMNy = normal.y;');
    // the stalk keeps its painted light and shade, takes this giant's colour: the base colour at the foot, the top
    // colour from about half its height
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying float vStalk;varying float vSY;uniform vec3 uStalkTop,uStalkBase;',
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        { vec3 tint = mix(uStalkBase, uStalkTop, smoothstep(0.02, 0.5, vSY));
          float l = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722)), lt = dot(tint, vec3(.2126, .7152, .0722));
          vec3 c = tint * (l / max(lt, 1e-3)) * 1.05; c /= max(1., max(c.r, max(c.g, c.b)));
          diffuseColor.rgb = mix(diffuseColor.rgb, c, vStalk * .92); }`,
      );
    if (!look) {
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <opaque_fragment>',
        `outgoingLight += diffuseColor.rgb * ${under.toFixed(2)} * smoothstep(-0.15, -0.75, vWN.y);
        #include <opaque_fragment>`,
      );
      return;
    }
    // the gill look: where a fragment is under a cap (t: 0 at the stem, 1 at the edge), the painted gill lines stay
    // as shape, the colour comes from inside: a dim plate colour, and light added deepest at the roots
    const capsGlsl = caps
      .map(
        ([x, y, z, r]) =>
          `gillCap(vec3(${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}),${r.toFixed(3)},gm,gt);`,
      )
      .join('');
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vMP;varying float vMNy;
        void gillCap(vec3 g, float r, inout float m, inout float t) {
          float d = length(vMP.xz - g.xz) / r;
          float k = (1. - smoothstep(.95, 1.08, d)) * smoothstep(g.y - .12 * r, g.y - .02 * r, vMP.y)
            * (1. - smoothstep(g.y + .7 * r, g.y + .95 * r, vMP.y)) * (1. - smoothstep(.15, .5, vMNy));
          if (k > m) { m = k; t = d; }
        }
        vec3 gillRamp(float t) {
          return t < .55 ? mix(${glsl(look.c[0])}, ${glsl(look.c[1])}, t / .55)
                         : mix(${glsl(look.c[1])}, ${glsl(look.c[2])}, (t - .55) / .45);
        }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float gm = 0., gt = 1.;
        ${capsGlsl}
        float gl = smoothstep(.15, .75, dot(diffuseColor.rgb, vec3(.2126, .7152, .0722)));
        float lines = mix(1., .25 + .75 * gl, ${look.lines.toFixed(2)});
        vec3 gc = gillRamp(clamp(gt, 0., 1.));
        diffuseColor.rgb = mix(diffuseColor.rgb, gc * .5 * lines, gm);
        totalEmissiveRadiance += gc * ${look.glow.toFixed(2)} * (.25 + 1.6 * pow(1. - clamp(gt, 0., 1.), 1.4)) * lines * gm;`,
      )
      .replace(
        '#include <opaque_fragment>',
        `outgoingLight += diffuseColor.rgb * ${under.toFixed(2)} * smoothstep(-0.15, -0.75, vWN.y) * (1. - gm);
        #include <opaque_fragment>`,
      );
  };
  return m;
}

/** A giant's cap undersides in its model's own units (the main cap's radius from the mesh; the side caps' are a guess,
 * 40% of it), for the gill look. */
function capsOf(info: Omit<ModelInfo, 'root'>, h: number): GillCap[] {
  const R = (info.capR ?? 0) * h;
  return [info.gill, ...(info.gills ?? [])].flatMap((g, i) =>
    g ? [[g.x * h, g.y * h, g.z * h, i === 0 ? R : R * 0.4] as GillCap] : [],
  );
}
/** What a batch 1 giant offers, from its level-0 mesh and markers, in its 1 m-tall space. */
function measureGiant(scene: THREE_.Object3D, srcH = ASTRA_H): Omit<ModelInfo, 'root'> {
  scene.updateMatrixWorld(true);
  const k = 1 / srcH;
  const marks: Record<string, THREE_.Object3D> = {};
  scene.traverse((o) => {
    const n = String(o.userData.name ?? o.name);
    if (/^(stem|gill|light_hook_)/.test(n)) marks[n] = o;
  });
  const stem = marks.stem,
    gill0 = marks.gill;
  if (!stem || !gill0) throw new Error('giant: no stem or gill marker');
  const stemR = stem.scale.x * k;
  const gill = gill0.getWorldPosition(new THREE_.Vector3()).multiplyScalar(k);
  const gills = Object.entries(marks)
    .filter(([n]) => n.startsWith('gill') && n !== 'gill')
    .map(([, o]) => o.getWorldPosition(new THREE_.Vector3()).multiplyScalar(k));
  // the cap: how far the mesh reaches at and above the main underside
  let capR = 0;
  const feetPts: [number, number][] = [];
  const v = new THREE_.Vector3();
  scene.traverse((o) => {
    if (!(o instanceof THREE_.Mesh)) return;
    const p = o.geometry.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).multiplyScalar(k);
      if (v.y >= gill.y - 0.01) capR = Math.max(capR, Math.hypot(v.x - gill.x, v.z - gill.z));
      if (v.y < FOOT_H && Math.hypot(v.x, v.z) > stemR * 1.8) feetPts.push([v.x, v.z]);
    }
  });
  // ground contact outside the stem's circle: cluster on a 0.05 grid, one circle per cluster (at most 6, biggest)
  const cell = new Map<string, [number, number][]>();
  for (const q of feetPts) {
    const key = `${Math.floor(q[0] / 0.05)},${Math.floor(q[1] / 0.05)}`;
    const c = cell.get(key) ?? [];
    c.push(q);
    cell.set(key, c);
  }
  const seen = new Set<string>(),
    clusters: [number, number][][] = [];
  for (const key of cell.keys()) {
    if (seen.has(key)) continue;
    const grp: [number, number][] = [],
      stack = [key];
    seen.add(key);
    while (stack.length) {
      const c = stack.pop() as string;
      grp.push(...(cell.get(c) ?? []));
      const [cx, cz] = c.split(',').map(Number) as [number, number];
      for (let dx = -1; dx <= 1; dx++)
        for (let dz = -1; dz <= 1; dz++) {
          const n = `${cx + dx},${cz + dz}`;
          if (cell.has(n) && !seen.has(n)) {
            seen.add(n);
            stack.push(n);
          }
        }
    }
    if (grp.length >= 12) clusters.push(grp);
  }
  const feet = clusters
    .sort((a, b) => b.length - a.length)
    .slice(0, 6)
    .map((g): [number, number, number] => {
      const x = g.reduce((s, q) => s + q[0], 0) / g.length,
        z = g.reduce((s, q) => s + q[1], 0) / g.length;
      return [x, z, Math.max(0.01, ...g.map((q) => Math.hypot(q[0] - x, q[1] - z)))];
    });
  const hooks: Record<string, THREE_.Vector3> = {};
  for (const [n, o] of Object.entries(marks))
    if (n.startsWith('light_hook_')) hooks[n] = o.getWorldPosition(new THREE_.Vector3()).multiplyScalar(k);
  return { gill, gills, capR, stemR, feet, hooks };
}

/** Astra's batch 1 giants: three levels of detail each (switching at GIANT_LOD_AT), measured from level 0. */
const lods3 = ['', '_lod1', '_lod2'];
async function loadGiants(L: GLTFLoaderT): Promise<Models> {
  const out: Models = {};
  await Promise.all(
    Object.entries(GIANT_IDS).map(async ([name, id]) => {
      const gl = await Promise.all(
        lods3.map((l) => L.loadAsync(`assets/models/giants/giant-mushroom-${id}${l}.glb`)),
      );
      const first = gl[0];
      if (!first) throw new Error(`giant ${id}: no level 0`);
      // measured before it is wrapped and scaled, so the 1/20 applies once
      const info = measureGiant(first.scene);
      const gillsAstra = [info.gill, ...(info.gills ?? [])].map((q) =>
        (q ?? new THREE_.Vector3()).clone().multiplyScalar(ASTRA_H),
      );
      const lod = new THREE_.LOD();
      gl.forEach((g, i) => {
        g.scene.traverse((o) => {
          if (!(o instanceof THREE_.Mesh)) return;
          const m = o.material as GltfMaterial;
          stalkMask(o, pixels(m.map), gillsAstra, name === 'bell');
          o.material = giantMat(m.map, 0.35, capsOf(info, ASTRA_H));
          o.onBeforeRender = stalkTint;
        });
        const w = new THREE_.Group();
        w.add(g.scene);
        w.scale.setScalar(1 / ASTRA_H);
        // LOD distances are world metres from the camera (three measures between world positions, not scaled)
        lod.addLevel(w, GIANT_LOD_AT[i] ?? 0);
      });
      const st = STALKS[name] ?? ['#dccff3', '#9a86cf'];
      out[name] = { root: lod, ...info, stalk: [lin(st[0]), lin(st[1])] };
    }),
  );
  out.spotted = await loadMoonbell(L);
  return out;
}

/** Astra's Moonbell stands where the red spotted giants stood (Azia): a squat blue giant, 5.5 m at its own scale
 * (Astra's moonbell delivery: pivot at the ground, 3 levels of detail at 0/30/60 m, stem, gill, gill.001/.002 and
 * light_hook markers). Its own paint: no stalk tint. Its stem marker (1.35 m) is the whole flared foot, so that is the
 * collider as it is (the batch 1 giants' stem markers are the bare stalk, which mushrooms.ts widens by 1.8). */
export const MOONBELL_H = 5.5;
/** Level 0 is Astra's original (12,938 triangles): her 6,000-triangle level 0 lost the painted gill stripes in the
 * reduction. Same pivot and bounds; the markers are read from her level 1, which has them all. */
const MB_FILES = ['moonbell-original', 'moonbell_lod1', 'moonbell_lod2'];
const MB_SRC_H = 5.505, // the model's height above its pivot (metres)
  MB_UNDER = 0.08;
async function loadMoonbell(L: GLTFLoaderT): Promise<ModelInfo> {
  const gl = await Promise.all(MB_FILES.map((f) => L.loadAsync(`assets/models/moonbell/${f}.glb`)));
  const marked = gl[1];
  if (!marked) throw new Error('moonbell: no level 1');
  const info = measureGiant(marked.scene, MB_SRC_H);
  const lod = new THREE_.LOD();
  gl.forEach((g, i) => {
    g.scene.traverse((o) => {
      if (!(o instanceof THREE_.Mesh)) return;
      const n = o.geometry.getAttribute('position').count;
      o.geometry.setAttribute('aStalk', new THREE_.BufferAttribute(new Float32Array(n), 1));
      o.material = giantMat(null, MB_UNDER, capsOf(info, MB_SRC_H));
    });
    const w = new THREE_.Group();
    w.add(g.scene);
    w.scale.setScalar(1 / MB_SRC_H);
    lod.addLevel(w, GIANT_LOD_AT[i] ?? 0);
  });
  // one circle for the whole foot (the flare is one piece, not separate feet)
  return { root: lod, ...info, stemR: info.stemR / 1.8, feet: [], fixedH: MOONBELL_H };
}

export function initModels1(): void {
  // hand-painted models made in Blender (tools/blender, assets/). If they can't load (offline, opened as a file),
  // the procedural mushrooms are used instead so the game always works.
  G.MODELS = null;
  KIT = null;
  REEF = null;
  BOARD = null;
  G.REEFM = [];
}
export { KIT, REEF, BOARD };
