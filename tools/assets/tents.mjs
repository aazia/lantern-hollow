// The game's tents.glb (asset game-tents): Astra's repainted tents (assets/src/astra/tents/, made by Azia
// with Astra) plus the claim pieces from tools/blender/tent.py, in one file the game reads by mesh name:
//   tent_<shape>_canvas, tent_<shape>_gear, each with _lod1 and _lod2; claim_flag, claim_peg, claim_stick;
//   inside_<item> and inside_<item>_lod1: the furniture inside (assets/src/astra/tent-insides/);
//   stake_wood and stake_canvas, each with _lod1 and _lod2: her claim stake (assets/src/astra/tent-accessories/).
// Astra's meshes are already door +Z (tent.py's are door −Z, turned by the loader): their nodes carry
// extras { door: "+z" } so src/world/tents.ts leaves them as they are.
// Usage: node tools/assets/tents.mjs [out]   (default assets/models/tents.glb; compressed with meshopt, maps as WebP)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { NodeIO } from '@gltf-transform/core';
import { mergeDocuments, dedup, prune, unpartition } from '@gltf-transform/functions';
import { ROOT } from './kits.mjs';

const SHAPES = ['ridge', 'dome', 'lean-to'];
const LODS = ['', '_lod1', '_lod2'];
const INSIDES = ['stool', 'pantry-box', 'food-bowl', 'mat'];
const out = path.resolve(ROOT, process.argv[2] || 'assets/models/tents.glb');
const io = new NodeIO();

const doc = await io.read(path.join(ROOT, 'assets/src/models/tents.glb'));
const scene = doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0];
// keep only the claim pieces from tent.py; the tents themselves come from Astra
for (const n of doc.getRoot().listNodes()) if (n.getName().startsWith('tent_')) n.dispose();

/** Merge one of Astra's files: its mesh nodes (exactly `expect`) are renamed by `name` and moved into the scene. */
async function add(file, expect, name, extras = {}) {
  const src = await io.read(path.join(ROOT, file));
  const map = mergeDocuments(doc, src);
  const parts = src.getRoot().listNodes().filter((n) => n.getMesh());
  const names = parts.map((n) => n.getName()).sort().join(',');
  if (names !== expect) throw new Error(`${file}: expected meshes ${expect}, found ${names}`);
  for (const n of parts) {
    const m = map.get(n);
    m.setName(name(n.getName())).setExtras(extras);
    m.getMesh().setName(m.getName());
    for (const s of m.listParents().filter((p) => p.propertyType === 'Scene')) s.removeChild(m);
    scene.addChild(m);
  }
}
for (const shape of SHAPES)
  for (const lod of LODS)
    await add(`assets/src/astra/tents/tent-${shape}${lod}.glb`, 'canvas,gear', (n) => `tent_${shape}_${n}${lod}`, { door: '+z' });
// the furniture inside: LOD0 and LOD1 only (interiors aren't drawn past 35 m)
for (const item of INSIDES)
  for (const lod of ['', '_lod1'])
    await add(`assets/src/astra/tent-insides/tent-insides-${item}${lod}.glb`, `tent-insides-${item}`, () => `inside_${item}${lod}`);
// her claim stake: wood plus an owner-coloured canvas pennant, all three levels
for (const lod of LODS)
  await add(`assets/src/astra/tent-accessories/tent-claim${lod}.glb`, 'canvas,wood', (n) => `stake_${n}${lod}`);
for (const s of doc.getRoot().listScenes()) if (s !== scene) s.dispose();
doc.getRoot().setDefaultScene(scene);
await doc.transform(dedup(), prune(), unpartition());

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tents-'));
try {
  const merged = path.join(tmp, 'tents.glb');
  await io.write(merged, doc);
  execFileSync(
    'npx',
    ['gltf-transform', 'optimize', merged, out, '--compress', 'meshopt', '--texture-compress', 'webp',
      '--simplify', 'false', '--join', 'false', '--palette', 'false', '--instance', 'false', '--flatten', 'false'],
    { cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'] },
  );
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
// one EXPORTED line per tent at full detail (canvas + gear), for the manifest's triangle budget
const triangles = (name) => doc.getRoot().listMeshes().filter((m) => m.getName() === name)
  .reduce((t, m) => t + m.listPrimitives().reduce((a, p) => a + (p.getIndices()?.getCount() ?? 0) / 3, 0), 0);
for (const shape of SHAPES)
  console.log(`EXPORTED ${out}#${shape} tris ${triangles(`tent_${shape}_canvas`) + triangles(`tent_${shape}_gear`)}`);
console.log(`tents: ${doc.getRoot().listMeshes().length} meshes, ${doc.getRoot().listTextures().length} textures, ${fs.statSync(out).size} bytes`);
