// Where creatures spawn (content/world/spawns.json, read by the server's spawner): every zone is a circle inside the
// world, on land and out of the clearings (or wholly in the water, for the river), and every species that lives on
// land has somewhere to spawn. The spawner picks random points in the circle and rejects nothing, so this is the guard.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import SPAWNS from '../../content/world/spawns.json' with { type: 'json' };
import { CORRIDOR, Z_MAX, inClearing, isWater, riverX } from '../../src/core/terrain.ts';

const REEF = ['reef', 'reef anemones']; // they live in the reef, which has no land zones
const TIMES = ['day', 'night', 'any'];

type Zone = {
  id: string;
  biome: string;
  circle: { x: number; z: number; r: number };
  alt?: number;
  time?: string;
};
const zones = SPAWNS.zones as Zone[];

/** Points over the whole disc: rings from the centre to the rim. */
function* disc({ x, z, r }: Zone['circle']) {
  for (let i = 0; i <= 10; i++)
    for (let k = 0; k < 24; k++) {
      const rr = (r * i) / 10,
        a = (k / 24) * 2 * Math.PI;
      yield [x + rr * Math.cos(a), z + rr * Math.sin(a)] as const;
    }
}

describe('spawn zones', () => {
  it('each zone has a unique id, a biome, a circle, and only known fields', () => {
    const ids = new Set<string>();
    for (const z of zones) {
      expect(ids.has(z.id), z.id).toBe(false);
      ids.add(z.id);
      expect(typeof z.biome).toBe('string');
      expect(z.circle.r, z.id).toBeGreaterThan(0.5);
      if (z.time !== undefined) expect(TIMES, z.id).toContain(z.time);
      if (z.alt !== undefined) expect(Number.isFinite(z.alt), z.id).toBe(true);
    }
  });

  it('every circle is inside the world, on land and out of the clearings; river zones are all water', () => {
    for (const z of zones)
      for (const [x, zz] of disc(z.circle)) {
        expect(Math.abs(zz), z.id).toBeLessThanOrEqual(Z_MAX);
        expect(Math.abs(x - riverX(zz)), z.id).toBeLessThanOrEqual(CORRIDOR);
        if (z.biome === 'river')
          expect(isWater(x, zz), `${z.id} at ${x.toFixed(1)}, ${zz.toFixed(1)}`).toBe(true);
        else {
          expect(isWater(x, zz), `${z.id} at ${x.toFixed(1)}, ${zz.toFixed(1)} is water`).toBe(false);
          expect(inClearing(x, zz), `${z.id} at ${x.toFixed(1)}, ${zz.toFixed(1)} is a clearing`).toBe(false);
        }
      }
  });

  it('every species that lives on land has at least one zone of its biome, and no zone is for nobody', () => {
    const biomes = new Set<string>();
    for (const f of fs.readdirSync('content/creatures')) {
      const g = JSON.parse(fs.readFileSync(`content/creatures/${f}`, 'utf8'));
      const b = g.ecology?.biome;
      if (!b) continue; // people
      biomes.add(b);
      if (REEF.includes(b)) continue;
      expect(
        zones.some((z) => z.biome === b),
        `${g.id} (${b})`,
      ).toBe(true);
    }
    for (const z of zones) expect(biomes, z.id).toContain(z.biome);
  });
});
