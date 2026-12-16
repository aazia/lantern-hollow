// The Moonbell (decisions/2026-12-16-visuals-giants-batch-1.md): Astra's first-package giant, standing where batch 1's
// red spotted giants stood. Exactly the two files Azia saw in the style test, plain glTF, 5.5 m from the foot.
import { describe, expect, it } from 'vitest';
import crypto from 'node:crypto';
import fs from 'node:fs';

const DIR = 'assets/models/moonbell';
const SHA = {
  'moonbell.glb': 'b63f97a19554f5c4d44513c12523a916bea36c60deb85e8ab95a2b9a49455595',
  'moonbell_lod1.glb': '602ed0beeaffdbf8549479ac84221a63ebdd5fc88f6d39623233aa7c09582aa2',
};
interface Gltf {
  extensionsUsed?: string[];
  images?: unknown[];
  meshes: { primitives: { attributes: Record<string, number> }[] }[];
  accessors: { min: number[]; max: number[] }[];
}
function gltf(f: string): { json: Gltf } {
  const b = fs.readFileSync(`${DIR}/${f}`),
    n = b.readUInt32LE(12);
  return { json: JSON.parse(b.subarray(20, 20 + n).toString()) };
}

describe('the Moonbell', () => {
  it('is exactly the two files from the style test', () => {
    expect(fs.readdirSync(DIR).sort()).toEqual(Object.keys(SHA).sort());
    for (const [f, h] of Object.entries(SHA))
      expect(
        crypto
          .createHash('sha256')
          .update(fs.readFileSync(`${DIR}/${f}`))
          .digest('hex'),
        f,
      ).toBe(h);
  });
  for (const f of Object.keys(SHA))
    it(`${f}: one painted mesh (vertex colours, no images, no extensions), 5.5 m tall from its foot`, () => {
      const { json } = gltf(f);
      expect(json.extensionsUsed ?? []).toEqual([]);
      expect(json.images ?? []).toEqual([]);
      expect(json.meshes).toHaveLength(1);
      const p = json.meshes[0]?.primitives ?? [];
      expect(p).toHaveLength(1);
      const at = p[0]?.attributes ?? {};
      expect(Object.keys(at).sort()).toEqual(['COLOR_0', 'NORMAL', 'POSITION']);
      const pos = json.accessors[at.POSITION ?? -1];
      expect(pos?.max[1]).toBeCloseTo(5.51, 1);
      expect(Math.abs(pos?.min[1] ?? 9)).toBeLessThan(0.2);
    });
});
