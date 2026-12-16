// What the inventory panel shows. LOCAL mirror of shared/items.ts from backend2's PR #49 (same names and shapes,
// without the zod schemas); once #49 merges this file becomes re-exports of the shared/ ones plus the client's item
// list. The server is the authority on what you carry; the client only displays it (§19.2).

export type Rarity = 'common' | 'uncommon' | 'rare' | 'very_rare' | 'legendary';
export type ItemKind = 'food' | 'tool' | 'material' | 'seed' | 'gift' | 'misc';

/** An item kind, as data (CLAUDE.md §0). */
export interface ItemDef {
  id: string;
  name: string;
  description: string;
  kind: ItemKind;
  rarity: Rarity;
  /** How many fit in one slot. */
  stack: number;
  icon?: string;
  tags: string[];
  tradable: boolean;
  food?: {
    hunger: number;
    energy: number;
    risk: number;
    spoils?: { staleAfterH: number; rottenAfterH: number };
  };
  tool?: { actions: string[] };
}

/** One inventory slot: an item and how many; `madeAt` (ms) drives spoilage for food. */
export interface ItemStack {
  item: string;
  qty: number;
  madeAt?: number;
}

/** What you carry (the server's `inventory` message). */
export interface Inventory {
  capacity: number;
  items: ItemStack[];
}

export type Freshness = 'fresh' | 'stale' | 'rotten';

/** How fresh a stack is now (§16.5). Items that don't spoil, or have no `madeAt`, are always fresh. */
export function freshness(def: ItemDef, stack: ItemStack, nowMs: number): Freshness {
  const spoils = def.food?.spoils;
  if (!spoils || stack.madeAt === undefined) return 'fresh';
  const hours = (nowMs - stack.madeAt) / 3_600_000;
  if (hours >= spoils.rottenAfterH) return 'rotten';
  return hours >= spoils.staleAfterH ? 'stale' : 'fresh';
}

/**
 * Item kinds known to the client until the content list exists (definitions are content; this is a stand-in with
 * the starting kit only).
 */
export const ITEMS: ReadonlyMap<string, ItemDef> = new Map(
  (
    [
      {
        id: 'tent-kit',
        name: 'Tent kit',
        description: 'Canvas, pegs and a little patience: your home, once you find a spot for it.',
        kind: 'misc',
        rarity: 'common',
        stack: 1,
        tags: [],
        tradable: false,
      },
    ] satisfies ItemDef[]
  ).map((d) => [d.id, d]),
);

/** The local stand-in for the server's snapshot: empty, or (with ?dev) the tent kit. */
export function stubInventory(dev: boolean): Inventory {
  return { capacity: 16, items: dev ? [{ item: 'tent-kit', qty: 1 }] : [] };
}
