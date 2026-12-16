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
  /** A mushroom the player can't name yet (Hank names them): no one deals in it, so its name never reaches a deal. */
  'unnamed',
  'not_in_stock',
  'not_lendable',
  'player_lacks',
  'bag_full',
  'too_little',
  'too_long',
  'too_many_open',
  'no_lends',
  'no_deals',
  'out_of_range',
] as const;
export type Refusal = (typeof REFUSALS)[number];

/** What an NPC says about a deal: yes, each refusal, and the due-date moments. */
/** `wronged`: the one time the NPC raises a broken deal, when the AI can't (Azia, 2026-12-16). */
export const DEAL_LINE_CODES = [
  'accept',
  ...REFUSALS,
  'remind',
  'late',
  'kept',
  'broken',
  'mended',
  'wronged',
] as const;
export type DealLineCode = (typeof DEAL_LINE_CODES)[number];

/**
 * characters' line bank, content/cast/deals/<npc>.json: 1–3 lines per code, in voice. `{items}` and `{due}` are filled
 * by code; no other braces. A missing file or code falls back to plain lines.
 */
export const DealLines = z.partialRecord(
  z.enum(DEAL_LINE_CODES),
  z
    .array(
      z
        .string()
        .trim()
        .min(1)
        .max(160)
        .refine((s) => !/[{}]/.test(s.replace(/\{(items|due)\}/g, '')), 'only {items} and {due}'),
    )
    .min(1)
    .max(3),
);
export type DealLines = z.infer<typeof DealLines>;

/** characters' stage direction for raising a broken deal once (`wrongedHow` in the same file): trusted prompt text. */
export const WrongedHow = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .refine((s) => !/[{}]/.test(s), 'no braces');

/** A whole bank file: its lines, and how this NPC raises a broken deal. */
export type DealBank = DealLines & { wrongedHow?: string };
export function parseDealBank(raw: unknown): { bank?: DealBank; error?: string } {
  const { wrongedHow, ...rest } = (raw ?? {}) as Record<string, unknown>;
  const lines = DealLines.safeParse(rest);
  if (!lines.success) return { error: lines.error.issues[0]?.message ?? 'invalid' };
  if (wrongedHow === undefined) return { bank: lines.data };
  const how = WrongedHow.safeParse(wrongedHow);
  if (!how.success) return { error: `wrongedHow: ${how.error.issues[0]?.message ?? 'invalid'}` };
  return { bank: { ...lines.data, wrongedHow: how.data } };
}

/** Agreements for the journal's "Promises" and the frog (no AI): the player's open, late and broken deals. */
export const DealEvent = z.strictObject({
  dealId: z.string().max(64),
  kind: z.enum(['remind', 'late', 'broken']),
});

/**
 * What a dialogue turn may suggest (agreements.md §21.3, phase B): only ever a pre-fill for the deal card. The NPC is
 * always the one talking (never named here); `due` is days (code turns it into a time: 'tonight' = until dawn), so the
 * model never writes timestamps. Code drops anything not real, not tradable, not in the player's bag or the NPC's
 * stock (src/sim/deals.ts fromProposal), then the NPC's rules decide; only the player's Agree binds.
 */
export const DealProposal = z.object({
  kind: z.enum(DEAL_KINDS),
  give: z.array(z.object({ item: z.string().max(48), qty: z.number().int().min(1).max(99) })).max(8),
  get: z.array(z.object({ item: z.string().max(48), qty: z.number().int().min(1).max(99) })).max(8),
  due: z.union([z.literal('tonight'), z.number().int().min(1).max(7)]).optional(),
});
export type DealProposal = z.infer<typeof DealProposal>;
