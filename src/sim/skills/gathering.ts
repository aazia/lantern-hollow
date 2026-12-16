// Gathering (survival.md §16.3): picking what you can see, a glowcap, a reed bundle. A node gives a fixed item and
// regrows on a timer; no rarity roll. It gives a little scavenging XP (no separate skill in v1) and a rare item still
// counts against the day's world-wide limit for its tier (scavenging.ts).
import { z } from 'zod';
import type { ItemStack } from '../../../shared/items.ts';
import { SURVIVAL } from '../config.ts';
import type { Defs } from '../inventory.ts';
import { ready, record, room, today, type Refills, type WorldDrops } from './scavenging.ts';

const HOUR = 3_600_000;

export const GatherNode = z.strictObject({
  id: z
    .string()
    .regex(/^[a-z][a-z0-9-]*$/)
    .max(48),
  item: z
    .string()
    .regex(/^[a-z][a-z0-9-]*$/)
    .max(48),
  qty: z.number().int().min(1).max(20).default(1),
  /** Hours to regrow (default SURVIVAL.gathering.regrowH). */
  regrowH: z
    .number()
    .positive()
    .max(24 * 30)
    .optional(),
});
export type GatherNode = z.infer<typeof GatherNode>;

export interface GatherResult {
  found: ItemStack[];
  xp: number;
  refills: Refills;
  world: WorldDrops;
  reason?: 'empty' | 'unknown item' | 'limit reached';
}

export function gather(
  node: GatherNode,
  refills: Refills,
  world: WorldDrops,
  defs: Defs,
  now: number,
): GatherResult {
  const w = today(world, now);
  const none = (reason: GatherResult['reason']): GatherResult => ({
    found: [],
    xp: 0,
    refills,
    world: w,
    reason,
  });
  if (!ready(refills, node.id, now)) return none('empty');
  const def = defs.get(node.item);
  if (!def) return none('unknown item');
  const qty = Math.min(node.qty, room(w, def.rarity));
  if (qty < 1) return none('limit reached');
  return {
    found: [{ item: node.item, qty, madeAt: now }],
    xp: SURVIVAL.gathering.xp,
    refills: { ...refills, [node.id]: now + Math.round((node.regrowH ?? SURVIVAL.gathering.regrowH) * HOUR) },
    world: record(w, def.rarity, qty),
  };
}
