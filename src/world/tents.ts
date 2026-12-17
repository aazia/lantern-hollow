// Tents (survival.md §16.2, §16.11): every settler and NPC lives in one. Built from the settler
// record's `tent: { shape, canvas }` (shared/settler.ts), two draw calls each:
//   the canvas (greyscale painted detail × the canvas colour) and the gear (poles, pegs, cords,
//   bedroll). Models: assets/models/tents.glb (tools/assets/tents.mjs): the tents repainted by Azia with
//   Astra (assets/src/astra/tents/, a greyscale cloth map × COLOR_0 × the canvas colour), each with a
//   LOD1 and LOD2, plus the claim pieces from tools/blender/tent.py.
// Also the claim flow's visuals: the preview ring while choosing a spot, the marker that stands
// on a claim until dawn, and clearing the plants inside claimed circles (clearClaims).
// The client decides when; the server decides whether a spot is valid.
import * as THREE from 'three';
import { painted } from '../art/painted.js';
import { TENT_CANVAS, TENT_SHAPES } from '../../shared/settler.ts';
import RULES from '../../content/rules/tents.json' with { type: 'json' };

export type TentShape = (typeof TENT_SHAPES)[number];
export interface TentLook {
  shape: string;
  canvas: string;
}
/**
 * Mesh geometries from tents.glb, by name (tent_<shape>_canvas, tent_<shape>_gear, *_lod1, *_lod2, claim_*,
 * the furniture inside_<item>, inside_<item>_lod1, and Astra's claim stake stake_wood|canvas[_lod1|_lod2]). A painted geometry carries its paint sheet in userData.map.
 */
export type TentKit = Record<string, THREE.BufferGeometry>;
export const TENT_RULES = RULES;

/**
 * A float copy of a quantized attribute. The game's tents.glb is meshopt-compressed, which stores
 * positions as normalised int16 in −1..1 with the real size in the node's transform; baking that
 * transform into the int16 array would clamp every value to ±1 and squash the tent.
 */
function floatCopy(a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): THREE.BufferAttribute {
  const n = a.itemSize,
    out = new Float32Array(a.count * n);
  for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++) out[i * n + k] = a.getComponent(i, k);
  return new THREE.BufferAttribute(out, n);
}

/** Read the tents model into geometries by mesh name (call once; pass a GLTFLoader). */
export async function loadTents(
  loader: { loadAsync(url: string): Promise<{ scene: THREE.Object3D }> },
  url = 'assets/models/tents.glb',
): Promise<TentKit> {
  const g = await loader.loadAsync(url);
  const kit: TentKit = {};
  g.scene.updateMatrixWorld(true);
  g.scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const geo = m.geometry.clone();
    for (const name of ['position', 'normal']) {
      const a = geo.getAttribute(name);
      if (a && !(a.array instanceof Float32Array)) geo.setAttribute(name, floatCopy(a));
    }
    geo.applyMatrix4(m.matrixWorld);
    // tent.py's tents were authored door +Y in Blender = −Z here, so turn them to +Z; Astra's are already +Z
    if (m.name.startsWith('tent_') && m.userData.door !== '+z') geo.rotateY(Math.PI);
    const map = (m.material as THREE.MeshStandardMaterial).map;
    if (map && /^(tent|inside)_/.test(m.name)) geo.userData.map = map; // sRGB, as GLTFLoader marks base colour
    kit[m.name.replace(/_\d+$/, '')] = geo;
  });
  return kit;
}

/** The settler's shape, or ridge if it is unknown. */
export const tentShape = (s: string): TentShape =>
  (TENT_SHAPES as readonly string[]).includes(s) ? (s as TentShape) : 'ridge';

/** The nearest of the curated canvas swatches (a bad or old record still draws in the hollow's colours). */
export function tentCanvas(hex: string): string {
  const want = /^#[0-9a-f]{6}$/i.test(hex) ? new THREE.Color(hex) : null;
  if (!want) return TENT_CANVAS[0].hex;
  let best: string = TENT_CANVAS[0].hex,
    d = Infinity;
  for (const c of TENT_CANVAS) {
    const x = new THREE.Color(c.hex);
    const e = (x.r - want.r) ** 2 + (x.g - want.g) ** 2 + (x.b - want.b) ** 2;
    if (e < d) {
      d = e;
      best = c.hex;
    }
  }
  return best;
}

const WARM = new THREE.Color('#ffa65a');
const mats = new Map<string, THREE.Material>();
const paintOf = (geo?: THREE.BufferGeometry): THREE.Texture | null =>
  (geo?.userData.map as THREE.Texture) ?? null;
