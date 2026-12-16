// Flowers and small growth: lavender and coral blooms, little mushrooms and the fairy ring, puffballs, the arrival bank, lantern flowers, dandelions, orb pods.
// (Split from the single-file client in P2; behaviour unchanged.)
import type * as THREE from 'three';
import { painted } from '../art/painted.js';
import {
  clearOfPaths,
  colliders,
  glowPts,
  inst,
  plantMat,
  solidMat,
  tints,
  type InstItem,
} from '../render/materials.ts';
import { orbMat } from '../render/textures.ts';
import { FOLIAGE, thin } from './foliage.ts';
import { KIT } from './models.ts';
import { shroomTops } from './mushrooms.ts';
import { addGrowth, growthOn, hash01, scaleFor, type GrowthItem } from './growth.ts';
import {
  C,
  DANCE,
  H,
  R,
  SX,
  SZ,
  T,
  V,
  WY,
  at,
  bankPt,
  inClear,
  pal,
  pick,
  rand,
  type RGB,
} from './terrain.ts';

/** A little mushroom's cap: always has a height scale and a colour. */
type Cap = InstItem & { sy: number; c: THREE.Color };
/** Half the widest horizontal extent of a kit piece at scale 1 (a collider's radius per unit of scale). */
function halfWidth(g: THREE.BufferGeometry): number {
  g.computeBoundingBox();
  const b = g.boundingBox;
  return b ? Math.max(b.max.x - b.min.x, b.max.z - b.min.z) / 2 : 0;
}
/** Height of a kit piece at scale 1. */
function tall(g: THREE.BufferGeometry): number {
  g.computeBoundingBox();
  const b = g.boundingBox;
  return b ? b.max.y - b.min.y : 0;
}
/** A colour times k (each channel). */
const times = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];
/** Kit plants as Astra's (batch 2): the same foot, tilt and turn, one uniform scale from the old plant's height. */
function asGrowth(
  items: InstItem[],
  id: Parameters<typeof scaleFor>[0],
  kitH: number,
  thin = false,
): GrowthItem[] {
  return items.map((it) => ({
    x: it.x,
    y: it.y,
    z: it.z,
    s: scaleFor(id, kitH * (it.sy ?? it.sx)),
    rx: it.rx,
    ry: it.ry ?? hash01(it.x, it.z, 5) * 6.28,
    rz: it.rz,
    c: it.c,
    thin,
  }));
}
/** The scattered small mushrooms' cap tints (never red: the pickable lantern-giant is red; Azia via the PM). */
const CAP_TINTS = ['#c8a8ff', '#ffc8a0', '#8fe0d8', '#f4e8d2'];

