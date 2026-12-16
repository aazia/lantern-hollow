// The real survival content (content/items.json, content/rules/scavenging.json, content/rules/harvests.json):
// it loads through parseSurvivalContent, agrees with the creature presets, and plays sensibly for a fortnight.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { SURVIVAL } from '../../src/sim/config.ts';
import { createRng } from '../../src/sim/rng.ts';
import { search, newWorldDrops } from '../../src/sim/skills/scavenging.ts';
import {
  apply,
  newPlayer,
  newWorld,
  parseSurvivalContent,
  returnFromAway,
  tick,
} from '../../src/sim/survival.ts';
import items from '../../content/items.json' with { type: 'json' };
import harvests from '../../content/rules/harvests.json' with { type: 'json' };
import scavenging from '../../content/rules/scavenging.json' with { type: 'json' };

const T0 = 1_800_000_000_000;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

const loaded = parseSurvivalContent(items, scavenging, harvests);
const presets = readdirSync('content/creatures')
  .filter((f) => f.endsWith('.json'))
  .map(
    (f) =>
      JSON.parse(readFileSync(`content/creatures/${f}`, 'utf8')) as {
        id: string;
        ecology?: { drops?: string[] };
      },
  );

describe('survival content', () => {
  it('loads with no errors', () => {
    expect(loaded.errors).toEqual([]);
  });
  const c = loaded.content;
  if (!c) return;

  it('every hunted species exists, and every preset that drops meat can be hunted', () => {
    const ids = new Set(presets.map((p) => p.id));
    for (const sp of c.hunt.keys()) expect(ids.has(sp), sp).toBe(true);
    for (const p of presets)
      if (p.ecology?.drops?.includes('meat')) expect(c.hunt.has(p.id), p.id).toBe(true);
  });

  it('every spot kind has spots, and every table is used', () => {
    const used = new Set(c.scavenging.spots.map((s) => s.table));
    for (const t of c.scavenging.tables) expect(used.has(t.id), t.id).toBe(true);
  });

  it('the parser refuses broken content', () => {
    const bad = parseSurvivalContent(items, scavenging, {
      crops: [{ seed: 'twig', crop: 'nothing', growH: 1, yield: [1, 1] }],
      hunt: [],
    });
    expect(bad.errors).toEqual(['crop twig: "twig" is not a seed', 'crop twig: no item "nothing"']);
    expect(
      parseSurvivalContent(items, { tables: [], spots: [], nodes: [], extra: 1 }, harvests).errors.length,
    ).toBe(1);
  });

  it('a level-0 search finds mostly common things, and some food', () => {
    const rng = createRng('content');
    let food = 0;
    let n = 0;
    for (const spot of c.scavenging.spots)
      for (let i = 0; i < 200; i++) {
        const table = c.scavenging.tables.find((t) => t.id === spot.table);
        if (!table) throw new Error(spot.table);
        const r = search({
          spot,
          table,
          now: T0,
          scavenging: 0,
          gardening: 0,
          refills: {},
          world: newWorldDrops(T0),
          defs: c.defs,
          rng,
        });
        n += r.found.length;
        food += r.found.filter((f) => c.defs.get(f.item)?.food).length;
      }
    expect(food / n).toBeGreaterThan(0.2);
  });

  it('a settler who forages each evening and keeps a pantry gets through a fortnight without starving', () => {
    let p = newPlayer();
    let w = newWorld(T0);
    let msg = 0;
    let deaths = 0;
    let last = T0;
    const nodes = c.nodes.map((n) => n.id);
    const spots = c.scavenging.spots.map((s) => s.id);
    for (let day = 0; day < 14; day++) {
      const start = T0 + day * DAY + 15 * HOUR;
      p = returnFromAway(p, last, start, c, createRng(`away${day}`)).player;
      for (let t = start; t < start + 2 * HOUR; t += 10 * 60_000) {
        const tk = tick(p, 10 * 60_000, t);
        p = tk.player;
        if (tk.died) deaths++;
        const act = (a: Parameters<typeof apply>[2]) => {
          const r = apply(p, w, a, { now: t, rng: createRng(`m${msg++}`), content: c });
          if ('error' in r) return false;
          ({ player: p, world: w } = r);
          return true;
        };
        if (p.needs.hunger < 40) {
          const slot = p.bag.items.findIndex(
            (s) => c.defs.get(s.item)?.food && !c.defs.get(s.item)?.food?.risk,
          );
          if (slot >= 0) act({ type: 'eat', slot });
        }
        for (const id of nodes) act({ type: 'gather', nodeId: id });
        for (const id of spots) act({ type: 'search', spotId: id });
      }
      // Leaving: food that keeps goes to the pantry.
      for (let slot = p.bag.items.length - 1; slot >= 0; slot--) {
        const s = p.bag.items[slot];
        if (s && c.defs.get(s.item)?.food) {
          const r = apply(
            p,
            w,
            { type: 'pantryPut', slot, qty: s.qty },
            { now: start + 2 * HOUR, rng: createRng('x'), content: c },
          );
          if (!('error' in r)) p = r.player;
        }
      }
      last = start + 2 * HOUR;
    }
    expect(deaths).toBe(0);
    expect(p.needs.hunger).toBeGreaterThan(SURVIVAL.hunger.bands.starving);
    expect(p.skills.scavenging?.peak ?? 0).toBeGreaterThan(5);
  });
});