/**
 * One material per canvas colour, lit state and paint sheet, shared by every tent: a camp stays a few
 * programs. The neutral cloth paint (map × vertex colour) is multiplied by the owner's colour.
 */
function canvasMaterial(hex: string, lit: boolean, map: THREE.Texture | null = null): THREE.Material {
  const key = `${hex}|${lit ? 1 : 0}|${map?.uuid ?? ''}`;
  let m = mats.get(key);
  if (!m) {
    const l = new THREE.MeshLambertMaterial({ vertexColors: true, color: hex, map, side: THREE.DoubleSide });
    // someone home at night: the canvas glows from inside, warm through the cloth
    if (lit) {
      l.emissive = new THREE.Color(hex).lerp(WARM, 0.35); // keeps the canvas's own colour, warmed
      l.emissiveIntensity = 0.28;
    }
    m = painted(l, { top: 0.35, selfLit: 0.35, rim: 0.25 });
    mats.set(key, m);
  }
  return m;
}
const gearMats = new Map<string, THREE.Material>();
/** The gear keeps its own colours (vertex colour × its paint sheet), one material per sheet. */
function gearMaterial(map: THREE.Texture | null = null): THREE.Material {
  const key = map?.uuid ?? '';
  let m = gearMats.get(key);
  if (!m) {
    m = painted(new THREE.MeshLambertMaterial({ vertexColors: true, map }), {
      top: 0.35,
      selfLit: 0.4,
      rim: 0.2,
    });
    gearMats.set(key, m);
  }
  return m;
}

let poolGeo: THREE.CircleGeometry | null = null,
  poolMat: THREE.MeshBasicMaterial | null = null;
/** A warm pool of light on the ground at the door: the look of a lamp inside, without a real light. */
function lightPool(): THREE.Mesh {
  if (!poolMat) {
    const c = typeof document === 'undefined' ? null : document.createElement('canvas');
    if (c) c.width = c.height = 64;
    const x = c?.getContext('2d');
    if (x) {
      const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,150,70,0.38)');
      gr.addColorStop(1, 'rgba(255,140,60,0)');
      x.fillStyle = gr;
      x.fillRect(0, 0, 64, 64);
    }
    poolMat = new THREE.MeshBasicMaterial({
      map: c ? new THREE.CanvasTexture(c) : null,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    poolGeo = new THREE.CircleGeometry(0.7, 20).rotateX(-Math.PI / 2);
  }
  const m = new THREE.Mesh(poolGeo ?? undefined, poolMat);
  m.name = 'tentPool';
  m.position.set(0, 0.02, 0.55);
  m.renderOrder = 2;
  return m;
}

const tentScale = (s?: number): number => Math.min(2.2, Math.max(0.8, s ?? 1)); // the cast's big folk (Bagel) get a bigger tent

/**
 * A tent from a settler's record, at one level of detail (1 and 2: about a third and a tenth of the triangles).
 * The door faces +Z; turn the group to face it. Ground it with group.position.y = H(x, z).
 */
export function buildTent(
  kit: TentKit,
  look: TentLook,
  opts: { lod?: 0 | 1 | 2; lit?: boolean; scale?: number } = {},
): THREE.Group {
  const shape = tentShape(look.shape),
    hex = tentCanvas(look.canvas),
    // the finest level the file has at or below the one asked for (the pre-repaint ?props=old file stops at LOD1)
    sfx =
      ['_lod2', '_lod1', ''].slice(2 - (opts.lod ?? 0)).find((x) => kit[`tent_${shape}_canvas${x}`]) ?? '';
  const canvasGeo = kit[`tent_${shape}_canvas${sfx}`],
    gearGeo = kit[`tent_${shape}_gear${sfx}`];
  const g = new THREE.Group();
  g.name = `tent:${shape}`;
  g.userData.tent = { shape, canvas: hex, lit: false, map: paintOf(canvasGeo) };
  g.scale.setScalar(tentScale(opts.scale));
  if (canvasGeo) {
    const c = new THREE.Mesh(canvasGeo, canvasMaterial(hex, false, paintOf(canvasGeo)));
    c.name = 'canvas';
    g.add(c);
  }
  if (gearGeo) {
    const m = new THREE.Mesh(gearGeo, gearMaterial(paintOf(gearGeo)));
    m.name = 'gear';
    g.add(m);
  }
  if (opts.lit) setTentLit(g, true);
  return g;
}

/**
 * A tent that switches its level of detail with distance (content/rules/tents.json `lod`, times its scale):
 * the three levels share materials, so a camp stays a few programs. Still two draw calls a tent.
 */
export function buildTentLOD(
  kit: TentKit,
  look: TentLook,
  opts: { lit?: boolean; scale?: number } = {},
): THREE.LOD {
  const lod = new THREE.LOD();
  const s = tentScale(opts.scale);
  const [near = 20, far = 50] = RULES.lod;
  for (const [level, from] of [
    [0, 0],
    [1, near],
    [2, far],
  ] as const) {
    const g = buildTent(kit, look, { lod: level });
    g.scale.setScalar(1); // the LOD carries the scale
    lod.addLevel(g, from * s);
    if (level === 0) lod.userData.tent = { ...(g.userData.tent as object) };
  }
  lod.name = `tent:${tentShape(look.shape)}`;
  lod.scale.setScalar(s);
  if (opts.lit) setTentLit(lod, true);
  return lod;
}

/** Someone is home (or asleep) at night: the canvas glows and a warm pool lies at the door. */
export function setTentLit(tent: THREE.Object3D, on: boolean): void {
  const t = tent.userData.tent as { canvas: string; lit: boolean; map: THREE.Texture | null } | undefined;
  if (!t || t.lit === on) return;
  t.lit = on;
  tent.traverse((o) => {
    if (o.name === 'canvas')
      (o as THREE.Mesh).material = canvasMaterial(t.canvas, on, paintOf((o as THREE.Mesh).geometry));
  });
  const pool = tent.getObjectByName('tentPool');
  if (on && !pool) tent.add(lightPool());
  if (!on && pool) pool.removeFromParent();
}

let cordMat: THREE.Material | null = null;
type Ground = (x: number, z: number) => number;
const flat: Ground = () => 0;

/** A ring of n points round (x, z) at radius r, lifted onto the ground. */
function ring(x: number, z: number, r: number, n: number, ground: Ground, lift: number): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2,
      px = x + Math.cos(a) * r,
      pz = z + Math.sin(a) * r;
    out.push(new THREE.Vector3(Math.cos(a) * r, ground(px, pz) - ground(x, z) + lift, Math.sin(a) * r));
  }
  return out;
}

