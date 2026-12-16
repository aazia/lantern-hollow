// The mycelium over a month (PM's acceptance test): a greedy picker who strips every patch versus one who always
// leaves one, in the same grove; the grove recovers within a week once the stripping stops; flushes stay inside
// their limits every hour, with season openings and creatures falling at random.
import { describe, expect, it } from 'vitest';
import items from '../../content/items.json' with { type: 'json' };
import fungiFile from '../../content/rules/fungi.json' with { type: 'json' };
import harvests from '../../content/rules/harvests.json' with { type: 'json' };
import scavenging from '../../content/rules/scavenging.json' with { type: 'json' };
import { parseSurvivalContent } from '../../src/sim/survival.ts';
import {
  capsNow,
  creatureFell,
  maxCaps,
  seasonFlushes,
  stressLevel,
  takeCap,
  tidy,
  type Mycelium,
} from '../../src/sim/mycelium.ts';
import type { Refills } from '../../src/sim/skills/scavenging.ts';
import { createRng } from '../../src/sim/rng.ts';

const H = 3_600_000;
const DAY = 24 * H;
const START = Date.UTC(2026, 8, 28, 16, 0); // 28 September: hushcap's season opens on 1 October

function hollow() {
  const f = JSON.parse(JSON.stringify(fungiFile)) as { spots: unknown[] };
  f.spots = [
    // One pockmark grove: 8 patches in two rows, 15 m apart.
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({
      id: `pm-${i}`,
      species: 'pockmark',
      place: 'cap-litter',
      at: { x: (i % 4) * 15, z: Math.floor(i / 4) * 15 },
    })),
    ...[0, 1, 2, 3].map((i) => ({
      id: `hc-${i}`,
      species: 'hushcap',
      place: 'giants',
      at: { x: 200 + i * 20, z: 0 },
    })),
    ...[0, 1, 2].map((i) => ({
      id: `bw-${i}`,
      species: 'bluewart',
      place: 'giants',
      at: { x: 200 + i * 20, z: 40 },
    })),
  ];
  const r = parseSurvivalContent(items, scavenging, harvests, f);
  if (!r.content) throw new Error(r.errors.join('\n'));
  return r.content.fungi!;
}
const FG = hollow();
const PM = FG.species.get('pockmark')!;
const GROVE = FG.spots.filter((s) => s.species === 'pockmark').map((s) => s.id);

/** A month of visits every 4 hours: `greedy` takes every cap, otherwise always leaves one. Caps taken. */
function month(greedy: boolean) {
  let m: Mycelium | undefined;
  let refills: Refills = {};
  let taken = 0;
  for (let t = START; t < START + 30 * DAY; t += 4 * H) {
    for (const id of GROVE) {
      const keep = greedy ? 0 : 1;
      while (capsNow(m, FG, PM, id, refills, t) > keep) {
        const r = takeCap(m, FG, PM, id, refills, t);
        if ('error' in r) break;
        m = r.mycelium;
        refills = r.refills;
        taken++;
      }
    }
  }
  return { m, refills, taken };
}

describe('a month in one grove', () => {
  const greedy = month(true);
  const gentle = month(false);

  it('the greedy picker gets less over the month than the one who leaves some', () => {
    expect(gentle.taken).toBeGreaterThan(greedy.taken * 1.5);
  });

  it('once the stripping stops, the grove is calm and full again within a week', () => {
    const week = START + 37 * DAY;
    for (const id of GROVE) {
      expect(stressLevel(greedy.m, id, week)).toBe(0);
      expect(capsNow(greedy.m, FG, PM, id, greedy.refills, week)).toBe(maxCaps(greedy.m, FG, PM, id, week));
      expect(capsNow(greedy.m, FG, PM, id, greedy.refills, week)).toBe(PM.cluster.max);
    }
  });
});

describe('flushes over a month', () => {
  it('stay inside their limits every hour; a season opening and fallen creatures start some', () => {
    const rng = createRng('ff-creatures');
    const { perSpeciesMax, hollowMax } = FG.network.flush;
    let m: Mycelium | undefined;
    const started = new Set<string>();
    for (let t = START; t < START + 30 * DAY; t += H) {
      m = tidy(seasonFlushes(m, FG, t), FG, t);
      if (rng.next() < 0.05) {
        const spot = FG.spots[Math.floor(rng.next() * FG.spots.length)]!;
        m = creatureFell(m, FG, { x: spot.at!.x + 3, z: spot.at!.z }, t);
      }
      const live = m?.flushes ?? [];
      expect(live.length).toBeLessThanOrEqual(hollowMax);
      for (const s of FG.species.keys())
        expect(live.filter((f) => f.species === s).length).toBeLessThanOrEqual(perSpeciesMax);
      for (const f of live) started.add(`${f.species}:${f.cause}:${f.startedAt}`);
    }
    const all = [...started];
    expect(all.some((k) => k.startsWith('hushcap:season:'))).toBe(true);
    expect(all.some((k) => k.includes(':creature:'))).toBe(true);
  });
});
