// The event props (asset game-event-props): Astra's Batch 9 (made by Azia with Astra) into assets/models/event-props/:
// the paper lantern, lantern pole, lantern crate, reading stone, sitting rock, towel pile and line, and three small
// palms, each at three levels (30 files; meshopt; her nodes, colour layer, _glow mesh and socket empties kept), and their
// one shared atlas as atlas.webp (her files point at batch-9-atlas.png beside them; the game loads it once).
//
// Her sources aren't in the repo, like the bridges': download her Batch 9 package, then
//   node tools/assets/event-props.mjs <her Lantern-Hollow-from-Astra folder>
// Every file is checked against assets/src/astra/batch-9-event-props/SHA256SUMS.txt (from her delivery) before use,
// and only read as data. It also measures each palm's trunk to a settler's height (for its solid in
// content/world/event-sets.json). Without a
// folder, it checks that the built files are all there (CI).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { ROOT } from './kits.mjs';

const SRC = path.join(ROOT, 'assets/src/astra/batch-9-event-props');
const OUT = path.join(ROOT, 'assets/models/event-props');
const sums = fs
  .readFileSync(path.join(SRC, 'SHA256SUMS.txt'), 'utf8')
  .trim()
  .split('\n')
  .map((l) => l.split(/\s+/));
const glbs = sums.filter(([, f]) => f.endsWith('.glb'));
const from = process.argv[2];

if (!from) {
  const missing = glbs.map(([, f]) => path.basename(f)).filter((f) => !fs.existsSync(path.join(OUT, f)));
  for (const f of ['atlas.webp', 'trunks.json']) if (!fs.existsSync(path.join(OUT, f))) missing.push(f);
  if (missing.length) throw new Error(`event-props: not built: ${missing.join(', ')} (see the header for how)`);
  console.log(`event-props: ${glbs.length} models and the atlas are built`);
  process.exit(0);
}

const check = (file) => {
  const got = crypto.createHash('sha256').update(fs.readFileSync(path.join(from, file))).digest('hex');
  const want = sums.find(([, f]) => f === file)?.[0];
  if (got !== want) throw new Error(`${file}: checksum ${got} is not hers (${want})`);
};
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
fs.mkdirSync(OUT, { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'event-props-'));
let triangles = 0;
const trunks = {};
try {
  const atlasFile = sums.find(([, f]) => f.endsWith('.png'))?.[1];
  check(atlasFile);
  for (const [, file] of glbs) {
    check(file);
    const doc = await io.read(path.join(from, file));
    for (const m of doc.getRoot().listMaterials()) m.setBaseColorTexture(null);
    for (const t of doc.getRoot().listTextures()) t.dispose();
    const base = path.basename(file);
    if (!/_lod\d\.glb$/.test(base)) {
      const meshes = doc.getRoot().listMeshes();
      triangles = Math.max(
        triangles,
        meshes.reduce((t, m) => t + m.listPrimitives().reduce((a, p) => a + (p.getIndices()?.getCount() ?? 0) / 3, 0), 0),
      );
      // a palm's trunk: the circle round its body from the ground to a settler's height (1 m), root flare and lean
      // included: what you'd walk into (the fronds above are passable)
      if (base.startsWith('palm-small')) {
        const pts = [];
        for (const node of doc.getRoot().listNodes()) {
          const mesh = node.getMesh();
          if (!mesh || node.getName().endsWith('_glow')) continue;
          const [tx, ty, tz] = node.getTranslation();
          for (const p of mesh.listPrimitives()) {
            const a = p.getAttribute('POSITION');
            for (let i = 0; i < a.getCount(); i++) {
              const [x, y, z] = a.getElement(i, []);
              if (y + ty <= 1.0) pts.push([x + tx, z + tz]);
            }
          }
        }
        const xs = pts.map((p) => p[0]),
          zs = pts.map((p) => p[1]);
        const cx = (Math.min(...xs) + Math.max(...xs)) / 2,
          cz = (Math.min(...zs) + Math.max(...zs)) / 2;
        const r = Math.max(...pts.map(([x, z]) => Math.hypot(x - cx, z - cz)));
        trunks[base.replace('.glb', '')] = { x: +cx.toFixed(2), z: +cz.toFixed(2), r: +r.toFixed(2) };
      }
    }
    const bare = path.join(tmp, base);
    await io.write(bare, doc);
    execFileSync(
      'npx',
      ['gltf-transform', 'optimize', bare, path.join(OUT, base), '--compress', 'meshopt', '--simplify', 'false',
        '--join', 'false', '--palette', 'false', '--instance', 'false', '--flatten', 'false', '--prune', 'false',
        '--weld', 'false', '--resample', 'false'],
      { cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'] },
    );
  }
  const sharp = (await import('sharp')).default;
  await sharp(path.join(from, atlasFile)).webp({ quality: 90 }).toFile(path.join(OUT, 'atlas.webp'));
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
const bytes = fs.readdirSync(OUT).reduce((t, f) => t + fs.statSync(path.join(OUT, f)).size, 0);
console.log(`EXPORTED ${OUT}#largest-prop tris ${triangles}`);
fs.writeFileSync(path.join(OUT, 'trunks.json'), JSON.stringify(trunks, null, 1) + '\n');
console.log('palm trunks (her local metres):', JSON.stringify(trunks));
console.log(`event-props: ${glbs.length} models + atlas.webp, ${(bytes / 1e6).toFixed(2)} MB`);
