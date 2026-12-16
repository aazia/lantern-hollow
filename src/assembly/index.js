// The assembly core: one way to turn a kit + a spec into a living, animated thing. Creatures
// (src/creatures) and characters (bipeds: goblins, wardens, settlers, the cast) are thin
// layers that turn their own data (a genome, a character preset) into this spec.
//
// spec = {
//   morphs:   {name: weight}                       skeleton morphs
//   keep:     [layer mesh names]                   coats/layers/clothes/hair to show (sanitised names)
//   material: (mesh, topNode) -> Material          for the body and kept layers
//   parts:    [{type, socket, scale, mirror, hidden, material(src, isGlow)}]  hidden: off until showPart
//   size:     body length in game units (kit neutralLength = 1 unit of scale)
//   speed:    clip speed multiplier
//   skip:     optional (partIndex, socketName) -> true to leave a piece off (an individual's missing part)
//   merge:    optional {worn: {layerName: colour}, wornMaterial(mesh)}: bake morphs and merge
//             into few skinned meshes (people: ~20 draw calls -> under 10; src/assembly/merge.js)
// }
// Returns { object, root, mixer, clips, play(name), expression(name), showPart(type, on), glowMeshes }.
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { restoreNames } from './kit.js';
import { morphAndRebind, feetDrop } from './rebind.js';
import { attachParts } from './sockets.js';
import { rebaseClips, splitFace, player } from './motion.js';
import { mergeCharacter } from './merge.js';
import { EXPRESSION_MOUTH } from './mouths.js';

export { loadKit, san, b2t } from './kit.js';

export function assemble(kit, spec) {
  const { info } = kit;
  const root = cloneSkinned(kit.armature);  // the armature node holds the bones and the skinned meshes
  const renamed = restoreNames(root, info);
  const keep = new Set(['bodyskin', ...spec.keep]);
  const drop = [];
  root.traverse((o) => { if ((o.isMesh || o.isGroup) && o.parent === root && o.name && !keep.has(o.name) && !o.isBone && o.type !== 'Bone') drop.push(o); });
  drop.forEach((o) => o.removeFromParent());
  const { bones, restLocal } = morphAndRebind(root, info, spec.morphs);
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.material = spec.material(o, o.parent === root ? o : o.parent);
    o.frustumCulled = false;
  });
  let glowMeshes = attachParts(kit, bones, spec.morphs, spec.parts, spec.skip);
  if (spec.merge) {
    let body = null; root.traverse((o) => { if (o.isSkinnedMesh && (o.name === 'bodyskin' || o.parent?.name === 'bodyskin')) body = body || o; });
    if (body) glowMeshes = mergeCharacter(root, body, spec.merge.worn, spec.merge.wornMaterial);
  }
  const object = new THREE.Group(); object.add(root); root.position.y = -feetDrop(info, spec.morphs);
  object.scale.setScalar(spec.size / (info.neutralLength || 1.75));  // size = body length
  const clips = splitFace(rebaseClips(kit.gltf.animations, { bones, restLocal, renamed }), info.faceBones);
  const { mixer, play, expression: face } = player(root, clips, spec.speed);
  const mouths = []; root.traverse((o) => { if (o.isMesh && o.material?.userData?.setMouth) mouths.push(o.material); });
  const expression = (name) => { for (const m of mouths) m.userData.setMouth(EXPRESSION_MOUTH[name] || 'rest'); return face(name); };
  const hiddenParts = []; root.traverse((o) => { if (o.userData.hiddenPart) hiddenParts.push(o); });
  /** Show or hide a prop that is off by default (a snuffbox, the cards) while a clip needs it. */
  const showPart = (type, on = true) => { for (const o of hiddenParts) if (o.userData.hiddenPart === type) o.visible = on; };
  return { object, root, mixer, clips, play, expression, showPart, glowMeshes };
}
