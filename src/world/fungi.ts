// The fungi spots (content/rules/fungi.json, placed by tools/world/fungi-spots.ts), drawn as PLACEHOLDERS until the
// species' own meshes exist: a small glowing cluster per spot, its size from the species' cluster, its colour from the
// species' id. Ground growers stand on the ground; trunk growers jut from the trunk as little shelves; root and
// plank growers sit at their spot's height. Land spots only (reef spots switch on when the server knows who is
// underwater). Placed by their own hash, so the world's seeded stream is untouched; in their own group, so trails and
// the dawn clearing of camps leave them be (spots are kept off trails and out of camps by the server's rules).
import type * as THREE from 'three';
import FUNGI from '../../content/rules/fungi.json' with { type: 'json' };
import COLLIDERS from '../../content/world/colliders.json' with { type: 'json' };
import { inst, type InstItem } from '../render/materials.ts';
import { scene } from '../render/renderer.ts';
import { H as heightAt, T } from './terrain.ts';

type At = { world?: 'land' | 'reef'; x: number; z: number; y?: number };
interface Species {
  id: string;
  substrate: string;
  cluster: { min: number; max: number; spacingM: number };
}

/** A small hash stream from a string: the placeholders' own randomness. */
function hashRng(seed: string): () => number {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** The trunk a trunk spot sits on: the nearest solid's centre, so the shelf faces out from it. */
function outward(x: number, z: number): number {
  let best = Infinity,
    a = 0;
  for (const c of COLLIDERS as { x: number; z: number; r: number }[]) {
    const d = Math.abs(Math.hypot(x - c.x, z - c.z) - c.r);
    if (d < best) {
      best = d;
      a = Math.atan2(z - c.z, x - c.x);
    }
  }
  return a;
}

export function initFungiSpots1(): void {
  /** The placeholders' group (named for tests): instanced stems, caps and shelves. */
  const fungiGroup: THREE.Group = new T.Group();
  fungiGroup.name = 'fungiSpots';
  const species = new Map((FUNGI.species as Species[]).map((s) => [s.id, s]));
  const caps: InstItem[] = [],
    stems: InstItem[] = [],
    shelves: InstItem[] = [];
  for (const spot of FUNGI.spots as { id: string; species: string; at?: At }[]) {
    const at = spot.at,
      sp = species.get(spot.species);
    if (!at || (at.world ?? 'land') !== 'land' || !sp) continue;
    const R = hashRng(spot.id);
    const hue = hashRng(sp.id)();
    const col: THREE.Color = new T.Color().setHSL(hue, 0.85, 0.62);
    const n = Math.round((sp.cluster.min + sp.cluster.max) / 2);
    const size = Math.min(0.6, Math.max(0.2, sp.cluster.spacingM * 0.6));
    // on wood (a root, the planks) the cluster stays on the wood: one height for all of it
    const spread = Math.min(at.y === undefined ? 1.2 : 0.35, sp.cluster.spacingM * 1.5 + 0.1);
    for (let i = 0; i < n; i++) {
      const a = R() * 6.283,
        d = i === 0 ? 0 : spread * Math.sqrt(R()),
        s = size * (0.6 + R() * 0.6);
      if (sp.substrate === 'trunk') {
        // shelves stacked up the trunk around the spot
        const o = outward(at.x, at.z),
          j = (R() - 0.5) * 0.6;
        shelves.push({
          x: at.x + Math.cos(o + j) * 0.05,
          y: (at.y ?? heightAt(at.x, at.z)) + (i - n / 2) * s * 0.7,
          z: at.z + Math.sin(o + j) * 0.05,
          sx: s * 1.3,
          sy: s * 0.35,
          // the half-disc's flat side against the trunk
          ry: -(o + j) + Math.PI / 2,
          c: col,
        });
        continue;
      }
      const x = at.x + Math.cos(a) * d,
        z = at.z + Math.sin(a) * d,
        y = at.y ?? heightAt(x, z);
      stems.push({ x, y, z, sx: s * 0.18, sy: s * 0.9, c: col.clone().lerp(new T.Color('#f4ecd8'), 0.7) });
      caps.push({ x, y: y + s * 0.85, z, sx: s * 0.55, sy: s * 0.4, ry: a, c: col });
    }
  }
  const stemG = new T.CylinderGeometry(0.5, 0.7, 1, 6);
  stemG.translate(0, 0.5, 0);
  const capG = new T.SphereGeometry(1, 10, 5, 0, 6.29, 0, Math.PI / 2);
  const shelfG = new T.CylinderGeometry(1, 0.9, 1, 12, 1, false, 0, Math.PI);
  inst(stemG, new T.MeshBasicMaterial(), stems, undefined, fungiGroup);
  inst(capG, new T.MeshBasicMaterial(), caps, undefined, fungiGroup);
  inst(shelfG, new T.MeshBasicMaterial(), shelves, undefined, fungiGroup);
  scene.add(fungiGroup);
}
