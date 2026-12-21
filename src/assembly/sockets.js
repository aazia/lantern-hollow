// Parts at sockets. Sockets (extras.kit) carry bone, position, normal, forward and morph
// deltas; a part is authored in socket space (+Z out of the surface, -Y forward, built for
// the right side) and mirrored for sockets ending in L.
import * as THREE from 'three';
import { san, b2t } from './kit.js';

const FWD = new THREE.Vector3(), UP = new THREE.Vector3(), X = new THREE.Vector3();
export function socketMatrix(pos, normal, fwd) {
  UP.copy(normal).normalize();
  FWD.copy(fwd).addScaledVector(UP, -fwd.dot(UP)).normalize();
  if (FWD.lengthSq() < 1e-6) FWD.set(0, 0, 1);
  X.crossVectors(UP, FWD).normalize();
  return new THREE.Matrix4().makeBasis(X, UP, FWD).setPosition(pos);
}

/** A socket name may stand for a pair or row: 'eyeA' -> eyeAL, eyeAR; 'foot' -> foot0L ... */
export function expandSocket(info, sock) {
  return info.sockets[sock] ? [sock] : Object.keys(info.sockets).filter((s) => s.startsWith(sock) && /^(?:[LR]|\d[LR])$/.test(s.slice(sock.length)));
}

/** Attach parts: [{ type, socket, scale, mirror, hidden, material(srcMaterial, isGlow, side) }].
 *  skip(partIndex, socketName): that piece is lost (an individual missing an antenna): only a short
 *  stub stays (squashed along the socket's outward axis), and its glowing tip is gone.
 *  Every piece is tagged userData { part, side: 'L' | 'R' | null, glow }.
 *  Returns the glowing meshes (for bloom or LOD). */
/** A wing at fold 1: turned this far (radians, about the part's own x, y, z) from spread. */
const FOLD = { x: 0, y: 1.3, z: 0 };
export function attachParts(kit, bones, weights, parts, skip = null) {
  const { info } = kit, glowMeshes = [];
  parts.forEach((p, index) => {
    // a part's pieces: 'part:<type>' at the part's socket, 'part:<type>@<socket>' pinned to
    // another socket (a lure's bulb, a hindwing), each with an optional ':glow' twin
    const re = new RegExp('^part' + san(p.type) + '(?:@([A-Za-z0-9_]+?))?(glow)?$');
    const pieces = Object.keys(kit.byName).map((k) => [k, re.exec(k)]).filter(([, m]) => m);
    for (const [key, m] of pieces) for (const sname of expandSocket(info, m[1] || p.socket)) {
      const s = info.sockets[sname]; const bone = bones[s.bone]; if (!bone) continue;
      const stub = !!(skip && skip(index, sname));
      if (stub && m[2]) continue;  // a lost part's glowing tip goes with it
      if (m[2] && p.spots === false) continue;  // wings without their glowing eyespots (Augie's smoked glass)
      const side = /L$/.test(sname) ? 'L' : /R$/.test(sname) ? 'R' : null;
      const pos = b2t(s.pos); for (const [mm, w] of Object.entries(weights)) { const d = s.morph?.[mm]; if (d && w) pos.addScaledVector(b2t(d), w); }
      const M = socketMatrix(pos, b2t(s.normal), b2t(s.fwd));
      const glow = !!m[2];
      const inst = kit.byName[key].clone(true);
      inst.traverse((o) => { if (o.isMesh) { o.material = p.material(o.material, glow, side); o.frustumCulled = false; o.userData.part = { index, type: p.type, side, glow, ...(stub ? { stub: true } : {}) }; if (glow) glowMeshes.push(o); } });
      const holder = new THREE.Object3D();
      bone.updateMatrixWorld(true);
      new THREE.Matrix4().copy(bone.matrixWorld).invert().multiply(M).decompose(holder.position, holder.quaternion, holder.scale);
      inst.position.set(0, 0, 0); inst.quaternion.identity();
      const k = p.scale ?? 1; inst.scale.set(sname.endsWith('L') && p.mirror !== false ? -k : k, k, k);
      if (stub) inst.scale.multiply(new THREE.Vector3(.75, .2, .75));  // +Y is out of the surface
      // a folded wing lies down the back (fold 0..1); the left one mirrors the right
      if (p.fold) inst.rotation.set(FOLD.x * p.fold, FOLD.y * p.fold * (side === 'L' ? -1 : 1), FOLD.z * p.fold * (side === 'L' ? -1 : 1));
      if (p.hidden) { holder.visible = false; holder.userData.hiddenPart = p.type; }  // shown by showPart while a clip needs it
      holder.add(inst); bone.add(holder);
    }
  });
  return glowMeshes;
}
