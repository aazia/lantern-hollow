// Astra's Batch 3 landmarks (assets/src/astra/batch-3, made by Azia with Astra) and where the game puts them
// (src/world/landmarkSpots.ts, placement PR 1): every source file her manifest lists is there and matches its
// checksum; the game's landmarks.glb (tools/assets/landmarks.mjs) has every model at three levels and her sockets;
// the sockets and switch distances the game uses are hers; each landmark stands on its named place, with the
// solid circle content/world/colliders.json holds for it.
import { describe, it, expect } from 'vitest';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import MANIFEST from '../../assets/src/astra/batch-3/manifest.json' with { type: 'json' };
import COLLIDERS from '../../content/world/colliders.json' with { type: 'json' };
import { placeById } from '../../shared/places.ts';
import { pathDistance } from '../../src/core/paths.ts';
import { HOME_R, HOME_SPOTS, LOD_AT, SOCKETS, landmarkSpots } from '../../src/world/landmarkSpots.ts';
import MANIFEST_3B from '../../assets/src/astra/batch-3b/manifest.json' with { type: 'json' };

const DIR = 'assets/src/astra/batch-3';
const IDS = [
  'wishing-well',
  'market-stall-bernardo',
  'bonfire',
  'bonfire-communing-orb',
  'cooking-set-spit',
  'cooking-set-pot',
  'forum-board',
  'the-braid',
];
interface Entry {
  id: string;
  file: string;
  lod: number;
  triangles: number;
  sockets?: Record<string, number[]>;
  lod1_from_m?: number;
  lod2_from_m?: number;
}
const models = MANIFEST.models as unknown as Entry[];
const glbJson = (file: string): { nodes: { name: string; mesh?: number; translation?: number[] }[] } => {
  const b = fs.readFileSync(file);
  return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8'));
};
const circles = COLLIDERS as { kind: string; x: number; z: number; r: number }[];
const circleAt = (x: number, z: number) => circles.filter((c) => Math.hypot(c.x - x, c.z - z) < 0.01);

describe("Astra's Batch 3 landmarks", () => {
  it('every listed file is there at three levels and matches SHA256SUMS', () => {
    const sums = Object.fromEntries(
      fs
        .readFileSync(path.join(DIR, 'SHA256SUMS.txt'), 'utf8')
        .trim()
        .split('\n')
        .map((l) => l.split(/\s+/).reverse()),
    );
    for (const id of IDS)
      for (const lod of ['', '_lod1', '_lod2']) {
        const f = `${id}${lod}.glb`;
        expect(
          models.some((m) => m.file === f),
          f,
        ).toBe(true);
        const hash = crypto
          .createHash('sha256')
          .update(fs.readFileSync(path.join(DIR, f)))
          .digest('hex');
        expect(hash, f).toBe(sums[f]);
      }
    const glbs = fs.readdirSync(DIR).filter((f) => f.endsWith('.glb'));
    expect(glbs.length).toBe(IDS.length * 3);
  });

  it('the game uses her sockets and her switch distances', () => {
    for (const [key, at] of Object.entries(SOCKETS)) {
      const [id, name] = key.split('@') as [string, string];
      const s = models.find((m) => m.id === id && m.lod === 0)?.sockets?.[name];
      expect(s, key).toBeDefined();
      for (let k = 0; k < 3; k++) expect(at[k], key).toBeCloseTo(s?.[k] ?? NaN, 2);
    }
    for (const id of IDS) {
      const m = models.find((e) => e.id === id && e.lod === 0);
      expect(LOD_AT[id], id).toEqual([m?.lod1_from_m, m?.lod2_from_m]);
    }
  });

  it('landmarks.glb has every model at three levels and her socket markers', () => {
    const g = glbJson('assets/models/landmarks.glb');
    const names = new Set(g.nodes.map((n) => n.name));
    for (const id of IDS)
      for (const lod of ['', '_lod1', '_lod2']) expect(names.has(`${id}${lod}`), id + lod).toBe(true);
    for (const [key, at] of Object.entries(SOCKETS)) {
      const n = g.nodes.find((x) => x.name === key);
      expect(n, key).toBeDefined();
      for (let k = 0; k < 3; k++) expect(n?.translation?.[k] ?? 0, key).toBeCloseTo(at[k] ?? NaN, 2);
    }
  });

  it('each landmark stands on its named place with its solid circle', () => {
    const spots = landmarkSpots();
    expect(spots.map((s) => s.id).sort()).toEqual([
      'cooking-fire',
      'home-bringer',
      'home-eldest',
      'home-orb-keeper',
      'home-planter',
      'market-stall-bernardo',
      'the-braid',
      'wishing-well',
    ]);
    for (const s of spots.filter((x) => x.id !== 'the-braid')) {
      const p = placeById(s.place);
      expect(p, s.place).toBeDefined();
      expect([s.x, s.z], s.id).toEqual([p?.x, p?.z]);
      // the stall keeps the glade's 1.05 m stall circle; the well and the fire get their own
      const want = s.collider ?? 1.05;
      expect(
        circleAt(s.x, s.z).map((c) => c.r),
        s.id,
      ).toContain(want);
    }
  });

  it("Bernardo's stand moved 1 m toward the river, clear of the bringer's home", () => {
    const b = placeById('bernardo-stand');
    expect([b?.x, b?.z]).toEqual([-8.9, 99.3]);
    // the bringer's bottle home (Azia's option A, 2026-12-16): a 2.5 m gap to the stall's roof
    expect(Math.hypot((b?.x ?? 0) + 14.5, (b?.z ?? 0) - 102)).toBeGreaterThan(5.2);
  });

  it('faces: the well toward its trail, the cooking fire toward the village walk', () => {
    for (const s of landmarkSpots().filter((x) => x.id === 'wishing-well' || x.id === 'cooking-fire')) {
      // front is +Z turned by rotY: a step forward should get nearer a trail
      const f = [Math.sin(s.rotY), Math.cos(s.rotY)] as const;
      expect(pathDistance(s.x + f[0] * 2, s.z + f[1] * 2), s.id).toBeLessThan(
        pathDistance(s.x - f[0] * 2, s.z - f[1] * 2),
      );
    }
  });

  it('the Braid stands across the hall trail before Palm Court, its posts solid and clear of every trail', () => {
    const b = landmarkSpots().find((s) => s.id === 'the-braid');
    const pc = placeById('palm-court');
    expect(b).toBeDefined();
    expect(Math.hypot((b?.x ?? 0) - (pc?.x ?? 0), (b?.z ?? 0) - (pc?.z ?? 0))).toBeLessThan(10);
    // walked through: the trail's middle runs between the posts
    expect(pathDistance(b?.x ?? 0, b?.z ?? 0)).toBeLessThan(0.3);
    const r = b?.rotY ?? 0;
    for (const [lx, lz, rad] of b?.solids ?? []) {
      const x = (b?.x ?? 0) + lx * Math.cos(r) + lz * Math.sin(r),
        z = (b?.z ?? 0) - lx * Math.sin(r) + lz * Math.cos(r);
      // a post is off every trail (half its 1.4 m width plus the post), and colliders.json holds it
      expect(pathDistance(x, z)).toBeGreaterThan(0.7 + rad);
      expect(circles.some((c) => Math.hypot(c.x - x, c.z - z) < 0.01 && c.r === rad)).toBe(true);
    }
  });
});

