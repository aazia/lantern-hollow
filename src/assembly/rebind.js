// Morphing a kit: shape keys on the skinned meshes, then the bones' rest positions moved by
// the same morph weights (extras.kit bone deltas), then the skin rebound to the new rest.
import * as THREE from 'three';
import { b2t } from './kit.js';

/** weights: {morph: weight}. Returns { bones: {name: Bone}, restLocal: {name: Vector3} }. */
export function morphAndRebind(root, info, weights) {
  root.traverse((o) => {
    if (!o.isSkinnedMesh || !o.morphTargetDictionary) return;
    for (const [k, i] of Object.entries(o.morphTargetDictionary)) o.morphTargetInfluences[i] = weights[k] || 0;
  });
  const bones = {}; root.traverse((o) => { if (o.isBone) bones[o.name] = o; });
  root.updateMatrixWorld(true);
  const restWorld = {}, restLocal = {};
  for (const [n, b] of Object.entries(bones)) { restWorld[n] = b.getWorldPosition(new THREE.Vector3()); restLocal[n] = b.position.clone(); }
  const target = {};
  const order = []; root.traverse((o) => { if (o.isBone) order.push(o); });  // parents first
  for (const b of order) {
    const n = b.name, p = restWorld[n].clone();
    const own = Object.keys(info.bones).some((m) => info.bones[m]?.[n]);
    if (own) { for (const [m, w] of Object.entries(weights)) { const d = info.bones[m]?.[n]; if (d && w) p.addScaledVector(b2t(d[0]), w); } }
    else if (b.parent?.isBone && target[b.parent.name]) p.add(target[b.parent.name]).sub(restWorld[b.parent.name]);  // e.g. frond bones ride the head
    target[n] = p;
  }
  for (const b of order) {
    b.parent.updateMatrixWorld(true);
    b.position.copy(b.parent.worldToLocal(target[b.name].clone()));
    b.updateMatrixWorld(true);
  }
  root.traverse((o) => { if (o.isSkinnedMesh) { o.skeleton.calculateInverses(); o.bind(o.skeleton, o.matrixWorld); } });
  return { bones, restLocal };
}

/** How far the feet moved down with the morphs (so the creature still stands on the ground). */
export function feetDrop(info, weights) {
  let d = 0; for (const [m, w] of Object.entries(weights)) d += (info.feetDrop?.[m] || 0) * w;
  return d;
}
