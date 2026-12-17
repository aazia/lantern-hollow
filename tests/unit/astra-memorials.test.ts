// Astra's memorial trees (Batch 6, made by Azia with Astra): her manifest covers 6 kin × 4 stages × 3 levels with
// the checksums the build checks, every built tree and the shared atlas are in assets/models/memorials, her rig
// has the 17 bones and the morphs the settler has; and treeLook reads a memorial: kin (drifter if unknown), the
// plain tree without a shape (Azia's fallback), and the shape's size, morphs, crown and colours once it comes.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import MANIFEST from '../../assets/src/astra/batch-6-memorials/manifest.json' with { type: 'json' };
import { RIG, tint, treeLook } from '../../src/world/memorialLook.ts';
import { MEMORIAL_STAGES } from '../../src/sim/memorial.ts';
import { KIN_IDS, MORPH_NAMES } from '../../shared/settler.ts';
import type { Memorial } from '../../src/player/memorials.ts';

const DIR = 'assets/src/astra/batch-6-memorials';
const m = (extra: object = {}): Memorial => ({
  id: 'm',
  name: 'Kip',
  x: 0,
  z: 0,
  diedAt: 0,
  growth: 1,
  ...extra,
});

describe("Astra's memorial trees", () => {
  it('her manifest: every kin, stage and level once, with the sums the build checks', () => {
    const want = KIN_IDS.flatMap((k) =>
      MEMORIAL_STAGES.flatMap((s) => [0, 1, 2].map((l) => `${s.stage}|${k}|${l}`)),
    ).sort();
    expect(MANIFEST.map((e) => `${e.stage}|${e.kin}|${e.lod}`).sort()).toEqual(want);
    const sums = fs
      .readFileSync(`${DIR}/SHA256SUMS.txt`, 'utf8')
      .trim()
      .split('\n')
      .map((l) => l.split(/\s+/));
    expect(sums).toHaveLength(72);
    for (const [sum, f] of sums) expect(MANIFEST.find((e) => e.file === `Game/${f}`)?.sha256, f).toBe(sum);
  });

  it('every tree is built, plus the one shared atlas', () => {
    for (const e of MANIFEST)
      expect(fs.existsSync(`assets/models/memorials/${e.file.slice(5)}`), e.file).toBe(true);
    expect(fs.existsSync('assets/models/memorials/atlas.webp')).toBe(true);
  });

  it("her rig: 17 bones, parents first, and the settler's morphs", () => {
    expect(RIG.bones).toHaveLength(17);
    const seen = new Set<string>();
    for (const b of RIG.bones) {
      if (b.parent) expect(seen.has(b.parent), b.name).toBe(true);
      seen.add(b.name);
    }
    for (const name of MORPH_NAMES)
      expect(
        RIG.morphs.map((x) => x.name),
        name,
      ).toContain(name);
  });
});

describe('treeLook', () => {
  it('no shape (older fixtures): the plain drifter tree (Azia; the server sends the drifter shape when it has none)', () => {
    expect(treeLook(m())).toEqual({ kin: 'drifter', size: 1, morphs: {}, crown: 'none' });
    expect(treeLook(m({ shape: { kin: 'moth-kin' } })).kin).toBe('moth-kin');
    expect(treeLook(m({ shape: { kin: 'not-a-kin' } })).kin).toBe('drifter');
  });

  it('with the shape: size kept to her range, known morphs only, hair as her crowns, colours as #rrggbb only', () => {
    const l = treeLook(
      m({
        shape: {
          kin: 'ogre-kin',
          size: 1.3,
          morphs: { girth: 0.8, stoop: 0.3, wings: 1, nose_length: 'x' },
          hair: { type: 'tuft', colour: '#4a3a2a' },
          glow: 'red',
        },
      }),
    );
    expect(l).toEqual({
      kin: 'ogre-kin',
      size: 1.08,
      morphs: { girth: 0.8, stoop: 0.3 },
      crown: 'combed_forward',
      hairColour: '#4a3a2a',
      glow: undefined,
    });
    expect(treeLook(m({ shape: { hair: { type: 'braids' } } })).crown).toBe('long');
    expect(treeLook(m({ shape: { hair: { type: 'something-new' } } })).crown).toBe('none');
  });

  it('tint: white without a colour; a colour moves the paint toward it', () => {
    expect(tint(undefined, 'leaf').getHexString()).toBe('ffffff');
    expect(tint('#3a7a7a', 'leaf').getHexString()).not.toBe('ffffff');
    expect(tint('#3a7aff', 'blossom').getHexString()).toBe('ffffff'); // her rule: blossoms only take warm colours
    expect(tint('#ff8a3a', 'blossom').getHexString()).not.toBe('ffffff');
  });
});
