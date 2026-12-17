// The game's memorial trees (asset game-memorials): Astra's Batch 6 (made by Azia with Astra), 6 kin × 4 stages ×
// 3 levels = 72 rigged trees, into assets/models/memorials/: one <name>.glb per tree (meshopt; every shape key,
// the 17-bone rig, her colour layers _DAY, _PAINT and _SWAY, and her marker nodes kept) and their one shared atlas,
// atlas.webp (each of her files embeds the same 512 px atlas; the game loads it once and puts it on every tree).
//
// Her sources aren't in the repo (27.6 MB; PM and Azia, 2026-12-16): they are in Drive, "astra out" / Batch 6 -
// Memorial Trees / Game. Download that folder, then
//   node tools/assets/memorials.mjs <folder holding her Game/ GLBs>
// Every file is checked against assets/src/astra/batch-6-memorials/SHA256SUMS.txt (from her manifest) before use,
// and only read as data. Without a folder, it checks that the built files are all there (CI).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { ROOT } from './kits.mjs';

const SRC = path.join(ROOT, 'assets/src/astra/batch-6-memorials');
const OUT = path.join(ROOT, 'assets/models/memorials');
const sums = fs
  .readFileSync(path.join(SRC, 'SHA256SUMS.txt'), 'utf8')
  .trim()
  .split('\n')
  .map((l) => l.split(/\s+/));
const from = process.argv[2];

if (!from) {
  const missing = sums.map(([, f]) => f).filter((f) => !fs.existsSync(path.join(OUT, f)));
  if (!fs.existsSync(path.join(OUT, 'atlas.webp'))) missing.push('atlas.webp');
  if (missing.length) throw new Error(`memorials: not built: ${missing.join(', ')} (see the header for how)`);
  console.log(`memorials: ${sums.length} trees and the atlas are built`);
  process.exit(0);
}

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
fs.mkdirSync(OUT, { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'memorials-'));
let atlas = null;
let triangles = 0;
try {
  for (const [sum, file] of sums) {
    const src = path.join(from, file);
    const got = crypto.createHash('sha256').update(fs.readFileSync(src)).digest('hex');
    if (got !== sum) throw new Error(`${file}: checksum ${got} is not hers (${sum})`);
    const doc = await io.read(src);
    // the shared atlas: the same image in every file; keep one, take it off the materials
    for (const t of doc.getRoot().listTextures()) {
      const img = Buffer.from(t.getImage());
      if (!atlas) atlas = img;
      else if (!atlas.equals(img)) throw new Error(`${file}: its atlas differs from the others`);
    }
    for (const m of doc.getRoot().listMaterials()) m.setBaseColorTexture(null);
    for (const t of doc.getRoot().listTextures()) t.dispose();
    if (file.endsWith(`${file.replace(/(_lod\d)?\.glb$/, '')}.glb`) && !/_lod\d\.glb$/.test(file))
      triangles = Math.max(
        triangles,
        doc
          .getRoot()
          .listMeshes()
          .reduce((t, m) => t + m.listPrimitives().reduce((a, p) => a + (p.getIndices()?.getCount() ?? 0) / 3, 0), 0),
      );
    const bare = path.join(tmp, file);
    await io.write(bare, doc);
    execFileSync(
      'npx',
      ['gltf-transform', 'optimize', bare, path.join(OUT, file), '--compress', 'meshopt', '--simplify', 'false',
        '--join', 'false', '--palette', 'false', '--instance', 'false', '--flatten', 'false', '--prune', 'false',
        '--weld', 'false', '--resample', 'false'],
      { cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'] },
    );
  }
  const sharp = (await import('sharp')).default;
  await sharp(atlas).webp({ quality: 90 }).toFile(path.join(OUT, 'atlas.webp'));
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
const bytes = fs.readdirSync(OUT).reduce((t, f) => t + fs.statSync(path.join(OUT, f)).size, 0);
console.log(`EXPORTED ${OUT}#largest-tree tris ${triangles}`);
console.log(`memorials: ${sums.length} trees + atlas.webp, ${(bytes / 1e6).toFixed(2)} MB`);