/**
 * While the player chooses a spot (A → "Pitch tent here"): a soft ring showing the claim radius
 * that hugs the ground, with a ghost of their tent in the middle. setValid turns it warm (a good
 * spot) or dim violet (not here). moveTo re-fits it to the ground at a new spot.
 */
export function claimPreview(
  kit: TentKit,
  look: TentLook,
  radius = RULES.claimRadius,
  ground: Ground = flat,
) {
  const object = new THREE.Group();
  object.name = 'claimPreview';
  const ringMat = new THREE.MeshBasicMaterial({
    color: '#ffc27a',
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const ghostMat = new THREE.MeshBasicMaterial({
    color: '#ffd9a8',
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  let band: THREE.Mesh | null = null;
  const ghost = buildTent(kit, look, { lod: 1 });
  ghost.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = ghostMat;
  });
  object.add(ghost);
  const fit = (x: number, z: number) => {
    if (band) {
      band.geometry.dispose();
      band.removeFromParent();
    }
    const pts = ring(x, z, radius, 64, ground, 0.03);
    band = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 96, 0.025, 5, true),
      ringMat,
    );
    band.renderOrder = 3;
    object.add(band);
    object.position.set(x, ground(x, z), z);
  };
  fit(0, 0);
  return {
    object,
    moveTo: fit,
    setValid(ok: boolean) {
      ringMat.color.set(ok ? '#ffc27a' : '#8a5a9a');
      ghostMat.color.set(ok ? '#ffd9a8' : '#6a4a7a');
      ghostMat.opacity = ok ? 0.28 : 0.16;
    },
    dispose() {
      band?.geometry.dispose();
      ringMat.dispose();
      ghostMat.dispose();
    },
  };
}

/**
 * Astra's claim stake (made by Azia with Astra): a wood stake with a pennant in the owner's canvas colour, at its
 * own size (0.36 m), lighter past 20 m and 50 m like the tents. Null when the tents file has none (?props=old).
 */
export function claimStake(kit: TentKit, canvas: string): THREE.LOD | null {
  if (!kit.stake_wood || !kit.stake_canvas) return null;
  const lod = new THREE.LOD();
  const [near = 20, far = 50] = RULES.lod;
  for (const [suffix, from] of [
    ['', 0],
    ['_lod1', near],
    ['_lod2', far],
  ] as const) {
    const wood = kit[`stake_wood${suffix}`] ?? kit.stake_wood,
      cloth = kit[`stake_canvas${suffix}`] ?? kit.stake_canvas;
    const g = new THREE.Group();
    g.add(
      new THREE.Mesh(wood, gearMaterial()),
      new THREE.Mesh(cloth, canvasMaterial(tentCanvas(canvas), false)),
    );
    lod.addLevel(g, from);
  }
  lod.name = 'claimStake';
  return lod;
}

