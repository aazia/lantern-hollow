// The map's data (content/world/map.json, places.json): every place is on the map, ids are
// unique, the image and icons exist, and the river label sits in the river.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import MAP from '../../content/world/map.json' with { type: 'json' };
import PLACES from '../../content/world/places.json' with { type: 'json' };
import { initTerrain1, rx, rw } from '../../src/world/terrain.ts';

const KINDS = [
  'arrival',
  'civic',
  'landmark',
  'market',
  'notice',
  'fire',
  'clearing',
  'cave',
  'water',
  'home',
];

describe('map places', () => {
  it('every place is inside the painted map, with a unique id and a known kind', () => {
    const ids = new Set<string>();
    for (const p of PLACES.places) {
      expect(p.x, p.id).toBeGreaterThan(MAP.xMin);
      expect(p.x, p.id).toBeLessThan(MAP.xMax);
      expect(p.z, p.id).toBeGreaterThan(MAP.zMin);
      expect(p.z, p.id).toBeLessThan(MAP.zMax);
      expect(KINDS, p.id).toContain(p.kind);
      expect(ids.has(p.id), p.id).toBe(false);
      ids.add(p.id);
    }
  });

  it('the image and every icon exist', () => {
    expect(fs.existsSync(MAP.image)).toBe(true);
    for (const f of Object.values(PLACES.icons)) expect(fs.existsSync(f), f).toBe(true);
  });

  it('water places are in the river; the rest are on land', () => {
    initTerrain1();
    for (const p of PLACES.places) {
      const wet = Math.abs(p.x - rx(p.z)) < rw(p.z);
      expect(wet, p.id).toBe(p.kind === 'water');
    }
  });
});

describe('arrival (server spawn)', () => {
  it('new settlers start at the arrival bank from places.json, within a metre or so', async () => {
    const { adultConnect, makeTown, reply } = await import('./harness.ts');
    const { ARRIVAL } = await import('../../shared/places.ts');
    const t = makeTown({ script: async () => reply({}) });
    for (const name of ['Ada', 'Bo', 'Cy']) {
      const { pose } = adultConnect(t.core, `${name}@test`, name);
      expect(Math.abs(pose.x - ARRIVAL.x)).toBeLessThanOrEqual(1);
      expect(Math.abs(pose.z - ARRIVAL.z)).toBeLessThanOrEqual(1);
    }
  });
});
