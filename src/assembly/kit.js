// Loading kits (assets §18.3a). A kit is one body plan built by tools/blender/lh/plan.py:
//   body          skinned, with skeleton morphs; a baked detail map (R ambient occlusion,
//                 G painted edge light, B belly mask) and a normal map
//   coat:*, layer:*   skinned layers that morph with the body; per-vertex _root/_rand/_region
//   part:*        rigid parts in socket space; material names ("slot:<name>") say which
//                 palette colour tints them. 'part:<type>@<socket>' pins a piece to another
//                 socket, ':glow' marks the glowing twin
//   extras.kit    bone and socket morph deltas, feet drop, clip names (Blender axes)
// What a kit offers is also listed in src/creatures/plans.gen.js (tools/assets/kits.mjs).
import * as THREE from 'three';

const kits = new Map();
/** three.js sanitises node names on load: 'part:eye.round' -> 'parteyeround'. */
export const san = (s) => s.replace(/\s/g, '_').replace(/[\[\]\.:\/]/g, '');
/** Blender (Z up) -> glTF/three (Y up). */
export const b2t = (v) => new THREE.Vector3(v[0], v[2], -v[1]);

/** Load (once) the kit for a body plan. */
export async function loadKit(plan, loader, base = 'assets/src/models/creatures/') {
  if (kits.has(plan)) return kits.get(plan);
  const p = loader.loadAsync(`${base}kit-${plan}.glb`).then((g) => {
    let info = null, armature = null;
    g.scene.traverse((o) => { if (o.userData && o.userData.kit) { info = JSON.parse(o.userData.kit); armature = o; } });
    if (!info) throw new Error(`kit-${plan}: no kit extras`);
    const byName = {};
    g.scene.traverse((o) => { if (o.name) byName[o.name] = byName[o.name] || o; });
    // glTF export converts POSITION to Y-up but not custom attributes: bring _root along
    g.scene.traverse((o) => {
      const r = o.geometry?.attributes?._root; if (!r) return;  // runs once per kit load
      for (let i = 0; i < r.count; i++) { const y = r.getY(i), z = r.getZ(i); r.setY(i, z); r.setZ(i, -y); }
      r.needsUpdate = true;
    });
    return { plan, gltf: g, info, armature, byName };
  });
  kits.set(plan, p);
  return p;
}

/** A bone and the body mesh can share a name ('body'); the loader then calls the bone
 *  'body_1'. Give the mesh its own name ('bodyskin') and the bones their kit names back.
 *  Returns { renamed: {loaderName: kitName} } for remapping clip tracks. */
export function restoreNames(root, info) {
  const renamed = {};
  root.traverse((o) => { if (o.isSkinnedMesh && o.name === 'body') o.name = 'bodyskin'; });
  const boneNames = new Set(); root.traverse((o) => { if (o.isBone) boneNames.add(o.name); });
  root.traverse((o) => {
    const m = o.isBone && /^(.*)_(\d+)$/.exec(o.name);
    if (m && !boneNames.has(m[1]) && (info.bones[info.morphs[0]]?.[m[1]] || Object.values(info.sockets).some((s) => s.bone === m[1]) || m[1] === 'body')) { renamed[o.name] = m[1]; o.name = m[1]; }
  });
  return renamed;
}
