// The game's landmarks.glb (asset game-landmarks): Astra's Batch 3 landmark props (assets/src/astra/batch-3/, made by
// Azia with Astra), in one file the game reads by node name:
//   <id>, <id>_lod1, <id>_lod2   the meshes (one each; extras.glow marks her `_glow` materials: bright paint may glow)
//   <id>@<socket>                her empty marker nodes (lamp, glow, pot), from level 0, at their local positions
// ids: wishing-well, market-stall-bernardo, bonfire, bonfire-communing-orb, cooking-set-spit, cooking-set-pot, forum-board,
// the-braid; and from Batch 3b (assets/src/astra/batch-3b/) the Upper Years' four bottle homes,
// upper-years-dwellings-<orb-keeper|planter|bringer|eldest>, whose separate liquid_glow mesh becomes the glowing model
// <id>-liquid (<id>-liquid, _lod1, _lod2).
// Her models are metres, +Y up, front +Z, pivot at the base: nothing here moves, scales or re-centres them.
// Usage: node tools/assets/landmarks.mjs [out]   (default assets/models/landmarks.glb; meshopt, maps as WebP)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { Document, NodeIO } from '@gltf-transform/core';
import { mergeDocuments, dedup, prune, unpartition } from '@gltf-transform/functions';
import { ROOT } from './kits.mjs';

export const HOMES = ['orb-keeper', 'planter', 'bringer', 'eldest'].map((h) => `upper-years-dwellings-${h}`);
export const IDS = ['wishing-well', 'market-stall-bernardo', 'bonfire', 'bonfire-communing-orb', 'cooking-set-spit', 'cooking-set-pot', 'forum-board', 'the-braid', ...HOMES];
const LODS = ['', '_lod1', '_lod2'];
const SRC = path.join(ROOT, 'assets/src/astra/batch-3');
const SRC_3B = path.join(ROOT, 'assets/src/astra/batch-3b');
const out = path.resolve(ROOT, process.argv[2] || 'assets/models/landmarks.glb');
const io = new NodeIO();

const doc = new Document();
doc.createBuffer();
const scene = doc.createScene('landmarks');
doc.getRoot().setDefaultScene(scene);

for (const id of IDS)
  for (const lod of LODS) {
    const file = path.join(HOMES.includes(id) ? SRC_3B : SRC, `${id}${lod}.glb`);
    const src = await io.read(file);
    const map = mergeDocuments(doc, src);
    const nodes = src.getRoot().listNodes();
    const meshes = nodes.filter((n) => n.getMesh());
    // a bottle home's second mesh is its liquid (identity transform under the body, as she made it)
    const liquid = HOMES.includes(id) ? 'liquid_glow' : null;
    const named = meshes.map((n) => n.getName()).sort().join(',');
    if (named !== [id, liquid].filter(Boolean).sort().join(','))
      throw new Error(`${file}: expected mesh nodes ${[id, liquid].filter(Boolean).join(' and ')}, got ${named}`);
    for (const n of nodes) {
      const m = map.get(n);
      for (const p of m.listParents()) if (p.propertyType === 'Scene' || p.propertyType === 'Node') p.removeChild(m);
      if (n.getMesh()) {
        const mat = n.getMesh().listPrimitives()[0].getMaterial();
        const isLiquid = n.getName() === liquid;
        m.setName(isLiquid ? `${id}-liquid${lod}` : `${id}${lod}`).setExtras({
          ...n.getExtras(),
          glow: isLiquid || /_glow$/.test(mat?.getName() ?? ''),
        });
        m.getMesh().setName(m.getName());
        scene.addChild(m);
      } else if (lod === '') {
        m.setName(`${id}@${n.getName()}`);
        scene.addChild(m);
      } else m.dispose();
    }
  }
for (const s of doc.getRoot().listScenes()) if (s !== scene) s.dispose();
// one shared buffer for every merged file
const buf = doc.getRoot().listBuffers()[0];
for (const a of doc.getRoot().listAccessors()) a.setBuffer(buf);
for (const b of doc.getRoot().listBuffers()) if (b !== buf) b.dispose();
await doc.transform(dedup(), prune({ keepLeaves: true }), unpartition());

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'landmarks-'));
try {
  const merged = path.join(tmp, 'landmarks.glb');
  await io.write(merged, doc);
  execFileSync(
    'npx',
    ['gltf-transform', 'optimize', merged, out, '--compress', 'meshopt', '--texture-compress', 'webp',
      '--simplify', 'false', '--join', 'false', '--palette', 'false', '--instance', 'false', '--flatten', 'false',
      '--prune', 'false'],
    { cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'] },
  );
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
const tris = (name) => doc.getRoot().listMeshes().filter((m) => m.getName() === name)
  .reduce((t, m) => t + m.listPrimitives().reduce((a, p) => a + (p.getIndices()?.getCount() ?? 0) / 3, 0), 0);
for (const id of IDS) console.log(`EXPORTED ${out}#${id} tris ${tris(id) + tris(`${id}-liquid`)}`);
console.log(`landmarks: ${doc.getRoot().listMeshes().length} meshes, ${doc.getRoot().listTextures().length} textures, ${fs.statSync(out).size} bytes`);
