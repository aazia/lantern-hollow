// Simple deals with NPCs (agreements.md §21.3, §21.7): the terms a deal card shows and the deal the server stores.
// Built from the card's structured choices, never from free text (security.md §15): there is nothing in a deal that
// a player typed. Terms are from the player's side: `give` is what they hand over, `get` what they receive.
import { z } from 'zod';

export const DEAL_KINDS = ['trade', 'lend', 'promise'] as const;
export type DealKind = (typeof DEAL_KINDS)[number];

const id = z
  .string()
  .regex(/^[a-z][a-z0-9-]*$/)
  .max(48);
export const DealItem = z.strictObject({ item: id, qty: z.number().int().min(1).max(99) });
export type DealItem = z.infer<typeof DealItem>;

/**
 * - trade: give now, get now.
 * - lend: the NPC lends `get` now; the player returns the same items by `dueAt` (`give` stays empty).
 * - promise: the player brings `give` by `dueAt`; `get` (optional) is paid now.
 */
export const DealTerms = z.strictObject({
  kind: z.enum(DEAL_KINDS),
  npcId: id,
  give: z.array(DealItem).max(4),
  get: z.array(DealItem).max(4),
  dueAt: z.number().int().positive().optional(),
});
export type DealTerms = z.infer<typeof DealTerms>;

/** open → (late) → kept | broken; a broken deal can still be settled (mended). Trades are done at once. */
export const DEAL_STATUSES = ['done', 'open', 'late', 'kept', 'broken', 'mended'] as const;
export type DealStatus = (typeof DEAL_STATUSES)[number];

export const Deal = DealTerms.extend({
  id: z.string().max(64),
  playerId: z.string().max(64),
  status: z.enum(DEAL_STATUSES),
  createdAt: z.number().int(),
  settledAt: z.number().int().optional(),
  remindedAt: z.number().int().optional(),
});
export type Deal = z.infer<typeof Deal>;

/** Why an NPC says no: a code, never words (the words come from characters' line bank). */
export const REFUSALS = [
  'bad_terms',
  'unknown_item',
  'untradable',
  'not_in_stock',
  'not_lendable',
  'player_lacks',
  'too_little',
  'too_long',
  'too_many_open',
  'no_lends',
  'no_deals',
  'out_of_range',
] as const;
export type Refusal = (typeof REFUSALS)[number];
