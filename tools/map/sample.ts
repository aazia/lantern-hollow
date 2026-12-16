// Samples the real terrain for the painted map (tools/map/paint.py): height, and distance to the
// river's edge (negative in the water), on a grid over the map bounds in content/world/map.json.
// Run: npx tsx tools/map/sample.ts <out.bin>  (float32 pairs, row 0 = zMax, the map's top)
import fs from 'node:fs';
import { H, initTerrain1, rx, rw } from '../../src/world/terrain.ts';
import MAP from '../../content/world/map.json' with { type: 'json' };

initTerrain1();
const { xMin, xMax, zMin, zMax, pixelsPerMetre: k } = MAP;
const W = Math.round((xMax - xMin) * k), Hh = Math.round((zMax - zMin) * k);
const out = new Float32Array(W * Hh * 2);
for (let j = 0; j < Hh; j++)
  for (let i = 0; i < W; i++) {
    const x = xMin + (i + 0.5) / k, z = zMax - (j + 0.5) / k;
    out[(j * W + i) * 2] = H(x, z);
    out[(j * W + i) * 2 + 1] = Math.abs(x - rx(z)) - rw(z);
  }
fs.writeFileSync(process.argv[2], Buffer.from(out.buffer));
console.log(JSON.stringify({ W, H: Hh }));
