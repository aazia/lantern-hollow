// What the inventory panel shows. LOCAL types for now: backend2 is adding the item schema and an inventory snapshot
// message to shared/; when they land, these become re-exports of the shared/ types (the shapes match what was asked
// for). The server is the authority on what you carry; the client only displays it (§19.2).

/** An item kind, as data (CLAUDE.md §0: items are data). */
export interface ItemDef {
  id: string;
  name: string;
  /** One or two sentences, shown on hover. */
  description: string;
  /** How many fit in one slot. */
  stack: number;
  /** For food (§16.5): spoils over time. */
  perishable?: boolean;
}

export type Freshness = 'fresh' | 'stale' | 'rotten';

export interface InventorySlot {
  item: string;
  count: number;
  freshness?: Freshness;
}

/** What you carry: a fixed number of slots, empty ones null. */
export interface InventorySnapshot {
  size: number;
  slots: (InventorySlot | null)[];
  /** Whether you have a journal yet (a friend gives you one, arcs.md §6.1). */
  journal: boolean;
}

/** Item kinds known to the client until the shared/ list arrives. */
export const ITEMS: Record<string, ItemDef> = {
  'tent-kit': {
    id: 'tent-kit',
    name: 'Tent kit',
    description: 'Canvas, pegs and a little patience: your home, once you find a spot for it.',
    stack: 1,
  },
};

/** The local stand-in for the server's snapshot: empty, or (with ?dev) a tent kit and a journal to look at. */
export function stubInventory(dev: boolean): InventorySnapshot {
  const slots: (InventorySlot | null)[] = Array.from({ length: 16 }, () => null);
  if (dev) slots[0] = { item: 'tent-kit', count: 1 };
  return { size: slots.length, slots, journal: dev };
}
