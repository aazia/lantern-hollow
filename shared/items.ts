// Items as data (CLAUDE.md §0; survival.md §16.3–16.5; living-npcs.md §14.5): what an item is (ItemDef), what a
// player carries (ItemStack, inventory), and validators. Shared by client (inventory UI), server (authority) and
// the sim. Definitions are content (JSON), checked by checkItems at build/test time; never sent over the wire.
import { z } from 'zod';

/** Rarity tiers for drops and scavenging (living-npcs.md §14.5). */
export const RARITIES = ['common', 'uncommon', 'rare', 'very_rare', 'legendary'] as const;
export const ITEM_KINDS = ['food', 'tool', 'material', 'seed', 'gift', 'misc'] as const;
/** Most of one item a single inventory slot holds. */
export const MAX_STACK = 99;

const slug = z.string().regex(/^[a-z][a-z0-9-]*$/, 'lowercase id, letters, digits and dashes');

export const ItemDef = z
  .strictObject({
    id: slug.max(48),
    name: z.string().trim().min(1).max(40),
    description: z.string().trim().min(1).max(200),
    kind: z.enum(ITEM_KINDS),
    rarity: z.enum(RARITIES).default('common'),
    /** How many fit in one slot (1 = doesn't stack, e.g. the knife). */
    stack: z.number().int().min(1).max(MAX_STACK),
    /** Asset key for the inventory icon (assets/), if it has its own. */
    icon: z.string().max(64).optional(),
    tags: z.array(slug.max(24)).max(8).default([]),
    /** Can it change hands (barter, gifts, deals §21)? */
    tradable: z.boolean().default(true),
    /** Eating it (A → Eat, §16.3). */
    food: z
      .strictObject({
        /** Hunger restored, 0–100. */
        hunger: z.number().min(0).max(100),
        energy: z.number().min(0).max(100).default(0),
        /** Alien biology: chance it makes you ill (players learn which, §16.3). */
        risk: z.number().min(0).max(1).default(0),
        /** It can kill (the bluewart): `count` eaten within `windowH`, or one while already weak if `whenWeak`. */
        lethal: z
          .strictObject({
            count: z.number().int().min(1).max(20),
            windowH: z
              .number()
              .positive()
              .max(24 * 7),
            whenWeak: z.boolean().default(false),
          })
          .optional(),
        /** Spoilage (§16.5): fresh → stale → rotten, in real hours after it was made. Omit = keeps. */
        spoils: z
          .strictObject({ staleAfterH: z.number().positive(), rottenAfterH: z.number().positive() })
          .refine((s) => s.rottenAfterH > s.staleAfterH, 'rotten must come after stale')
          .optional(),
      })
      .optional(),
    /** A-key actions holding it enables (§3), e.g. the knife: butcher, harvest. */
    tool: z.strictObject({ actions: z.array(slug.max(24)).min(1).max(8) }).optional(),
  })
  .superRefine((d, ctx) => {
    if (d.kind === 'food' && !d.food)
      ctx.addIssue({ code: 'custom', path: ['food'], message: 'food items say what eating does' });
    if (d.kind === 'tool' && !d.tool)
      ctx.addIssue({ code: 'custom', path: ['tool'], message: 'tools list their actions' });
  });
export type ItemDef = z.infer<typeof ItemDef>;

/** One inventory slot: an item and how many. `madeAt` (ms) drives spoilage for food. */
export const ItemStack = z.strictObject({
  item: slug.max(48),
  qty: z.number().int().min(1).max(MAX_STACK),
  madeAt: z.number().int().nonnegative().optional(),
});
export type ItemStack = z.infer<typeof ItemStack>;

/** Most slots any inventory may have (the server sends the player's own capacity). */
export const MAX_SLOTS = 48;

export const Inventory = z.strictObject({
  capacity: z.number().int().min(1).max(MAX_SLOTS),
  items: z.array(ItemStack).max(MAX_SLOTS),
});
export type Inventory = z.infer<typeof Inventory>;

/** Problems with a set of item definitions ([] when valid): each one parses, and ids are unique. */
export function checkItems(defs: unknown[]): { items: ItemDef[]; errors: string[] } {
  const items: ItemDef[] = [];
  const errors: string[] = [];
  const seen = new Set<string>();
  defs.forEach((raw, i) => {
    const r = ItemDef.safeParse(raw);
    if (!r.success) {
      for (const iss of r.error.issues)
        errors.push(`item ${i}: ${iss.path.join('.') || '(item)'}: ${iss.message}`);
      return;
    }
    if (seen.has(r.data.id)) errors.push(`item ${i}: id "${r.data.id}" is used twice`);
    seen.add(r.data.id);
    items.push(r.data);
  });
  return { items, errors };
}

/** Problems with an inventory against the definitions: known items, stack sizes, slot count. */
export function checkInventory(inv: Inventory, defs: ReadonlyMap<string, ItemDef>): string[] {
  const errors: string[] = [];
  if (inv.items.length > inv.capacity) errors.push(`${inv.items.length} stacks in ${inv.capacity} slots`);
  inv.items.forEach((s, i) => {
    const d = defs.get(s.item);
    if (!d) errors.push(`slot ${i}: unknown item "${s.item}"`);
    else if (s.qty > d.stack) errors.push(`slot ${i}: ${s.qty} ${s.item} (stacks to ${d.stack})`);
  });
  return errors;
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
