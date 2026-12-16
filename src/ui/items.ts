// What the inventory panel shows. The types and spoilage come from shared/items.ts (one source of truth with the
// server); the server is the authority on what you carry and the client only displays it (§19.2).
import { ItemDef, type Inventory } from '../../shared/items.ts';

export {
  freshness,
  type Freshness,
  type Inventory,
  type ItemDef,
  type ItemStack,
} from '../../shared/items.ts';

/**
 * Item kinds known to the client until the content list exists (definitions are content, not code); a stand-in with
 * the starting kit only, parsed with the shared schema so it can't drift from it.
 */
export const ITEMS: ReadonlyMap<string, ItemDef> = new Map(
  [
    {
      id: 'tent-kit',
      name: 'Tent kit',
      description: 'Canvas, pegs and a little patience: your home, once you find a spot for it.',
      kind: 'misc',
      stack: 1,
      tradable: false,
    },
  ].map((raw) => {
    const d = ItemDef.parse(raw);
    return [d.id, d];
  }),
);

/** The local stand-in for the server's `inventory` message: empty, or (with ?dev) the tent kit. */
export function stubInventory(dev: boolean): Inventory {
  return { capacity: 16, items: dev ? [{ item: 'tent-kit', qty: 1 }] : [] };
}
