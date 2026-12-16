// On the river: lily pads, lotus and reeds.
// (Split from the single-file client in P2; behaviour unchanged.)
import { glowPts, inst, sph } from '../render/materials.ts';
import { keeps } from './foliage.ts';
import { addGrowth, growth, growthOn, scaleFor } from './growth.ts';
import { C, H, R, T, WY, inClear, lerp, pick, rand, rw, rx } from './terrain.ts';

/** A lily pad: where it floats and its radius. */
export interface Pad {
  x: number;
  z: number;
  r: number;
}
let pads: Pad[];
export function initRiverPlants1(): void {
  // lily pads, lotus and reeds on the river
  pads = [];
  {
    const pi = [],
      lo = [];
    for (let i = 0; i < 170; i++) {
      const z = rand(-170, 170),
        s = R() < 0.5 ? -1 : 1,
        x = rx(z) + s * (rw(z) - rand(0.1, 2.6));
      if (H(x, z) > WY - 0.15) continue;
      const r = rand(0.5, 1.4);
      pads.push({ x, z, r });
      pi.push({
        x,
        y: WY + 0.03 + R() * 0.01,
        z,
        sx: r,
        ry: R() * 6.28,
        c: C(pick(['#2f7a3a', '#3a8a2a', '#2a6a4a'])),
      });
      if (R() < 0.35) {
        const ls = rand(0.35, 0.55);
        lo.push({ x: x + rand(-0.2, 0.2), y: WY + 0.05, z: z + rand(-0.2, 0.2), sx: ls, ry: R() * 6 });
        glowPts.push([x, WY + 0.3, z, 0.55, 0.2, 0.38, ls * 2.2]);
      }
    }
    if (growthOn()) {
      // Astra's lily pads and lotus: the same footprint on the same waterline
      const padW = growth('river-plants-lily-pad')?.foot ?? 1.2,
        lotusW = growth('river-plants-lotus')?.foot ?? 1.1;
      addGrowth(
        'river-plants-lily-pad',
        pi.map((it) => ({ x: it.x, y: it.y, z: it.z, s: (2 * it.sx) / padW, ry: it.ry, thin: true })),
      );
      addGrowth(
        'river-plants-lotus',
        lo.map((it) => ({ x: it.x, y: WY + 0.01, z: it.z, s: (2 * it.sx) / lotusW, ry: it.ry, thin: true })),
        { glow: 0.9 },
      );
    }
    const pg = new T.CircleGeometry(1, 24, 0.25, 5.9);
    pg.rotateX(-Math.PI / 2);
    if (!growthOn())
      inst(pg, new T.MeshLambertMaterial({ emissive: C('#06220e'), side: T.DoubleSide }), pi, 1);
    const cp = [];
    for (let i = 0; i <= 10; i++) {
      const a = i / 10;
      cp.push(new T.Vector2(0.08 + 0.92 * Math.sin(a * 1.4), a * 0.9));
    }
    const lg = new T.LatheGeometry(cp, 48),
      p = lg.getAttribute('position'),
      c = [];
    for (let i = 0; i < p.count; i++) {
      const X = p.getX(i),
        Z = p.getZ(i),
        Y = p.getY(i),
        k = 0.55 + 0.45 * Math.abs(Math.cos(Math.atan2(Z, X) * 4));
      p.setX(i, X * k);
      p.setZ(i, Z * k);
      p.setY(i, Y * (0.6 + 0.4 * k));
      const tt = Y / 0.9;
      c.push(lerp(1.6, 2.4, tt), lerp(1.4, 0.6, tt), lerp(1.5, 1.3, tt));
    }
    lg.setAttribute('color', new T.Float32BufferAttribute(c, 3));
    if (!growthOn()) inst(lg, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }), lo, 1);
  }
  {
    const st = [],
      hd = [];
    for (let i = 0; i < 800; i++) {
      const z = rand(-172, 172),
        s = R() < 0.5 ? -1 : 1,
        x = rx(z) + s * (rw(z) + rand(-1, 1.8)),
        y = H(x, z);
      if (y < WY - 1 || inClear(x, z)) continue;
      const h = rand(2, 4.5),
        rxx = rand(-0.12, 0.12),
        rzz = rand(-0.12, 0.12);
      // thinned by position (content/world/foliage.json): the random draws below still happen, so nothing else moves
      const keep = keeps(x, z, 'reeds');
      const col = C(pick(['#4a7a3a', '#5a8a3a', '#3a6a3a']));
      if (keep) st.push({ x, y, z, sx: 1, sy: h, rx: rxx, rz: rzz, c: col });
      if (R() < 0.6) {
        const glow = R() < 0.18;
        if (!keep) continue;
        hd.push({
          x: x - Math.sin(rzz) * h,
          y: y + h * 0.93,
          z: z + Math.sin(rxx) * h,
          sx: 0.07,
          sy: 0.36,
          rx: rxx,
          rz: rzz,
          c: glow ? C('#40ffe0') : C('#5a3422'),
        });
        if (glow)
          glowPts.push([x - Math.sin(rzz) * h, y + h * 0.93, z + Math.sin(rxx) * h, 0.15, 0.9, 0.8, 0.9]);
      }
    }
    if (growthOn())
      // Astra's reeds: a clump per old stem, as tall, leaning the same way
      addGrowth(
        'river-plants-reeds',
        st.map((it) => ({
          x: it.x,
          y: it.y,
          z: it.z,
          s: scaleFor('river-plants-reeds', it.sy),
          rx: it.rx,
          rz: it.rz,
          ry: (it.x * 7.1 + it.z * 3.3) % 6.28,
          thin: true,
        })),
      );
    else {
      const sg = new T.CylinderGeometry(0.02, 0.035, 1, 4);
      sg.translate(0, 0.5, 0);
      inst(sg, new T.MeshLambertMaterial({ emissive: C('#081808') }), st, 1);
      inst(sph, new T.MeshLambertMaterial({ emissive: C('#140a08') }), hd, 1);
    }
  }
}
export { pads };
