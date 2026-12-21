// Astra's Batch 9 (made by Azia with Astra): her checksums and manifest are kept, every model the set dressing names
// is hers at three levels, the built files are all there, and her levels and sockets are what the game reads.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import MANIFEST from '../../assets/src/astra/batch-9-event-props/manifest.json' with { type: 'json' };
import { EVENT_SETS } from '../../shared/event-sets.ts';

const SUMS = fs
  .readFileSync('assets/src/astra/batch-9-event-props/SHA256SUMS.txt', 'utf8')
  .trim()
  .split('\n');
type Entry = { id: string; file: string; lod: number; sockets?: Record<string, number[]>; collider?: string };
const models = (MANIFEST as unknown as { models: Entry[] }).models;

describe("Astra's Batch 9 event props", () => {
  it('her checksums: 30 models, the atlas and her manifest', () => {
    expect(SUMS).toHaveLength(32);
    expect(SUMS.filter((l) => l.endsWith('.glb'))).toHaveLength(30);
    for (const l of SUMS) expect(l).toMatch(/^[0-9a-f]{64}\s+\S+$/);
  });
  it('every model of hers the sets use has three levels, all built', () => {
    const used = new Set(
      EVENT_SETS.flatMap((s) => s.pieces.map((p) => p.model)).filter(
        (m) => !m.startsWith('inside-') && m !== 'pages',
      ),
    );
    used.add('paper-lantern'); // the strings' and hooks' lanterns
    for (const id of used) {
      const levels = models
        .filter((e) => e.id === id)
        .map((e) => e.lod)
        .sort();
      expect(levels, id).toEqual([0, 1, 2]);
      for (const e of models.filter((q) => q.id === id))
        expect(fs.existsSync(`assets/models/event-props/${e.file.split('/').pop()}`), e.file).toBe(true);
    }
    expect(fs.existsSync('assets/models/event-props/atlas.webp')).toBe(true);
  });
  it('the sockets the game hangs things on', () => {
    const lod0 = (id: string) => models.find((e) => e.id === id && e.lod === 0)!;
    expect(Object.keys(lod0('lantern-pole').sockets ?? {}).sort()).toEqual(['hook', 'string']);
    expect(lod0('paper-lantern').sockets?.hang?.[1]).toBeCloseTo(0.28, 2);
    expect(lod0('reading-stone').sockets?.page).toBeDefined();
    // her solid ones are solid in the sets, the rest walk-through
    for (const s of EVENT_SETS)
      for (const p of s.pieces.filter((q) => !q.model.startsWith('inside-') && q.model !== 'pages'))
        expect(!!p.solid, p.id).toBe(lod0(p.model).collider === 'circle');
  });
});
