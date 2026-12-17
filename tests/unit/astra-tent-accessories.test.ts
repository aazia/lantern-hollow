// Astra's tent accessories (assets/src/astra/tent-accessories, made by Azia with Astra): the claim stake, the tent
// frog and its lily pad. Her files match her checksums and her manifest (three levels each, the same size at each);
// tents.glb carries the stake as stake_wood and stake_canvas, tent-frog.glb the frog and pad levels and their clips;
// her layout puts the stake and the frog either side of each tent's door, outside the walls.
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
    for (const [id, h] of [
      ['tent-claim', 0.356],
      ['tent-frog', 0.15],
      ['frog-pad', 0.018],
    ] as const) {
      const ms = MANIFEST.models.filter((m) => m.id === id);
      expect(ms.map((m) => m.lod).sort(), id).toEqual([0, 1, 2]);
      // (her farthest pad is a flat card: a 1.6 mm leaf at 20 m+ is fine)
      for (const m of ms)
        if (!(id === 'frog-pad' && m.lod === 2)) expect(m.height_m, `${id} lod ${m.lod}`).toBeCloseTo(h, 2);
    }
  });

  it("the game's tents.glb has the stake's wood and canvas at every level", () => {
    const names = nodes('assets/models/tents.glb');
    for (const part of ['wood', 'canvas'])
      for (const l of ['', '_lod1', '_lod2']) expect(names).toContain(`stake_${part}${l}`);
  });

  it("the game's tent-frog.glb has the frog and pad at three levels and every clip at each", () => {
    const b = fs.readFileSync('assets/models/tent-frog.glb');
    const g = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')) as {
      nodes: { name: string }[];
      animations: { name: string }[];
    };
    const names = g.nodes.map((n) => n.name);
    const clips = g.animations.map((a) => a.name);
    for (const l of ['', '_lod1', '_lod2']) {
      expect(names).toContain(`frog${l}`);
      expect(names).toContain(`pad${l}`);
      for (const c of ['idle', 'blink', 'croak', 'hop']) expect(clips).toContain(`${c}${l}`);
    }
  });

  it('her layout puts the stake beside the door, outside the tent', () => {
    for (const shape of TENT_SHAPES) {
      const s = TENT_LAYOUTS.layouts[shape].find((p) => p.id === 'tent-claim');
      expect(s, shape).toBeDefined();
      const [x = 0, , z = 0] = s?.position ?? [];
      expect(z, shape).toBeGreaterThan(0.6); // door side
      expect(x, shape).toBeGreaterThan(0.6); // to the door's right, away from the frog
      const frog = TENT_LAYOUTS.layouts[shape].find((p) => p.id === 'frog-pad');
      expect(frog?.position[2] ?? 0, shape).toBeGreaterThan(0.8); // the frog's outside the door too
      expect(frog?.position[0] ?? 0, shape).toBeLessThan(-0.25); // on the other side
    }
  });
});
