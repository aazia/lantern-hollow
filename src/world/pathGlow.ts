// Glow mushrooms along the trails (Azia: "YES glow at night"; content/world/paths.json glow.spacing): tiny caps in
// small clusters on both edges, one instanced mesh for all of them plus a halo in the existing glow points. Placed
// from a hash of the position, not the world's random stream, so nothing else in the seeded world moves.
import * as THREE from 'three';
import { curve, PATHS, pathDistance } from '../core/paths.ts';
import { glowPts, inst, type InstItem } from '../render/materials.ts';
import { KIT } from './models.ts';
import { addGrowth, growthOn, type GrowthItem } from './growth.ts';
import { C, H, WY } from './terrain.ts';

const COLS = ['#7ff0e0', '#8fd8ff', '#b9a4ff', '#7fffc0'];
const hash = (x: number, z: number, k: number): number => {
  const s = Math.sin(x * 127.1 + z * 311.7 + k * 74.7) * 43758.5453;
  return s - Math.floor(s);
};

export function initPathGlow1(): void {
  if (!KIT) return;
  const items: InstItem[] = [];
  const clusters: GrowthItem[] = [];
  const half = PATHS.width / 2;
  for (const path of PATHS.paths) {
    const c = curve(path.points);
    let walked = 0,
      next = PATHS.glow.spacing * 0.5;
    for (let i = 0; i < c.length - 1; i++) {
      const [a, b] = [c[i] as [number, number], c[i + 1] as [number, number]];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      while (len > 0 && next <= walked + len) {
        const t = (next - walked) / len,
          x = a[0] + (b[0] - a[0]) * t,
          z = a[1] + (b[1] - a[1]) * t;
        const nx = -(b[1] - a[1]) / len,
          nz = (b[0] - a[0]) / len;
        const side = hash(x, z, 0) < 0.5 ? -1 : 1;
        const off = half + 0.35 + hash(x, z, 1) * 0.4;
        const cx = x + nx * off * side,
          cz = z + nz * off * side;
        // another path running alongside: skip rather than sit in its middle
        if (pathDistance(cx, cz) >= half + 0.3) {
          const col = C(COLS[Math.floor(hash(x, z, 2) * COLS.length)] ?? '#7ff0e0');
          const n = 1 + Math.floor(hash(x, z, 3) * 3);
          for (let k = 0; k < n; k++) {
            const px = cx + (hash(x, z, 4 + k) - 0.5) * 0.35,
              pz = cz + (hash(x, z, 8 + k) - 0.5) * 0.35,
              y = H(px, pz);
            if (y < WY) continue;
            const s = 0.07 + hash(x, z, 12 + k) * 0.07;
            items.push({
              x: px,
              y: y + s * 1.4,
              z: pz,
              sx: s / 0.42,
              sy: (s * 0.55) / 0.26,
              ry: hash(x, z, 16 + k) * 6,
              c: col.clone().multiplyScalar(0.9),
            });
          }
          if (n > 0 && H(cx, cz) >= WY)
            // Astra's path glow: one four-colour cluster per spot, bigger than the old one so the trails read at night (Azia)
            clusters.push({
              x: cx,
              y: H(cx, cz),
              z: cz,
              s: 4.4 + hash(x, z, 21) * 1.2,
              ry: hash(x, z, 22) * 6.28,
            });
          // with Astra's clusters the pool of light around each is brighter and wider too
          const gk = growthOn() ? 2 : 1;
          if (n > 0)
            glowPts.push([
              cx,
              H(cx, cz) + 0.12,
              cz,
              col.r * 0.18 * gk,
              col.g * 0.18 * gk,
              col.b * 0.18 * gk,
              0.55 * gk,
            ]);
        }
        next += PATHS.glow.spacing * (0.7 + hash(x, z, 20) * 0.6);
      }
      walked += len;
    }
  }
  if (growthOn()) {
    // it lines the trail on purpose: not thinned or shrunk at the trail's edge like the plants
    addGrowth('path-glow', clusters, { glow: 2.4, selfLit: 0.35, emit: 1.6, land: false });
    return;
  }
  const capG = KIT.smallcap.clone().translate(0, -1, 0);
  const m = inst(capG, new THREE.MeshBasicMaterial({ vertexColors: true }), items);
  m.name = 'pathGlow';
}
