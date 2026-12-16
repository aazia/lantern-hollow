// Ground cover: fiddlehead ferns, bell flowers, the canopy, hanging vines, grass and ferns.
// (Split from the single-file client in P2; behaviour unchanged.)
import type * as THREE from 'three';
import { colorize, glowPts, inst, merge, plantMat, sway, tints, type InstItem } from '../render/materials.ts';
import { scene } from '../render/renderer.ts';
import { fernTex, vineTex } from '../render/textures.ts';
import { thin } from './foliage.ts';
import { KIT } from './models.ts';
import { C, H, R, SX, SZ, T, V, WY, bankPt, inClear, pick, rand, rw, rx } from './terrain.ts';
import type { RGB } from './terrain.ts';
import { btc, curves, glowGeos, trees, woodGeos } from './trees.ts';
import { addGrowth, geoH, growthOn, scaleFor } from './growth.ts';

let bells: InstItem[];
/** Fern and stem green, lighter where it faces up. */
function green(X: number, Y: number, Z: number, ny: number): THREE.Color {
  return btc.copy(C('#2f6a2a')).lerp(C('#6aa84a'), 0.5 + 0.5 * ny);
}
export function initPlants1(): void {
  // fiddlehead ferns (spirals) and arching bell-flower stems
  for (let i = 0; i < 90; i++) {
    const [x, z] = bankPt(1.5, 22);
    const y = H(x, z);
    if (y < WY) continue;
    const h = rand(1.2, 3),
      r0 = rand(0.25, 0.5),
      a = R() * 6.28,
      pts = [];
    for (let k = 0; k <= 24; k++) {
      const u = k / 24;
      if (u < 0.5) pts.push(V(0, u * 2 * h, 0));
      else {
        const th = ((u - 0.5) / 0.5) * Math.PI * 2.6,
          rr = r0 * (1 - (u - 0.5) * 1.6);
        pts.push(V(Math.sin(th) * rr, h + r0 - Math.cos(th) * rr, 0));
      }
    }
    const tg = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 40, rand(0.04, 0.07), 5);
    tg.rotateY(a);
    tg.translate(x, y, z);
    woodGeos.push(colorize(tg, green));
  }
  bells = [];
  const bellPlants: { x: number; y: number; z: number; h: number; a: number }[] = [];
  for (let i = 0; i < 70; i++) {
    const [x, z] = bankPt(1.5, 20);
    const y = H(x, z);
    if (y < WY) continue;
    const h = rand(2, 4.2),
      a = R() * 6.28,
      reach = rand(0.8, 1.6),
      d = V(Math.cos(a), 0, Math.sin(a));
    const cv = new T.CatmullRomCurve3([
      V(x, y, z),
      V(x, y + h * 0.7, z).addScaledVector(d, reach * 0.2),
      V(x, y + h, z).addScaledVector(d, reach * 0.7),
      V(x, y + h * 0.85, z).addScaledVector(d, reach * 1.2),
    ]);
    // Astra's bell flower is the whole plant (stem and bells): the old arching stem isn't drawn with it
    if (growthOn()) bellPlants.push({ x, y, z, h, a });
    else woodGeos.push(colorize(new T.TubeGeometry(cv, 16, 0.035, 4), green));
    const col = pick<RGB>([
      [0.4, 2.2, 3],
      [1.6, 0.8, 3],
      [0.6, 3, 2],
      [3, 1, 2.2],
    ]);
    for (let k = 0; k < Math.floor(rand(3, 6)); k++) {
      const p = cv.getPoint(rand(0.55, 1));
      if (growthOn()) {
        rand(0.7, 1.2);
        rand(-0.2, 0.2);
        rand(-0.2, 0.2); // the old bell's own draws, so the seeded stream stays the same
        glowPts.push([p.x, p.y - 0.32, p.z, col[0] * 0.22, col[1] * 0.22, col[2] * 0.22, 0.9]);
        continue;
      }
      bells.push({
        x: p.x,
        y: p.y - 0.05,
        z: p.z,
        sx: rand(0.7, 1.2),
        rx: rand(-0.2, 0.2),
        rz: rand(-0.2, 0.2),
        c: new T.Color(...col).multiplyScalar(0.7),
      });
      glowPts.push([p.x, p.y - 0.32, p.z, col[0] * 0.22, col[1] * 0.22, col[2] * 0.22, 0.9]);
    }
  }
  scene.add(new T.Mesh(merge(woodGeos), new T.MeshLambertMaterial({ vertexColors: true })));
  scene.add(new T.Mesh(merge(glowGeos), new T.MeshBasicMaterial({ vertexColors: true })));
  if (growthOn())
    addGrowth(
      'bell-flower',
      bellPlants.map((b) => ({ x: b.x, y: b.y, z: b.z, s: scaleFor('bell-flower', b.h), ry: -b.a })),
    );
  else {
    const bg = new T.ConeGeometry(0.17, 0.32, 10, 1, true);
    bg.translate(0, -0.16, 0);
    inst(bg, new T.MeshBasicMaterial({ side: T.DoubleSide }), bells);
  }
  // canopy
  {
    const items: InstItem[] = [];
    trees.forEach((t) => {
      for (let i = 0; i < 3; i++) {
        const p = t.at(1);
        items.push({
          x: p.x + rand(-10, 10),
          y: p.y + rand(-10, 4),
          z: p.z + rand(-10, 10),
          sx: rand(9, 17),
          sy: rand(5, 9),
          sz: rand(9, 17),
          ry: R() * 6,
          c: C(pick(['#13261f', '#182a2c', '#1c2a1c', '#221a30'])),
        });
      }
    });
    // soft leafy clumps instead of faceted gems: lumpy smooth blob, lit from the moon with a teal rim
    const cg = new T.SphereGeometry(1, 28, 20),
      cp = cg.getAttribute('position'),
      v = new T.Vector3();
    for (let i = 0; i < cp.count; i++) {
      v.fromBufferAttribute(cp, i);
      const k =
        1 +
        0.22 * Math.sin(v.x * 4.1 + v.y * 2.3) * Math.sin(v.z * 3.7 - v.y * 1.9) +
        0.1 * Math.sin(v.x * 9 + v.z * 8) +
        0.06 * Math.sin(v.y * 14 + v.x * 11);
      v.multiplyScalar(k);
      cp.setXYZ(i, v.x, v.y, v.z);
    }
    cg.computeVertexNormals();
    if (growthOn())
      // Astra's canopy (centred pivot, 15 m tall, two-sided leaves seen from below): as tall as the old clump
      addGrowth(
        'canopy',
        items.map((it) => ({
          x: it.x,
          y: it.y,
          z: it.z,
          s: scaleFor('canopy', 2 * (it.sy ?? 7)),
          ry: it.ry,
        })),
        // lighter from below, towards look.png (Azia): the leaves light themselves more
        { selfLit: 0.45, emit: 0.75 },
      );
    const cm = new T.MeshLambertMaterial({ emissive: C('#04080a') });
    cm.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
  vec3 vd=normalize(vViewPosition);gl_FragColor.rgb+=vec3(.02,.12,.14)*pow(1.-abs(dot(normalize(vNormal),vd)),3.);`,
      );
    };
    if (!growthOn()) inst(cg, cm, items);
  }
  // hanging vines
  {
    const pl = new T.PlaneGeometry(1, 1, 1, 10);
    pl.translate(0, -0.5, 0);
    const vg = merge([pl, pl.clone().rotateY(Math.PI / 2)], ['position', 'normal', 'uv']);
    const items: InstItem[] = [];
    curves.forEach((cv) => {
      const n = Math.floor(cv.getLength() / 1.1);
      for (let k = 0; k < n; k++) {
        const p = cv.getPoint(rand(0.1, 1));
        const len = Math.min(rand(3, 18), p.y - Math.max(H(p.x, p.z), WY) - 2.5);
        if (len > 1)
          items.push({
            x: p.x,
            y: p.y,
            z: p.z,
            sx: rand(0.7, 1.5),
            sy: len,
            sz: rand(0.7, 1.5),
            ry: R() * 6,
          });
      }
    });
    if (growthOn())
      // Astra's vines hang 10 m from their top: as long as the old ones, from the same branch point
      addGrowth(
        'hanging-vines',
        thin(items, 'vines').map((it) => ({
          x: it.x,
          y: it.y,
          z: it.z,
          s: scaleFor('hanging-vines', it.sy ?? 5),
          wide: 1.8,
          ry: it.ry,
        })),
        { sway: 0.1, down: true },
      );
    else
      inst(
        vg,
        sway(
          new T.MeshLambertMaterial({
            map: vineTex,
            alphaTest: 0.45,
            side: T.DoubleSide,
            emissive: C('#16330e'),
          }),
          'vine',
          0.9,
          true,
        ),
        thin(items, 'vines'),
      );
  }
  // grass (tall to a tiny person)
  {
    const bl = [];
    for (let i = 0; i < 7; i++) {
      const g = new T.PlaneGeometry(0.09, 1, 1, 4);
      g.translate(0, 0.5, 0);
      const p = g.getAttribute('position'),
        c = [];
      for (let j = 0; j < p.count; j++) {
        const y = p.getY(j);
        p.setX(j, p.getX(j) * (1 - y * 0.9));
        p.setZ(j, y * y * 0.3);
        const v = 0.25 + 0.75 * y;
        c.push(v, v, v);
      }
      g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
      g.computeVertexNormals();
      g.rotateX(rand(-0.15, 0.15));
      g.rotateY(R() * 6.28);
      g.translate(rand(-0.2, 0.2), 0, rand(-0.2, 0.2));
      bl.push(g);
    }
    const items: InstItem[] = [];
    for (let i = 0; i < 16000; i++) {
      const z = rand(-175, 175),
        s = R() < 0.5 ? -1 : 1,
        d = rw(z) + 1.6 + Math.pow(R(), 1.7) * 30,
        x = rx(z) + s * d,
        y = H(x, z);
      if (y < WY + 0.15 || Math.hypot(x - SX, z - SZ) < 7 || Math.hypot(x - SX, z - SZ - 10) < 4) continue;
      if (inClear(x, z) && R() < 0.85) continue;
      if (KIT) {
        items.push({
          x,
          y: y - 0.03,
          z,
          sx: rand(1.1, 2),
          sy: rand(0.9, 2.4),
          ry: R() * 6,
          c: tints(['#ffffff', '#e8f4ee', '#dcefe8', '#f4fff0', '#d8e8f8']),
        });
      } else
        items.push({
          x,
          y: y - 0.05,
          z,
          sx: rand(0.8, 1.4),
          sy: rand(0.5, 2.2),
          ry: R() * 6,
          c: C(pick(['#4d8a34', '#3a7a3a', '#5f9a3a', '#2f6a44', '#6aa04a', '#3a8a6a'])),
        });
    }
    const kept = thin(items, 'grass');
    const grassH = KIT ? geoH(KIT.grass) : 1;
    if (KIT && growthOn())
      addGrowth(
        'grass',
        kept.map((it) => ({
          x: it.x,
          y: it.y,
          z: it.z,
          s: scaleFor('grass', grassH * (it.sy ?? it.sx)),
          ry: it.ry,
          c: it.c,
          thin: true,
        })),
        { sway: geoH(KIT.grass) * 0.12 },
      );
    else if (KIT) inst(KIT.grass, plantMat('grassK', 0.12), kept, 1);
    else
      inst(
        merge(bl),
        sway(
          new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, emissive: C('#06120a') }),
          'grass',
          0.12,
        ),
        kept,
        1,
      );
  }
  // ferns
  {
    const fr = [];
    for (let i = 0; i < 6; i++) {
      const g = new T.PlaneGeometry(0.5, 1.6, 1, 5);
      g.translate(0, 0.8, 0);
      const p = g.getAttribute('position');
      for (let j = 0; j < p.count; j++) {
        const y = p.getY(j);
        p.setZ(j, (y / 1.6) ** 2 * 0.5);
      }
      g.computeVertexNormals();
      g.rotateX(-0.75);
      g.rotateY((i / 6) * 6.28 + R() * 0.4);
      fr.push(g);
    }
    const items: InstItem[] = [];
    for (let i = 0; i < 1400; i++) {
      const [x, z] = bankPt(2, 26);
      const y = H(x, z);
      if (y < WY) continue;
      items.push({ x, y, z, sx: rand(1.2, 2.6), ry: R() * 6, c: C(pick(['#7fb860', '#5f9a4a', '#9ac070'])) });
    }
    if (KIT) {
      const fernH = geoH(KIT.fern);
      const drawn = thin(items, 'ferns').map((it) => ({
        ...it,
        sx: it.sx * 0.9,
        c: tints(['#ffffff', '#e6f2ea', '#f0fff4']),
      }));
      if (growthOn())
        addGrowth(
          'fern',
          drawn.map((it) => ({
            x: it.x,
            y: it.y,
            z: it.z,
            s: scaleFor('fern', fernH * it.sx),
            ry: it.ry,
            c: it.c,
            thin: true,
          })),
          { sway: geoH(KIT.fern) * 0.05 },
        );
      else inst(KIT.fern, plantMat('fernK', 0.05), drawn, 1);
    } else
      inst(
        merge(fr, ['position', 'normal', 'uv']),
        sway(
          new T.MeshLambertMaterial({
            map: fernTex,
            alphaTest: 0.5,
            side: T.DoubleSide,
            emissive: C('#08160a'),
          }),
          'fern',
          0.05,
        ),
        thin(items, 'ferns'),
        1,
      );
  }
}
