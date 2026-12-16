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

/**
 * Mushrooms Hank hasn't named for you (the server's `inventory.labels`, docs/design/drafts/mushrooms.md): what they
 * look like, and maybe a hunch. Everywhere the game names an item it goes through itemName / theItem, so the bag,
 * the A menu, notes and the deal card never give away a name you haven't earned.
 */
type Label = { label: string; hunch?: 'safe' | 'unsafe' };
let labels: Readonly<Record<string, Label>> = {};
export function setItemLabels(l: Readonly<Record<string, Label>> | undefined): void {
  labels = l ?? {};
}
/** Whether you know what this is (false for an unnamed mushroom). */
export const knowsItem = (id: string): boolean => !labels[id];
/** The hunch from eating one and living, if any. */
export const itemHunch = (id: string): 'safe' | 'unsafe' | undefined => labels[id]?.hunch;
/** Its name as a title ("Glowcap"), or what it looks like ("a teal mushroom with white warts"). */
export function itemName(id: string): string {
  return labels[id]?.label ?? ITEMS.get(id)?.name ?? id;
}
/** For a sentence: "the glowcap", or what it looks like, which already has its article. */
export function theItem(id: string): string {
  return withThe(itemName(id), !!labels[id]);
}
/** "a …"/"an …"/"some …" stay as they are; a name becomes "the <name>". */
export function withThe(s: string, asIs = false): string {
  return asIs || /^(a|an|some) /i.test(s) ? s : `the ${s.toLowerCase()}`;
}
/** The bag's line about it: its description, or for an unnamed mushroom only what you can tell. */
export function itemAbout(id: string): string {
  const l = labels[id];
  if (!l) return ITEMS.get(id)?.description ?? '';
  const hunch =
    l.hunch === 'safe'
      ? ' You ate one once and were fine.'
      : l.hunch === 'unsafe'
        ? ' The last one you ate made you ill.'
        : '';
  return `You don't know what this is.${hunch} Hank might.`;
}
