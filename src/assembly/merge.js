// Fewer draw calls per character. Measured (tools/sheet/crowd.html, MacBook Air M2): drawing
// costs about 17 µs per draw call, so a crowd is limited by how many meshes each person is
// made of, not by triangles. After assembly, while the skeleton is still at its bind pose:
//   1. bake the (fixed) morph weights into the skinned geometry and drop the morph targets;
//   2. worn layers (clothes, hair) carry their colour per vertex and become ONE skinned mesh;
//   3. rigid parts become skinned too (weight 1 to their bone) and merge into one skinned
//      mesh per material;
//   4. each merged mesh is welded back into an indexed mesh (mergeVertices). Measured again
//      (2026-12-16, 28 people): the crowd is limited by GPU vertex skinning, not draw calls (the
//      CPU submits a whole frame in about 1 ms); triangle soup skins 3 vertices per triangle with
//      no reuse, and welding took people from 7.7 to 4.9 ms on High, 6.0 to 3.8 ms on Low.
// The result looks the same (tools/sheet compares) and animates the same.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

/** Bake the current morph influences into position/normal and remove the morph targets. */
export function bakeMorphs(mesh) {
  const g = mesh.geometry, inf = mesh.morphTargetInfluences;
  if (!g.morphAttributes.position || !inf) return;
  const geo = g.clone();
  for (const key of ['position', 'normal']) {
    const base = geo.attributes[key], targets = g.morphAttributes[key];
    if (!base || !targets) continue;
    for (let t = 0; t < targets.length; t++) {
      const w = inf[t]; if (!w) continue;
      const d = targets[t];
      for (let i = 0; i < base.count; i++) base.setXYZ(i, base.getX(i) + w * d.getX(i), base.getY(i) + w * d.getY(i), base.getZ(i) + w * d.getZ(i));
    }
    if (key === 'normal') for (let i = 0; i < base.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(base, i).normalize(); base.setXYZ(i, v.x, v.y, v.z); }
  }
  geo.morphAttributes = {}; geo.morphTargetsRelative = false;
  mesh.geometry = geo; mesh.morphTargetInfluences = undefined; mesh.morphTargetDictionary = undefined;
  mesh.updateMorphTargets();
}

const keepCommon = (geos) => {
  const names = Object.keys(geos[0].attributes).filter((n) => geos.every((g) => g.attributes[n]));
  for (const g of geos) for (const n of Object.keys(g.attributes)) if (!names.includes(n)) g.deleteAttribute(n);
  return geos;
};
const nonIndexed = (g) => (g.index ? g.toNonIndexed() : g.clone());

/** Vertex colour as 4 floats (glTF may give 3 or 4, floats or normalised integers). */
function rgba(g, tint = null) {
  const col = g.attributes.color, n = g.attributes.position.count, out = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    out[i * 4] = (col ? col.getX(i) : 1) * (tint ? tint.r : 1); out[i * 4 + 1] = (col ? col.getY(i) : 1) * (tint ? tint.g : 1);
    out[i * 4 + 2] = (col ? col.getZ(i) : 1) * (tint ? tint.b : 1); out[i * 4 + 3] = 1;
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(out, 4));
  return g;
}

/** A rigid mesh hanging off a bone, re-expressed as skinned geometry in `skinned`'s bind space. */
function rigidToSkinned(mesh, boneIndex, toBind) {
  const g = nonIndexed(mesh.geometry);
  const m = new THREE.Matrix4().multiplyMatrices(toBind, mesh.matrixWorld);
  g.applyMatrix4(m);
  if (m.determinant() < 0) {  // mirrored parts: keep the faces pointing out
    for (const a of Object.values(g.attributes)) for (let i = 0; i < a.count; i += 3) for (let k = 0; k < a.itemSize; k++) {
      const x = a.array[(i + 1) * a.itemSize + k]; a.array[(i + 1) * a.itemSize + k] = a.array[(i + 2) * a.itemSize + k]; a.array[(i + 2) * a.itemSize + k] = x;
    }
  }
  const n = g.attributes.position.count;
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(n * 4).map((_, i) => (i % 4 === 0 ? boneIndex : 0)), 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Float32Array(n * 4).map((_, i) => (i % 4 === 0 ? 1 : 0)), 4));
  return rgba(g);
}

/** A key for materials that can share a draw once their colour is in the vertices, or null for any material
 *  with its own shader code or uniforms (those keep their own draw). */