// Batch 3b: the Upper Years' bottle homes (plan B: a solid circle, no walkable deck yet; on the map, hills untouched)
describe("Astra's bottle homes", () => {
  const D3B = 'assets/src/astra/batch-3b';
  const homes = MANIFEST_3B as unknown as {
    id: string;
    file: string;
    lod: number;
    lod1_from_m: number;
    lod2_from_m: number;
  }[];
  it('her 12 files, each matching her checksum', () => {
    const sums = fs
      .readFileSync(path.join(D3B, 'SHA256SUMS.txt'), 'utf8')
      .trim()
      .split('\n')
      .map((l) => l.split(/\s+/));
    expect(sums).toHaveLength(12);
    for (const [sum, f] of sums)
      expect(
        crypto
          .createHash('sha256')
          .update(fs.readFileSync(path.join(D3B, f ?? '')))
          .digest('hex'),
        f,
      ).toBe(sum);
    expect(homes).toHaveLength(12);
  });
  it('her switch distances, for the home and its liquid', () => {
    for (const e of homes.filter((h) => h.lod === 0)) {
      expect(LOD_AT[e.id], e.id).toEqual([e.lod1_from_m, e.lod2_from_m]);
      expect(LOD_AT[`${e.id}-liquid`], e.id).toEqual([e.lod1_from_m, e.lod2_from_m]);
    }
  });
  it('each on its map place (hills not flattened), solid, and clear of every other solid bigger than a stem', () => {
    const list = (
      Array.isArray(COLLIDERS) ? COLLIDERS : (COLLIDERS as { colliders: unknown[] }).colliders
    ) as {
      x: number;
      z: number;
      r?: number;
    }[];
    for (const [home, x, z] of HOME_SPOTS) {
      const p = placeById(`home-${home}`) as { x: number; z: number; flat?: boolean } | undefined;
      expect(p, home).toBeDefined();
      expect([p?.x, p?.z, p?.flat], home).toEqual([x, z, false]);
      expect(
        circleAt(x, z).map((c) => c.r),
        home,
      ).toContain(HOME_R);
      for (const c of list)
        if (c.r !== undefined && c.r >= 0.1 && !(c.x === x && c.z === z))
          expect(Math.hypot(c.x - x, c.z - z) - c.r - HOME_R, `${home} vs (${c.x}, ${c.z})`).toBeGreaterThan(
            0,
          );
      expect(pathDistance(x, z), home).toBeGreaterThan(HOME_R);
    }
  });
});