/**
 * The marker standing on a claim until dawn (§16.2): pegs round the claim circle with a cord
 * between them, and at the middle Astra's claim stake in the settler's canvas colour (tent.py's flag on a
 * stick when the tents file has no stake, ?props=old).
 */
export function claimMarker(
  kit: TentKit,
  look: TentLook,
  x: number,
  z: number,
  radius = RULES.claimRadius,
  ground: Ground = flat,
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'claimMarker';
  g.position.set(x, ground(x, z), z);
  const pegGeo = kit.claim_peg;
  const posts = ring(x, z, radius, 8, ground, 0).slice(0, 8);
  if (pegGeo) {
    const pegs = new THREE.InstancedMesh(pegGeo, gearMaterial(), posts.length);
    posts.forEach((p, i) => pegs.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x, p.y, p.z)));
    g.add(pegs);
  }
  const cordPts = posts.map((p) => p.clone().add(new THREE.Vector3(0, 0.13, 0)));
  const cord = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cordPts, true, 'catmullrom', 0.2), 64, 0.008, 4, true),
    (cordMat ??= painted(new THREE.MeshLambertMaterial({ color: '#e8d6aa' }), { selfLit: 0.5, rim: 0.2 })),
  );
  g.add(cord);
  const stake = claimStake(kit, look.canvas);
  if (stake) {
    g.add(stake);
    return g;
  }
  const flag = new THREE.Group(); // a flag on a stick at the middle, big enough to spot from the path
  if (kit.claim_stick) flag.add(new THREE.Mesh(kit.claim_stick, gearMaterial()));
  if (kit.claim_flag)
    flag.add(new THREE.Mesh(kit.claim_flag, canvasMaterial(tentCanvas(look.canvas), false)));
  flag.scale.setScalar(1.6);
  g.add(flag);
  return g;
}

// ---------- clearing claimed ground (§16.2: at dawn the claimed area is cleared) ----------
/** Up to this many claimed circles clear the plants under them (50 accounts and the cast fit). */
export const MAX_CLEARINGS = 64;
/** Shared by every plant material that opts in: xz centre and radius per circle, count in .w of the last. */
export const clearings = {
  uClear: { value: Array.from({ length: MAX_CLEARINGS }, () => new THREE.Vector3(0, 0, 0)) },
  uClearN: { value: 0 },
};
const clearingSources = new Map<string, { x: number; z: number; r: number }[]>();
/**
 * Set one source's cleared circles ({x, z, r}): 'camps' (the claims, the default) or 'memorials' (the ground round
 * each memorial tree). Camps come first; extras past MAX_CLEARINGS are ignored. Returns how many are cleared.
 */
export function clearClaims(circles: { x: number; z: number; r: number }[], source = 'camps'): number {
  clearingSources.set(source, circles);
  const all = [...(clearingSources.get('camps') ?? [])];
  for (const [k, list] of clearingSources) if (k !== 'camps') all.push(...list);
  const n = Math.min(all.length, MAX_CLEARINGS);
  for (let i = 0; i < n; i++) {
    const c = all[i];
    if (c) clearings.uClear.value[i]?.set(c.x, c.z, c.r);
  }
  clearings.uClearN.value = n;
  return n;
}
/**
 * Make a plant material skip whatever stands inside a claimed circle: an instance (by its root)
 * or a vertex there collapses to a point, so nothing is drawn and no geometry is rebuilt.
 */
export function clearable<M extends THREE.Material>(mat: M): M {
  const prev = mat.onBeforeCompile.bind(mat),
    prevKey = mat.customProgramCacheKey.bind(mat);
  mat.customProgramCacheKey = () => prevKey() + '|clear';
  mat.onBeforeCompile = (s, r) => {
    prev(s, r);
    s.uniforms.uClear = clearings.uClear;
    s.uniforms.uClearN = clearings.uClearN;
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\nuniform vec3 uClear[${MAX_CLEARINGS}]; uniform int uClearN;`,
      )
      .replace(
        '#include <project_vertex>',
        `{
        #ifdef USE_INSTANCING
          vec3 root = (modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xyz;
        #else
          vec3 root = (modelMatrix * vec4(transformed, 1.)).xyz;
        #endif
          bool gone = false;
          for (int i = 0; i < ${MAX_CLEARINGS}; i++) { if (i >= uClearN) break;
            if (distance(root.xz, uClear[i].xy) < uClear[i].z) gone = true; }
          if (gone) transformed = vec3(0.); }  // every vertex at one point: the triangle is not drawn
        #include <project_vertex>`,
      );
  };
  return mat;
}