let lanternSpots: THREE.Vector3[];
export function initFlowers1(): void {
  // lavender spikes and pink coral blooms
  {
    const items = [];
    for (let k = 0; k < 150; k++) {
      const [cx, cz] = bankPt(1.5, 22);
      for (let i = 0; i < rand(10, 22); i++) {
        const x = cx + rand(-2.5, 2.5),
          z = cz + rand(-2.5, 2.5),
          y = H(x, z);
        if (y < WY || inClear(x, z)) continue;
        items.push({
          x,
          y,
          z,
          sx: rand(1.2, 2.2),
          sy: rand(2, 4.2),
          rx: rand(-0.15, 0.15),
          rz: rand(-0.15, 0.15),
          c: C(pick(['#8a5ae0', '#a070f0', '#6a48c8', '#b48af5'])),
        });
      }
    }
    if (KIT) {
      const drawn = thin(items, 'spikes').map((it) => ({
        ...it,
        sx: it.sx * 0.8,
        sy: it.sy * 0.45,
        c: tints(['#ffffff', '#e8e0ff', '#ffe8f8']),
      }));
      if (growthOn())
        addGrowth('lavender-spike', asGrowth(drawn, 'lavender-spike', tall(KIT.spike)), {
          sway: tall(KIT.spike) * 0.04,
        });
      else inst(KIT.spike, plantMat('spikeK', 0.04, { selfLit: 0.45 }), drawn);
    } else {
      const g = new T.ConeGeometry(0.08, 0.6, 6, 4);
      g.translate(0, 0.3, 0);
      inst(
        g,
        new T.MeshLambertMaterial({ emissive: C('#3a1a78'), emissiveIntensity: 0.8 }),
        thin(items, 'spikes'),
      );
    }
  }
  {
    const items = [];
    for (let k = 0; k < 100; k++) {
      const near = k < 14;
      const [cx, cz] = near ? bankPt(1.5, 10, rand(110, 126), -1) : bankPt(1.5, 20);
      for (let i = 0; i < rand(14, 26); i++) {
        const x = cx + rand(-1.8, 1.8),
          z = cz + rand(-1.8, 1.8),
          y = H(x, z);
        if (y < WY || inClear(x, z)) continue;
        items.push({
          x,
          y: y + rand(0.1, 1),
          z,
          sx: rand(0.8, 1.8),
          c: C(pick(['#ff4a6a', '#ff6a9a', '#e0306a', '#ff8ab0'])),
        });
      }
    }
    if (KIT) {
      const drawn = items
        .filter((_, i) => i % 6 === 0)
        .map((it) => ({
          ...it,
          y: H(it.x, it.z) - 0.02,
          sx: it.sx * 0.85,
          ry: R() * 6,
          c: tints(['#ffffff', '#fff0f4', '#ffe4ec']),
        }));
      if (growthOn())
        addGrowth('coral-bloom', asGrowth(drawn, 'coral-bloom', tall(KIT.blooms)), {
          sway: tall(KIT.blooms) * 0.03,
        });
      else inst(KIT.blooms, plantMat('bloomK', 0.03, { selfLit: 0.5 }), drawn);
    } else
      inst(
        new T.IcosahedronGeometry(0.12, 1),
        new T.MeshLambertMaterial({ emissive: C('#6a1030'), emissiveIntensity: 0.9 }),
        items,
      );
  }
  // little mushrooms (still bigger than you) in three shapes, plus the fairy ring
  {
    const st: InstItem[] = [],
      caps: [Cap[], Cap[], Cap[]] = [[], [], []],
      stS: InstItem[] = [],
      capS: Cap[] = [];
    // each little mushroom whole (for Astra's embercaps): foot, height, cap radius, tilt, shape, solid, in the ring
    const smalls: {
      x: number;
      y: number;
      z: number;
      h: number;
      r: number;
      tilt: number;
      ty: number;
      solid: boolean;
    }[] = [];
    let ring = false;
    const ringIdx = new Set<number>();
    const addSmall = (
      x: number,
      z: number,
      h: number,
      r: number,
      col: RGB,
      glow: boolean,
      ty: number,
    ): void => {
      const y = H(x, z);
      if (y < WY) return;
      const tilt = rand(-0.2, 0.2);
      // tall enough to be solid to a 1 m settler (content/world/foliage.json solidFrom): own meshes, a collider
      const solid = h >= FOLIAGE.solidFrom && clearOfPaths(x, z);
      (solid ? stS : st).push({ x, y, z, sx: r * 0.25, sy: h, rz: tilt, c: C('#d8d0e0') });
      if (ring) ringIdx.add(smalls.length);
      smalls.push({ x, y, z, h, r, tilt, ty, solid });
      const tx = x - Math.sin(tilt) * h,
        ty2 = y + Math.cos(tilt) * h;
      (solid ? capS : at(caps, ty)).push({
        x: tx,
        y: ty2,
        z,
        sx: r * (ty === 2 ? 1.4 : 1),
        sy: r * (ty === 1 ? 1.1 : ty === 2 ? 0.22 : 0.45),
        rz: tilt,
        c: new T.Color(...col).multiplyScalar(0.8),
      });
      if (glow) glowPts.push([tx, ty2, z, col[0] * 0.25, col[1] * 0.25, col[2] * 0.25, r * 3.5]);
    };
    const cols: RGB[] = [
      [1.8, 0.6, 1],
      [2, 0.9, 0.4],
      [1.2, 0.8, 1.8],
      [1.6, 1.4, 1.3],
      [0.4, 1.4, 2],
      [0.5, 2, 1],
      [2.2, 0.4, 0.4],
    ];
    for (let i = 0; i < 800; i++) {
      let x: number, z: number;
      if (R() < 0.5) {
        const b = pick(shroomTops);
        x = b.p.x + rand(-b.r, b.r);
        z = b.p.z + rand(-b.r, b.r);
      } else [x, z] = bankPt(1.5, 25);
      if (inClear(x, z)) continue;
      const h = rand(0.4, 3.2);
      addSmall(x, z, h, rand(0.25, 0.25 + h * 0.35), pick(cols), R() < 0.35, Math.floor(R() * 3));
    }
    ring = true;
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * 6.283,
        x = DANCE[0] + Math.cos(a) * 3.4,
        z = DANCE[1] + Math.sin(a) * 3.4;
      addSmall(x, z, rand(0.35, 0.7), rand(0.25, 0.4), times(pal(i / 26), 2.2), true, i % 3);
    }
    ring = false;
    if (KIT && growthOn()) {
      // Astra's embercaps: single, button and spire for the three shapes; the dance ring's 26 keep Astra's red, the
      // scattered ones are tinted (a white tint keeps the red); colliders exactly as before (from the kit's stem)
      const ids = ['embercaps-single', 'embercaps-button', 'embercaps-spire'] as const;
      for (let ty = 0; ty < 3; ty++)
        for (const solid of [false, true]) {
          const id = ids[ty] ?? 'embercaps-single';
          const list = smalls
            .map((m, i) => ({ m, i }))
            .filter(({ m }) => m.ty === ty && m.solid === solid)
            .map(({ m, i }) => ({
              x: m.x,
              y: m.y,
              z: m.z,
              s: scaleFor(id, m.h + m.r * 0.45),
              ry: hash01(m.x, m.z, 6) * 6.28,
              rz: m.tilt,
              c: ringIdx.has(i)
                ? C('#ffffff')
                : C(CAP_TINTS[Math.floor(hash01(m.x, m.z, 7) * CAP_TINTS.length)] ?? '#c8a8ff'),
            }));
          addGrowth(id, list, { solid, capTint: true, glow: 0.7 });
        }
      const sr = halfWidth(KIT.smallstem);
      for (const it of stS) colliders.push([it.x, it.z, sr * it.sx * 2.8]);
    } else if (KIT) {
      const stemMat = (): THREE.Material =>
          painted(new T.MeshLambertMaterial({ vertexColors: true }), { top: 0.3, selfLit: 0.4, rim: 0.2 }),
        stems = (l: InstItem[]): InstItem[] => l.map((it) => ({ ...it, sx: it.sx * 2.8, c: C('#ffffff') })),
        capG = KIT.smallcap.clone().translate(0, -1, 0),
        capItems = (l: Cap[]): InstItem[] =>
          l.map((it) => ({
            ...it,
            sx: it.sx / 0.42,
            sy: Math.min(it.sy, it.sx * 0.55) / 0.26,
            c: it.c.clone().multiplyScalar(0.45),
          }));
      inst(KIT.smallstem, stemMat(), stems(st));
      inst(
        capG,
        new T.MeshBasicMaterial({ vertexColors: true }),
        capItems([...caps[0], ...caps[1], ...caps[2]]),
      );
      inst(KIT.smallstem, solidMat(stemMat()), stems(stS)).name = 'solidStems';
      inst(capG, solidMat(new T.MeshBasicMaterial({ vertexColors: true })), capItems(capS)).name =
        'solidCaps';
      const sr = halfWidth(KIT.smallstem);
      for (const it of stems(stS)) colliders.push([it.x, it.z, sr * it.sx]);
    } else {
      st.push(...stS);
      caps[0].push(...capS);
      const sg = new T.CylinderGeometry(0.7, 1, 1, 8);
      sg.translate(0, 0.5, 0);
      inst(sg, new T.MeshLambertMaterial({ emissive: C('#2a2030') }), st);
      inst(new T.SphereGeometry(1, 16, 8, 0, 6.29, 0, Math.PI / 2), new T.MeshBasicMaterial(), caps[0]);
      const bc = new T.ConeGeometry(1, 1, 14, 1, true);
      bc.translate(0, 0.4, 0);
      inst(bc, new T.MeshBasicMaterial({ side: T.DoubleSide }), caps[1]);
      inst(new T.SphereGeometry(1, 16, 6, 0, 6.29, 0, Math.PI / 2), new T.MeshBasicMaterial(), caps[2]);
    }
  }
  // puffballs
  {
    const items = [];
    for (let k = 0; k < 70; k++) {
      const [cx, cz] = bankPt(2, 24);
      for (let i = 0; i < rand(2, 7); i++) {
        const x = cx + rand(-1.2, 1.2),
          z = cz + rand(-1.2, 1.2),
          y = H(x, z);
        if (y < WY || inClear(x, z)) continue;
        const s = rand(0.25, 0.9);
        items.push({
          x,
          y: y + s * 0.6,
          z,
          sx: s,
          sy: s * 0.85,
          c: C(pick(['#e8e0f0', '#f0e8d8', '#d8e8ff'])),
        });
        if (R() < 0.25) glowPts.push([x, y + s * 0.6, z, 0.3, 0.35, 0.45, s * 2.5]);
      }
    }
    if (KIT) {
      const kit = KIT.puffball,
        mat = (): THREE.Material =>
          painted(new T.MeshLambertMaterial({ vertexColors: true }), {
            top: 0.3,
            selfLit: 0.45,
            rim: 0.35,
            rimColor: C('#c8d8ff'),
          }),
        drawn = items.map((it) => ({
          ...it,
          y: H(it.x, it.z) - it.sx * 0.1,
          sx: it.sx * 2,
          sy: it.sy * 2,
          c: C('#ffffff'),
        })),
        h1 = tall(kit),
        r1 = halfWidth(kit),
        // as tall as a settler and a half or more, and clear of the trails: solid (content/world/foliage.json)
        isSolid = (it: InstItem): boolean =>
          h1 * (it.sy ?? it.sx) >= FOLIAGE.solidFrom && clearOfPaths(it.x, it.z),
        solid = drawn.filter(isSolid);
      if (growthOn()) {
        // Astra's puffball: the same foot and height, one uniform scale
        const g = (l: InstItem[]): GrowthItem[] =>
          l.map((it) => ({ x: it.x, y: it.y, z: it.z, s: scaleFor('puffball', h1 * (it.sy ?? it.sx)) }));
        addGrowth('puffball', g(drawn.filter((it) => !isSolid(it))));
        addGrowth('puffball', g(solid), { solid: true });
      } else {
        inst(
          kit,
          mat(),
          drawn.filter((it) => !isSolid(it)),
        );
        inst(kit, solidMat(mat()), solid).name = 'solidPuffballs';
      }
      for (const it of solid) colliders.push([it.x, it.z, r1 * it.sx * 0.9]);
    } else
      inst(new T.SphereGeometry(1, 20, 14), new T.MeshLambertMaterial({ emissive: C('#2a2838') }), items);
  }
  // the bank where you arrive: lush and close, like the foreground in the reference (moss, flowers, ferns)
  if (KIT) {
    const g = [],
      b = [],
      f = [],
      sp = [];
    for (let i = 0; i < 1600; i++) {
      const a = rand(-Math.PI * 0.95, Math.PI * 0.95),
        d = 2.2 + Math.pow(R(), 1.4) * 16,
        x = SX + Math.sin(a) * d * 0.8 - 1,
        z = SZ - Math.cos(a) * d,
        y = H(x, z);
      if (y < WY + 0.12) continue;
      const r = R();
      if (r < 0.72)
        g.push({
          x,
          y: y - 0.03,
          z,
          sx: rand(1, 1.9),
          sy: rand(0.8, 2),
          ry: R() * 6,
          c: tints(['#ffffff', '#e8f4ee', '#dcefe8']),
        });
      else if (r < 0.84)
        b.push({
          x,
          y: y - 0.02,
          z,
          sx: rand(0.8, 1.5),
          ry: R() * 6,
          c: tints(['#ffffff', '#fff0f4', '#ffe0f0', '#f0e4ff']),
        });
      else if (r < 0.94) f.push({ x, y, z, sx: rand(1, 1.8), ry: R() * 6, c: tints(['#ffffff', '#e6f2ea']) });
      else
        sp.push({
          x,
          y,
          z,
          sx: rand(0.9, 1.4),
          sy: rand(0.8, 1.4),
          ry: R() * 6,
          c: tints(['#ffffff', '#e8e0ff']),
        });
    }
    if (growthOn()) {
      addGrowth('grass', asGrowth(thin(g, 'arrivalGrass'), 'grass', tall(KIT.grass), true), {
        sway: tall(KIT.grass) * 0.12,
      });
      addGrowth('coral-bloom', asGrowth(b, 'coral-bloom', tall(KIT.blooms)), {
        sway: tall(KIT.blooms) * 0.03,
      });
      addGrowth('fern', asGrowth(thin(f, 'ferns'), 'fern', tall(KIT.fern), true), {
        sway: tall(KIT.fern) * 0.05,
      });
      addGrowth('lavender-spike', asGrowth(thin(sp, 'spikes'), 'lavender-spike', tall(KIT.spike)), {
        sway: tall(KIT.spike) * 0.04,
      });
    } else {
      inst(KIT.grass, plantMat('grassK', 0.12), thin(g, 'arrivalGrass'), 1);
      inst(KIT.blooms, plantMat('bloomK', 0.03, { selfLit: 0.5 }), b);
      inst(KIT.fern, plantMat('fernK', 0.05), thin(f, 'ferns'), 1);
      inst(KIT.spike, plantMat('spikeK', 0.04, { selfLit: 0.45 }), thin(sp, 'spikes'));
    }
  }
  // lantern flowers
  lanternSpots = [];
  {
    const st: (InstItem & { sy: number })[] = [],
      bu: InstItem[] = [];
    for (let k = 0; k < 110; k++) {
      const [cx, cz] = k < 12 ? bankPt(1.5, 9, rand(110, 126), k % 2 ? 1 : -1) : bankPt(1.5, 18);
      for (let i = 0; i < rand(1, 5); i++) {
        const x = cx + rand(-1.5, 1.5),
          z = cz + rand(-1.5, 1.5),
          y = H(x, z);
        if (y < WY || inClear(x, z)) continue;
        const h = rand(1.5, 5),
          t = rand(-0.15, 0.15),
          r = rand(0.12, 0.24);
        st.push({ x, y, z, sx: 1, sy: h, rz: t, c: C('#2f5a2a') });
        const bx = x - Math.sin(t) * h,
          by = y + Math.cos(t) * h;
        bu.push({ x: bx, y: by, z, sx: r, c: new T.Color(3.4, 1.8, 0.6) });
        glowPts.push([bx, by, z, 1.1, 0.6, 0.18, r * 9]);
        if (i === 0) lanternSpots.push(V(bx, by, z));
      }
    }
    if (growthOn())
      // Astra's lantern flower: stem and bulb in one, as tall as the old stem plus its bulb, leaning the same way
      addGrowth(
        'lantern-flower',
        st.map((it, i) => ({
          x: it.x,
          y: it.y,
          z: it.z,
          s: scaleFor('lantern-flower', it.sy + (bu[i]?.sx ?? 0.2)),
          ry: hash01(it.x, it.z, 8) * 6.28,
          rz: it.rz,
        })),
        { glow: 1.2 },
      );
    else {
      const sg = new T.CylinderGeometry(0.025, 0.04, 1, 5);
      sg.translate(0, 0.5, 0);
      inst(sg, new T.MeshLambertMaterial(), st);
      inst(new T.SphereGeometry(1, 12, 8), new T.MeshBasicMaterial(), bu);
    }
  }
  // dandelion puffs of glowing seeds
  {
    const st = [];
    for (let k = 0; k < 60; k++) {
      const [x, z] = bankPt(2, 22);
      const y = H(x, z);
      if (y < WY || inClear(x, z)) continue;
      const h = rand(2.5, 5);
      st.push({ x, y, z, sx: 0.8, sy: h, c: C('#6a8a5a') });
      for (let i = 0; i < 40; i++) {
        const u = i / 40,
          th = i * 2.39996,
          yy = 1 - 2 * u,
          rr = Math.sqrt(1 - yy * yy);
        glowPts.push([
          x + Math.cos(th) * rr * 0.5,
          y + h + 0.45 + yy * 0.5,
          z + Math.sin(th) * rr * 0.5,
          0.35,
          0.4,
          0.5,
          0.1,
        ]);
      }
      glowPts.push([x, y + h + 0.45, z, 0.3, 0.35, 0.5, 1.2]);
    }
    if (growthOn())
      // Astra's dandelion: stem and seed head in one (the glowing seeds stay the world's own glow points)
      addGrowth(
        'dandelion',
        st.map((it) => ({
          x: it.x,
          y: it.y,
          z: it.z,
          s: scaleFor('dandelion', it.sy + 0.95),
          ry: hash01(it.x, it.z, 9) * 6.28,
        })),
      );
    else {
      const sg = new T.CylinderGeometry(0.025, 0.04, 1, 5);
      sg.translate(0, 0.5, 0);
      inst(sg, new T.MeshLambertMaterial(), st);
    }
  }
  // rainbow orb pods
  {
    const st: (InstItem & { sy: number })[] = [],
      orbs: InstItem[] = [];
    for (let k = 0; k < 55; k++) {
      const [x, z] = bankPt(2, 24);
      const y = H(x, z);
      if (y < WY || inClear(x, z)) continue;
      for (let i = 0; i < rand(1, 4); i++) {
        const ox = x + rand(-0.6, 0.6),
          oz = z + rand(-0.6, 0.6),
          h = rand(1.5, 5),
          r = rand(0.25, 0.7);
        st.push({ x: ox, y, z: oz, sx: 1.4, sy: h, rz: rand(-0.1, 0.1), c: C('#3a5a4a') });
        orbs.push({ x: ox, y: y + h + r * 0.8, z: oz, sx: r });
      }
    }
    if (growthOn())
      addGrowth(
        'dandelion-orb-pod',
        st.map((it, i) => ({
          x: it.x,
          y: it.y,
          z: it.z,
          s: scaleFor('dandelion-orb-pod', it.sy + (orbs[i]?.sx ?? 0.4) * 1.8),
          ry: hash01(it.x, it.z, 10) * 6.28,
          rz: it.rz,
        })),
      );
    else {
      const sg = new T.CylinderGeometry(0.025, 0.04, 1, 5);
      sg.translate(0, 0.5, 0);
      inst(sg, new T.MeshLambertMaterial(), st);
      inst(new T.SphereGeometry(1, 20, 14), orbMat(), orbs);
    }
  }
}
export { lanternSpots };
