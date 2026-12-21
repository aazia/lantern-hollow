// Mushroom spots (docs/design/drafts/mushrooms.md; backend2's #306): the server's `fungi`, the spots showing now for
// you, whole each time (on join, after a pick or a naming, when the hour turns). Each is drawn as a small glowing
// placeholder, coloured per species, until visuals' meshes exist. Their names are the server's `label`: what it
// looks like until Hank names it for you, never the item's name. Solo there are none.
import * as THREE from 'three';
import { scene } from '../render/renderer.ts';
import { H } from '../world/terrain.ts';
import type { ServerMessage } from '../../shared/messages.ts';

export type FungusSpot = Extract<ServerMessage, { type: 'fungi' }>['spots'][number];

/** How near you must stand to pick (the server's FUNGI.pickM). */
export const PICK_REACH = 3;

let spots: FungusSpot[] = [];
const drawn = new Map<string, THREE.Object3D>();

/** A colour per species, stable, from its id (the look is visuals' to replace). */
function hue(species: string): number {
  let h = 0;
  for (const c of species) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return (h % 360) / 360;
}

const stemGeo = new THREE.CylinderGeometry(0.03, 0.045, 0.16, 6);
const capGeo = new THREE.SphereGeometry(0.1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
const stemMat = new THREE.MeshStandardMaterial({ color: 0xf1e6d6, roughness: 0.8 });

function placeholder(s: FungusSpot): THREE.Object3D {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(stemGeo, stemMat);
  stem.position.y = 0.08;
  const col = new THREE.Color().setHSL(hue(s.species), 0.65, 0.55);
  const cap = new THREE.Mesh(
    capGeo,
    new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.6, roughness: 0.6 }),
  );
  cap.position.y = 0.15;
  g.add(stem, cap);
  g.position.set(s.at.x, s.at.y ?? H(s.at.x, s.at.z), s.at.z);
  g.name = `fungus:${s.id}`;
  return g;
}

/** The server's whole list of spots showing now. */
export function setFungi(list: readonly FungusSpot[]): void {
  spots = [...list];
  const keep = new Set(spots.filter((s) => !bare(s)).map((s) => s.id));
  for (const [id, o] of drawn)
    if (!keep.has(id)) {
      scene.remove(o);
      drawn.delete(id);
    }
  for (const s of spots) {
    if (drawn.has(s.id) || bare(s)) continue;
    const o = placeholder(s);
    scene.add(o);
    drawn.set(s.id, o);
  }
}

/** Picked bare: the server still sends it (`caps: 0`, backend2's #357) so the patch stays drawn, but there's nothing
 * to pick and it isn't lit like one with caps. Absent `caps` means it has some (older servers). */
const bare = (s: FungusSpot): boolean => s.caps === 0;

/** The nearest spot within reach of (x, z) with caps to pick, if any. */
export function nearestFungus(x: number, z: number, reach = PICK_REACH): FungusSpot | null {
  let best: FungusSpot | null = null;
  let bd = reach * reach;
  for (const s of spots) {
    if (bare(s)) continue;
    const d = (s.at.x - x) ** 2 + (s.at.z - z) ** 2;
    if (d <= bd) {
      bd = d;
      best = s;
    }
  }
  return best;
}

/** For tests: where each spot is (the tutorial's mushrooms are found by id). */
export const fungiAt = (): { id: string; x: number; z: number }[] =>
  spots.filter((s) => !bare(s)).map((s) => ({ id: s.id, x: s.at.x, z: s.at.z }));

/** For tests. */
export function fungiState(): { id: string; label: string; drawn: boolean }[] {
  return spots.map((s) => ({ id: s.id, label: s.label, drawn: drawn.has(s.id) }));
}
