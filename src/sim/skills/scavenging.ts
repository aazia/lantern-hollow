// Scavenging (living-npcs.md §14.5e): searching spots in the world rolls on a drop table in rarity tiers. Higher
// scavenging finds rarer things and more of them; a gardener finds better seeds and mushrooms; the town's rarity tier
// adds rarer entries. Spots refill on a timer, and each tier has a daily world-wide limit (New York day), so rare
// stays rare however many people search. Pure and seeded.
import { z } from 'zod';
import { RARITIES, type ItemStack } from '../../../shared/items.ts';
import { hollowTime } from '../clock.ts';
import { SURVIVAL } from '../config.ts';
import type { Defs } from '../inventory.ts';
import type { Rng } from '../rng.ts';

const C = SURVIVAL.scavenging;
const HOUR = 3_600_000;

export type Rarity = (typeof RARITIES)[number];
export const SPOT_KINDS = ['cap-litter', 'leaf-litter', 'riverbank', 'hollow-log'] as const;

const id = z
  .string()
  .regex(/^[a-z][a-z0-9-]*$/)
  .max(48);

export const DropEntry = z.strictObject({
  item: id,
  tier: z.enum(RARITIES),
  weight: z.number().positive().max(1000).default(1),
  qty: z
    .tuple([z.number().int().min(1).max(20), z.number().int().min(1).max(20)])
    .refine(([a, b]) => b >= a, 'qty is [min, max]')
    .default([1, 1]),
  /** Only once the town's rarity tier (§14.5e) is at least this. */
  minTownTier: z.number().int().min(0).max(5).default(0),
});
export type DropEntry = z.infer<typeof DropEntry>;

export const DropTable = z.strictObject({ id, entries: z.array(DropEntry).min(1).max(64) });
export type DropTable = z.infer<typeof DropTable>;

export const Spot = z.strictObject({
  id,
  kind: z.enum(SPOT_KINDS),
  table: id,
  /** Hours to refill after a search (default SURVIVAL.scavenging.respawnH). */
  respawnH: z
    .number()
    .positive()
    .max(24 * 14)
    .optional(),
});
export type Spot = z.infer<typeof Spot>;

/** The scavenging content file: tables and spots, checked together (every spot's table exists). */
export const ScavengingData = z
  .strictObject({ tables: z.array(DropTable).max(64), spots: z.array(Spot).max(500) })
  .superRefine((d, ctx) => {
    const tables = new Set(d.tables.map((t) => t.id));
    d.spots.forEach((s, i) => {
      if (!tables.has(s.table))
        ctx.addIssue({ code: 'custom', path: ['spots', i], message: `no table "${s.table}"` });
    });
  });
export type ScavengingData = z.infer<typeof ScavengingData>;

/** When each searched spot (or gathered node) is full again. */
export type Refills = Readonly<Record<string, number>>;

/** Today's world-wide finds per tier (New York day). The Town DO keeps one. */
export interface WorldDrops {
  day: string;
  counts: Partial<Record<Rarity, number>>;
}

export const newWorldDrops = (now: number): WorldDrops => ({ day: hollowTime(now).dayKey, counts: {} });

/** Today's counts (a new day starts empty). */
export function today(w: WorldDrops, now: number): WorldDrops {
  const day = hollowTime(now).dayKey;
  return w.day === day ? w : { day, counts: {} };
}

/** How many more of this tier may drop today, world-wide (Infinity when the tier has no limit). */
export function room(w: WorldDrops, tier: Rarity): number {
  const cap = (C.dailyCap as Partial<Record<Rarity, number>>)[tier];
  return cap === undefined ? Infinity : Math.max(0, cap - (w.counts[tier] ?? 0));
}

export const record = (w: WorldDrops, tier: Rarity, n: number): WorldDrops => ({
  day: w.day,
  counts: { ...w.counts, [tier]: (w.counts[tier] ?? 0) + n },
});