function plainKey(m) {
  const custom = Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile');
  if ((custom && m.userData.mergeFn !== m.onBeforeCompile) || !(m.isMeshLambertMaterial || m.isMeshBasicMaterial)) return null;
  return [m.type, m.map?.uuid ?? '', m.emissive?.getHexString() ?? '', m.emissiveIntensity ?? '', m.side, m.transparent, m.opacity,
    m.alphaTest, m.depthWrite, m.fog, m.toneMapped, m.customProgramCacheKey?.() ?? '', custom ? 'painted' : ''].join('|');
}
/** Multiply a material's colour into the geometry's (4-float) vertex colours. */
function tintVertices(g, m) {
  const a = g.attributes.color.array, c = m.color;
  for (let i = 0; i < a.length; i += 4) { a[i] *= c.r; a[i + 1] *= c.g; a[i + 2] *= c.b; }
}
function whiteCopy(m) {
  const w = m.clone(); w.color.set(1, 1, 1); w.vertexColors = true; w.userData = { ...m.userData };
  // clone() drops the shader hooks: carry the painted look over
  if (Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile')) { w.onBeforeCompile = m.onBeforeCompile; w.customProgramCacheKey = m.customProgramCacheKey; }
  return w;
}

/** Merge triangle-soup pieces into one welded, indexed geometry. Each piece's triangles stay in order, and
 *  geometry.userData.sources records them ({type, tris, r}: what it was, how many triangles, its size) so the
 *  level-of-detail builder (lod.js) can drop small pieces in the distance. */
function welded(geos, types) {
  const sources = geos.map((g, i) => {
    g.computeBoundingSphere();
    return { type: types[i] || '', tris: g.attributes.position.count / 3, r: g.boundingSphere?.radius ?? 0 };
  });
  const geo = mergeVertices(mergeGeometries(geos));
  geo.userData.sources = sources;
  return geo;
}

/**
 * root: the assembled armature node; body: its body SkinnedMesh; worn: {meshName: colour} for
 * clothes and hair; wornMaterial(srcMesh) -> one shared Material for all worn layers (white:
 * the colour is in the vertices). Returns the merged glowing meshes.
 */
export function mergeCharacter(root, body, worn, wornMaterial) {
  root.updateMatrixWorld(true);
  const skeleton = body.skeleton, toBind = body.bindMatrix.clone().invert();
  const meshes = []; root.traverse((o) => { if (o.isMesh) meshes.push(o); });
  for (const o of meshes) if (o.isSkinnedMesh) bakeMorphs(o);

  // worn layers -> one skinned mesh, colour in the vertices
  const wornMeshes = meshes.filter((o) => o.isSkinnedMesh && worn[(o.parent === root ? o : o.parent).name]);
  if (wornMeshes.length) {
    const geos = keepCommon(wornMeshes.map((o) => {
      const g = rgba(nonIndexed(o.geometry), new THREE.Color(worn[(o.parent === root ? o : o.parent).name]));
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(toBind, o.matrixWorld));  // same bind space as the body
      return g;
    }));
    const merged = new THREE.SkinnedMesh(welded(geos, wornMeshes.map((o) => (o.parent === root ? o : o.parent).name)), wornMaterial(wornMeshes[0]));
    merged.name = 'worn'; merged.frustumCulled = false;
    root.add(merged); merged.bind(skeleton, body.bindMatrix);
    for (const o of wornMeshes) (o.parent === root ? o : o.parent).removeFromParent();
  }

  // rigid parts -> one skinned mesh per material
  const byMat = new Map(), glow = [];
  for (const o of meshes) {
    if (o.isSkinnedMesh) continue;
    let b = o.parent, hidden = false; while (b && !b.isBone) { hidden ||= !!b.userData.hiddenPart; b = b.parent; }
    if (hidden) { if (o.material.isMeshBasicMaterial) glow.push(o); continue; }  // props shown only when needed stay their own (invisible, so free) meshes
    const bi = b ? skeleton.bones.indexOf(b) : -1; if (bi < 0) continue;
    const key = plainKey(o.material) ?? o.material;
    if (!byMat.has(key)) byMat.set(key, []);
    byMat.get(key).push([o, bi]);
  }
  for (const [key, list] of byMat) {
    // plain materials that differ only in colour share one draw: each prop's colour goes into its vertices
    // (colour x vertex colour, the same product the shader would take), and the shared material is white
    const plain = typeof key === 'string', mat0 = list[0][0].material;
    const geos = keepCommon(list.map(([o, bi]) => { const g = rigidToSkinned(o, bi, toBind); if (plain) tintVertices(g, o.material); return g; }));
    const mat = plain ? whiteCopy(mat0) : mat0;
    const merged = new THREE.SkinnedMesh(welded(geos, list.map(([o]) => o.userData.part?.type ?? o.name)), mat);
    merged.name = 'parts'; merged.frustumCulled = false;
    root.add(merged); merged.bind(skeleton, body.bindMatrix);
    if (mat.isMeshBasicMaterial) glow.push(merged);
    for (const [o] of list) o.removeFromParent();
  }
  return glow;
}
