// People's levels of detail (assets §18; budget: people at most 4 ms of the frame with 28 on screen).
// The crowd is limited by GPU vertex skinning (src/assembly/merge.js), so far people get fewer triangles.
// Each merged skinned mesh keeps ONE index buffer holding all its levels back to back; a level is a draw
// range into it. The simplified levels index the same vertices (meshoptimizer's simplifier makes a new
// index list, not new vertices), so skin weights, colours and UVs stay as they are, and the GPU only skins
// the vertices a level uses. Pieces smaller than a share of the body (rings, pencils, brows) drop out;
// glowing pieces (lantern flames, a staff's orb) never do: they are lights that carry across the hollow.
// Settings: content/plans/index.json "lod".
import * as THREE from 'three';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';

/** True when a level keeps this piece. bodyR: the whole person's bounding radius (bind space). */
export function keepsPiece(src, level, cfg, bodyR) {
  if (level === 0) return true;
  if (/^eye\./.test(src.type)) return !!cfg.eyes[level];
  return src.r >= cfg.dropBelow[level] * bodyR;
}

/** Add levels 1 and 2 to every indexed skinned mesh under root (people, after mergeCharacter). Each such
 *  mesh gets userData.lod = [[start, count] x 3] (index ranges); setLod switches between them. */
export async function buildLods(root, cfg) {
  await MeshoptSimplifier.ready;
  const meshes = []; root.traverse((o) => { if (o.isSkinnedMesh && o.geometry.index) meshes.push(o); });
  if (!meshes.length) return;
  const box = new THREE.Box3();
  for (const o of meshes) { o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox); }
  const bodyR = box.getSize(new THREE.Vector3()).length() / 2;
  for (const o of meshes) {
    const g = o.geometry, pa = g.attributes.position, n = pa.count, glow = !!o.material.isMeshBasicMaterial;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { pos[i * 3] = pa.getX(i); pos[i * 3 + 1] = pa.getY(i); pos[i * 3 + 2] = pa.getZ(i); }
    const full = Uint32Array.from(g.index.array);
    const sources = g.userData.sources ?? [{ type: o.name, tris: full.length / 3, r: Infinity }];
    const levels = [full];
    for (const level of [1, 2]) {
      const out = [];
      let t0 = 0;
      for (const src of sources) {
        const sub = full.subarray(t0 * 3, (t0 + src.tris) * 3); t0 += src.tris;
        if (!glow && !keepsPiece(src, level, cfg, bodyR)) continue;
        // clothes and hair lie in layers: simplified hard, an outer layer sinks and the one under it shows through
        const keep = o.name === 'worn' && cfg.keepWorn ? cfg.keepWorn[level] : cfg.keep[level];
        const target = Math.max(3, Math.floor((sub.length / 3) * keep) * 3);
        const [idx] = MeshoptSimplifier.simplify(sub, pos, 3, target, cfg.error[level], []);
        out.push(idx);
      }
      const merged = new Uint32Array(out.reduce((k, a) => k + a.length, 0));
      let at = 0; for (const a of out) { merged.set(a, at); at += a.length; }
      levels.push(merged);
    }
    const all = new Uint32Array(levels.reduce((k, a) => k + a.length, 0));
    const ranges = []; let at = 0;
    for (const a of levels) { all.set(a, at); ranges.push([at, a.length]); at += a.length; }
    g.setIndex(new THREE.BufferAttribute(all, 1));
    g.setDrawRange(0, full.length);
    o.userData.lod = ranges;
  }
}

/** Show level 0..2 of every mesh with levels; level 3, or shown = false (off screen), hides them (no draw
 *  calls at all). Callers switch the person's own object, never these meshes, so the two never fight. */
export function setLod(root, level, shown = true) {
  root.traverse((o) => {
    const r = o.userData.lod; if (!r) return;
    o.visible = shown && level < 3;
    if (level < 3) o.geometry.setDrawRange(r[level][0], r[level][1]);
  });
}
