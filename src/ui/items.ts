// What the inventory panel shows. The types and spoilage come from shared/items.ts (one source of truth with the
// server); the server is the authority on what you carry and the client only displays it (§19.2).
import ITEM_FILE from '../../content/items.json';
import { ItemDef, type Inventory } from '../../shared/items.ts';

export {
  freshness,
  type Freshness,
  type Inventory,
  type ItemDef,
  type ItemStack,
} from '../../shared/items.ts';

/** Every item (content/items.json, the same file the server loads), parsed with the shared schema. */
export const ITEMS: ReadonlyMap<string, ItemDef> = new Map(
  (ITEM_FILE as unknown[]).map((raw) => {
    const d = ItemDef.parse(raw);
    return [d.id, d];
  }),
);

/** The local stand-in for the server's `inventory` message: empty, or (with ?dev) the tent kit. */
export function stubInventory(dev: boolean): Inventory {
  return { capacity: 16, items: dev ? [{ item: 'tent-kit', qty: 1 }] : [] };
}