/** Tier weights for a scavenger of this level: the non-common tiers grow with level. */
export function tierWeights(scavLevel: number): Record<Rarity, number> {
  const boost = 1 + (C.levelBoost * Math.min(100, Math.max(0, scavLevel))) / 100;
  const out = {} as Record<Rarity, number>;
  for (const t of RARITIES) out[t] = C.tierOdds[t] * (t === 'common' ? 1 : boost);
  return out;
}

function pickWeighted<T>(rng: Rng, items: readonly T[], weight: (t: T) => number): T | undefined {
  const total = items.reduce((s, t) => s + weight(t), 0);
  if (total <= 0) return undefined;
  let x = rng.next() * total;
  for (const t of items) {
    x -= weight(t);
    if (x < 0) return t;
  }
  return items.at(-1);
}

export interface SearchInput {
  spot: Spot;
  table: DropTable;
  now: number;
  /** The searcher's scavenging and gardening levels (skills.ts `level`). */
  scavenging: number;
  gardening: number;
  /** The town's rarity tier (§14.5e), 0 until that system exists. */
  townTier?: number;
  refills: Refills;
  world: WorldDrops;
  defs: Defs;
  rng: Rng;
}

export interface SearchResult {
  found: ItemStack[];
  /** The tier of each find, in order. */
  tiers: Rarity[];
  xp: number;
  refills: Refills;
  world: WorldDrops;
  /** Nothing found because the spot hasn't refilled yet. */
  reason?: 'empty';
}

/** Is a spot (or node) ready? */
export const ready = (refills: Refills, spotId: string, now: number): boolean =>
  (refills[spotId] ?? 0) <= now;

/** One search of one spot. */
export function search(i: SearchInput): SearchResult {
  const world0 = today(i.world, i.now);
  if (!ready(i.refills, i.spot.id, i.now))
    return { found: [], tiers: [], xp: 0, refills: i.refills, world: world0, reason: 'empty' };
  let world = world0;
  const entries = i.table.entries.filter((e) => e.minTownTier <= (i.townTier ?? 0));
  const byTier = new Map<Rarity, DropEntry[]>();
  for (const e of entries) byTier.set(e.tier, [...(byTier.get(e.tier) ?? []), e]);
  const weights = tierWeights(i.scavenging);
  const garden = 1 + (C.gardenBoost * Math.min(100, Math.max(0, i.gardening))) / 100;
  const tagged = (item: string) => {
    const d = i.defs.get(item);
    return !!d && (d.kind === 'seed' || d.tags.some((t) => (C.gardenTags as readonly string[]).includes(t)));
  };
  const found: ItemStack[] = [];
  const tiers: Rarity[] = [];
  const n = 1 + Math.floor(Math.max(0, i.scavenging) / C.extraItemEvery);
  for (let k = 0; k < n; k++) {
    const rolled = pickWeighted(i.rng, RARITIES, (t) => (byTier.has(t) ? weights[t] : 0));
    if (!rolled) break;
    // A tier with no room left today falls to the next tier down that has entries and room.
    let tier: Rarity | undefined;
    for (const t of RARITIES.slice(0, RARITIES.indexOf(rolled) + 1).reverse()) {
      if (byTier.has(t) && room(world, t) > 0) {
        tier = t;
        break;
      }
    }
    const e =
      tier && pickWeighted(i.rng, byTier.get(tier) ?? [], (x) => x.weight * (tagged(x.item) ? garden : 1));
    if (!tier || !e) continue;
    const want = e.qty[0] + Math.floor(i.rng.next() * (e.qty[1] - e.qty[0] + 1));
    const qty = Math.min(want, room(world, tier));
    world = record(world, tier, qty);
    found.push({ item: e.item, qty, madeAt: i.now });
    tiers.push(tier);
  }
  const hours = (i.spot.respawnH ?? C.respawnH) * (1 + C.respawnJitter * (2 * i.rng.next() - 1));
  const xp = C.xp.search + tiers.reduce((s, t) => s + C.xp.perTier[t], 0);
  return {
    found,
    tiers,
    xp,
    refills: { ...i.refills, [i.spot.id]: i.now + Math.round(hours * HOUR) },
    world,
  };
}
