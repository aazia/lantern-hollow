// The game's tent-frog.glb (asset game-tent-frog): Astra's tent frog (a 15 cm helper on its own 13-joint rig, with
// idle, blink, croak and hop clips) and its lily pad, made by Azia with Astra (assets/src/astra/tent-accessories/),
// at three levels each, in one file the game reads by name:
//   frog, frog_lod1, frog_lod2: a group holding that level's skeleton (body ...) and skinned meshes (pond, pads_glow);
//   pad, pad_lod1, pad_lod2: the lily pad (leaf);
//   clips <clip><level>: idle, blink, croak, hop for each level (idle_lod1, ...), bound to that level's joints.
// Usage: node tools/assets/tentFrog.mjs [out]   (default assets/models/tent-frog.glb; meshopt, nothing simplified)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { Document, NodeIO } from '@gltf-transform/core';
import { mergeDocuments, unpartition } from '@gltf-transform/functions';
import { ROOT } from './kits.mjs';

const DIR = 'assets/src/astra/tent-accessories';
const LODS = ['', '_lod1', '_lod2'];
const out = path.resolve(ROOT, process.argv[2] || 'assets/models/tent-frog.glb');
const io = new NodeIO();
const doc = new Document();
doc.createBuffer();
const scene = doc.createScene('tent-frog');
doc.getRoot().setDefaultScene(scene);

/** Merge one of her files under a new group `name`; its clips get `suffix`. */
async function add(file, name, suffix, expectMeshes) {
  const src = await io.read(path.join(ROOT, DIR, file));
  const meshes = src.getRoot().listMeshes().map((m) => m.getName()).sort().join(',');
  if (meshes !== expectMeshes) throw new Error(`${file}: expected meshes ${expectMeshes}, found ${meshes}`);
  const roots = src.getRoot().getDefaultScene().listChildren();
  const map = mergeDocuments(doc, src);
  const group = doc.createNode(name);
  for (const r of roots) {
    const m = map.get(r);
    for (const s of m.listParents().filter((p) => p.propertyType === 'Scene')) s.removeChild(m);
    group.addChild(m);
  }
  scene.addChild(group);
  for (const a of src.getRoot().listAnimations()) map.get(a).setName(`${a.getName()}${suffix}`);
}
for (const l of LODS) {
  await add(`tent-frog${l}.glb`, `frog${l}`, l, 'pads_glow,pond');
  await add(`frog-pad${l}.glb`, `pad${l}`, l, 'leaf');
}
for (const s of doc.getRoot().listScenes()) if (s !== scene) s.dispose();
await doc.transform(unpartition());

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tent-frog-'));
try {
  const merged = path.join(tmp, 'tent-frog.glb');
  await io.write(merged, doc);
  execFileSync(
    'npx',
    ['gltf-transform', 'optimize', merged, out, '--compress', 'meshopt', '--simplify', 'false', '--join', 'false',
      '--palette', 'false', '--instance', 'false', '--flatten', 'false', '--resample', 'false', '--prune', 'false'],
    { cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'] },
  );
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
const tris = (prefix) => doc.getRoot().listMeshes()
  .filter((m) => m.listParents().some((p) => p.propertyType === 'Node' && p.listParents().some((g) => g.getName?.() === prefix) ))
  .reduce((t, m) => t + m.listPrimitives().reduce((a, p) => a + (p.getIndices()?.getCount() ?? 0) / 3, 0), 0);
console.log(`EXPORTED ${out}#frog tris ${tris('frog') + tris('pad')}`);
console.log(`tent-frog: ${doc.getRoot().listMeshes().length} meshes, ${doc.getRoot().listAnimations().length} clips, ${fs.statSync(out).size} bytes`);
