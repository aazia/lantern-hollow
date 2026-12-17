// Astra's claim stake (assets/src/astra/tent-accessories, made by Azia with Astra): her files match her checksums
// and her manifest (three levels, the same 0.36 m height), the game's tents.glb carries it as stake_wood and
// stake_canvas at each level, and her layout puts it beside each tent's door, outside the walls.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import crypto from 'node:crypto';
import MANIFEST from '../../assets/src/astra/tent-accessories/manifest.json' with { type: 'json' };
import { TENT_LAYOUTS } from '../../src/world/tent-layouts.ts';
import { TENT_SHAPES } from '../../shared/settler.ts';

const DIR = 'assets/src/astra/tent-accessories';
const nodes = (file: string): string[] => {
  const b = fs.readFileSync(file);
  const g = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')) as {
    nodes: { name: string }[];
  };
  return g.nodes.map((n) => n.name);
};

describe("Astra's claim stake", () => {
  it('her files match SHA256SUMS and her manifest, at three levels of the same height', () => {
    const sums = fs
      .readFileSync(`${DIR}/SHA256SUMS.txt`, 'utf8')
      .trim()
      .split('\n')
      .map((l) => l.split(/\s+/));
    const glbs = fs
      .readdirSync(DIR)
      .filter((f) => f.endsWith('.glb'))
      .sort();
    expect(sums.map(([, f]) => f).sort()).toEqual(glbs);
    for (const [sum, f] of sums) {
      const got = crypto
        .createHash('sha256')
        .update(fs.readFileSync(`${DIR}/${f}`))
        .digest('hex');
      expect(got, f).toBe(sum);
      expect(MANIFEST.models.find((m) => m.file === f)?.sha256, f).toBe(sum);
    }
    expect(MANIFEST.models.map((m) => m.lod).sort()).toEqual([0, 1, 2]);
    for (const m of MANIFEST.models) expect(m.height_m).toBeCloseTo(0.356, 2);
  });

  it("the game's tents.glb has the stake's wood and canvas at every level", () => {
    const names = nodes('assets/models/tents.glb');
    for (const part of ['wood', 'canvas'])
      for (const l of ['', '_lod1', '_lod2']) expect(names).toContain(`stake_${part}${l}`);
  });

  it('her layout puts the stake beside the door, outside the tent', () => {
    for (const shape of TENT_SHAPES) {
      const s = TENT_LAYOUTS.layouts[shape].find((p) => p.id === 'tent-claim');
      expect(s, shape).toBeDefined();
      const [x = 0, , z = 0] = s?.position ?? [];
      expect(z, shape).toBeGreaterThan(0.6); // door side
      expect(x, shape).toBeGreaterThan(0.6); // to the door's right, away from the frog
    }
  });
});
