// Simple deals with NPCs (agreements.md §21.3, §21.7), pure and code-only: what an item is worth to an NPC, whether
// it agrees to a deal card's terms, what moves when the player clicks Agree, due dates, keeping and breaking, and
// trust. The AI never decides any of this (security.md §15: words can't change what matters; code does). The NPC's
// words for yes, no, reminders and broken promises come from characters' line bank, keyed by the codes here.
import { z } from 'zod';
import type {
  Deal,
  DealItem,
  DealLineCode,
  DealLines,
  DealProposal,
  DealTerms,
  Refusal,
} from '../../shared/deals.ts';
import { RARITIES, type ItemDef } from '../../shared/items.ts';
import { startOfHollowDay } from './clock.ts';
import { DEALS } from './config.ts';
import { nextDawn } from './tents.ts';
import type { Defs } from './inventory.ts';

const DAY = 86_400_000;
const HOUR = 3_600_000;
const slug = z.string().regex(/^[a-z][a-z0-9-]*$/);

const NpcDealRules = z.strictObject({
  wants: z.record(slug, z.number().min(0).max(5)),
  stock: z
    .array(
      z.strictObject({ item: slug, qty: z.number().int().min(0).max(99), restockPerDay: z.number().min(0) }),
    )
    .max(16),
  lends: z.array(slug).max(8),
  maxLendDays: z.number().int().min(1).max(14),
  margin: z.number().min(0).max(1),
});
export type NpcDealRules = z.infer<typeof NpcDealRules>;

const DealRulesFile = z.object({
  value: z.strictObject(
    Object.fromEntries(RARITIES.map((r) => [r, z.number().positive()])) as Record<
      (typeof RARITIES)[number],
      z.ZodNumber
    >,
  ),
  baseWant: z.number().min(0).max(5),
  npcs: z.record(slug, NpcDealRules),
});
export type DealRules = z.infer<typeof DealRulesFile>;

/** Validates content/rules/deals.json against the items: stock and lends name real, tradable items. */
export function parseDealRules(raw: unknown, defs: Defs): { rules?: DealRules; errors: string[] } {
  const r = DealRulesFile.safeParse(raw);
  if (!r.success) return { errors: r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`) };
  const errors: string[] = [];
  for (const [npc, n] of Object.entries(r.data.npcs)) {
    for (const s of n.stock) {
      const def = defs.get(s.item);
      if (!def) errors.push(`${npc}: stock item ${s.item} isn't in items.json`);
      else if (!def.tradable) errors.push(`${npc}: stock item ${s.item} isn't tradable`);
    }
    for (const l of n.lends)
      if (!n.stock.some((s) => s.item === l)) errors.push(`${npc}: lends ${l}, which isn't in its stock`);
  }
  return errors.length ? { errors } : { rules: r.data, errors };
}

/** What one item is worth to this NPC: its rarity value times the NPC's best-matching want (item id or tag). */
export function wantOf(def: ItemDef, npc: NpcDealRules, rules: DealRules): number {
  let w = npc.wants[def.id];
  for (const t of def.tags) {
    const v = npc.wants[t];
    if (v !== undefined && (w === undefined || v > w)) w = v;
  }
  return w ?? rules.baseWant;
}

/** Plain worth (by rarity), or worth to an NPC when it's given. Unknown items are worth nothing. */
export function worth(items: readonly DealItem[], defs: Defs, rules: DealRules, npc?: NpcDealRules): number {
  let sum = 0;
  for (const { item, qty } of items) {
    const def = defs.get(item);
    if (!def) continue;
    sum += qty * rules.value[def.rarity] * (npc ? wantOf(def, npc, rules) : 1);
  }
  return sum;
}

export const clampTrust = (t: number): number => Math.min(DEALS.trust.max, Math.max(DEALS.trust.min, t));

/** How much more an NPC wants back than it gives: its own margin, plus more as trust falls below 0. */
export const marginFor = (npc: NpcDealRules, trust: number): number =>
  npc.margin + (DEALS.strictness * Math.max(0, -trust)) / 100;

/** Longest term in days for a lend or a promise: full at trust ≥ 0, shrinking to shortestTermShare at trust −20. */
export function maxTermDays(kind: 'lend' | 'promise', npc: NpcDealRules, trust: number): number {
  const base = kind === 'lend' ? npc.maxLendDays : DEALS.maxPromiseDays;
  const fall = Math.min(1, Math.max(0, -trust) / -DEALS.noLends);
  const share = 1 - (1 - DEALS.shortestTermShare) * fall;
  return Math.max(1, Math.floor(base * share));
}

/**
 * The end of the New York day `days` from now (0 = tonight): what a card's "by Friday" means. Due dates are whole days,
 * so the card offers days and sends this. (+2 h keeps a clock-change day from landing on the wrong side of midnight.)
 */
export const dueBy = (now: number, days: number): number =>
  startOfHollowDay(startOfHollowDay(now) + (Math.max(0, Math.floor(days)) + 1) * DAY + 2 * HOUR) - 1;

/**
 * "Tonight" on a card: until the next dawn (05:30 New York, the tent rule): the next morning in the evening, this
 * morning before 05:30. Always within a one-day term, so no NPC finds it too long.
 */
export const dueTonight = (now: number): number => nextDawn(now);

/** What an NPC has on the shelf to offer now: whole items only. */
export const wares = (stock: Stock): DealItem[] =>
  Object.entries(stock)
    .map(([item, n]) => ({ item, qty: Math.min(99, Math.floor(n)) }))
    .filter((i) => i.qty > 0)
    .sort((a, b) => a.item.localeCompare(b.item));

/**
 * Trust as this NPC sees it: its own, plus a share of what it heard from other NPCs about this settler's broken deals
 * (DEALS.gossip; Azia, 2026-12-16: they travel NPC to NPC by each NPC's gossip thresholds).
 */
export const effectiveTrust = (own: number, heard = 0): number =>
  clampTrust(own + (DEALS.gossip ? heard * DEALS.heardShare : 0));

/** The NPC's tradable stock: item → how many (restock makes fractions; only whole ones can change hands). */
export type Stock = Record<string, number>;

export const initialStock = (npc: NpcDealRules): Stock =>
  Object.fromEntries(npc.stock.map((s) => [s.item, s.qty]));

/** Restocks configured items toward their base qty over `days`. Items players traded in stay as they are. */
export function restock(stock: Stock, npc: NpcDealRules, days: number): Stock {
  const out = { ...stock };
  for (const s of npc.stock) {
    const cur = out[s.item] ?? 0;
    if (cur < s.qty) out[s.item] = Math.min(s.qty, cur + s.restockPerDay * Math.max(0, days));
  }
  return out;
}

const has = (pool: Readonly<Record<string, number>>, items: readonly DealItem[]): boolean =>
  items.every(({ item, qty }) => Math.floor(pool[item] ?? 0) >= qty);

function shift(pool: Stock, items: readonly DealItem[], sign: 1 | -1): Stock {
  const out = { ...pool };
  for (const { item, qty } of items) out[item] = (out[item] ?? 0) + sign * qty;
  return Object.fromEntries(Object.entries(out).filter(([, n]) => n > 0));
}

export interface Offer {
  terms: DealTerms;
  rules: DealRules;
  defs: Defs;
  /** This NPC's trust in the player (effectiveTrust). */
  trust: number;
  stock: Stock;
  /** What the player carries: item → qty. */
  playerHas: Readonly<Record<string, number>>;
  /** The player's open (unsettled) deals with this NPC. */
  openWithNpc: number;
  now: number;
  /** Mushrooms this player can't name yet (src/sim/fungi.ts unnamedItems): refused as `unnamed`. */
  unnamed?: ReadonlySet<string>;
}

export type Verdict = { ok: true } | { ok: false; why: Refusal };

/** Whether the NPC agrees to the card's terms. A refusal is a code; nothing here reads text. */
export function evaluate(o: Offer): Verdict {
  const { terms: t, rules, defs } = o;
  const no = (why: Refusal): Verdict => ({ ok: false, why });
  const npc = rules.npcs[t.npcId];
  if (!npc) return no('bad_terms');
  if (o.trust < DEALS.noDeals) return no('no_deals');
  if (t.kind !== 'trade' && o.openWithNpc >= DEALS.maxOpenPerNpc) return no('too_many_open');
  // Who you are comes before what's on the shelf: a settler it won't lend to hears that, not "I'm out of it".
  if (t.kind === 'lend' && o.trust < DEALS.noLends) return no('no_lends');

  const shapeOk =
    t.kind === 'trade'
      ? t.give.length > 0 && t.get.length > 0 && t.dueAt === undefined
      : t.kind === 'lend'
        ? t.get.length > 0 && t.give.length === 0 && t.dueAt !== undefined
        : t.give.length > 0 && t.dueAt !== undefined;
  const sides = [t.give, t.get];
  const dupes = sides.some((s) => new Set(s.map((i) => i.item)).size !== s.length);
  if (!shapeOk || dupes || sides.some((s) => s.length > DEALS.maxStacks)) return no('bad_terms');

  for (const { item } of [...t.give, ...t.get]) {
    const def = defs.get(item);
    if (!def) return no('unknown_item');
    if (!def.tradable) return no('untradable');
    if (o.unnamed?.has(item)) return no('unnamed');
  }
  if (!has(o.stock, t.get)) return no('not_in_stock');
  if (t.kind === 'lend') {
    if (t.get.some((i) => !npc.lends.includes(i.item))) return no('not_lendable');
  }
  if (t.kind === 'trade' && !has(o.playerHas, t.give)) return no('player_lacks');

  if (t.dueAt !== undefined && t.kind !== 'trade') {
    if (t.dueAt <= o.now) return no('bad_terms');
    if (t.dueAt > dueBy(o.now, maxTermDays(t.kind, npc, o.trust))) return no('too_long');
  }
  if (t.kind !== 'lend' && t.get.length > 0) {
    const back = worth(t.give, defs, rules, npc);
    if (back < worth(t.get, defs, rules) * (1 + marginFor(npc, o.trust))) return no('too_little');
  }
  return { ok: true };
}

/** The player clicked Agree on a card the NPC accepted: the stored deal, and the NPC's stock after the hand-over. */
export function agree(
  terms: DealTerms,
  stock: Stock,
  ids: { id: string; playerId: string },
  now: number,
): { deal: Deal; stock: Stock } {
  // Trade: the player's give arrives now. Lend and promise: the NPC's get leaves now; what's owed arrives at settle.
  const after = shift(terms.kind === 'trade' ? shift(stock, terms.give, 1) : stock, terms.get, -1);
  const deal: Deal = {
    ...terms,
    ...ids,
    status: terms.kind === 'trade' ? 'done' : 'open',
    createdAt: now,
    ...(terms.kind === 'trade' && { settledAt: now }),
  };
  return { deal, stock: after };
}

/** What the player still owes on an open, late or broken deal: the lent items back, or what they promised. */
export const owed = (d: Deal): DealItem[] => (d.kind === 'lend' ? d.get : d.kind === 'promise' ? d.give : []);

/** Trust earned by keeping a deal: in full once it's worth keptFullValue, less for tiny ones. */
export const keptTrust = (d: Deal, defs: Defs, rules: DealRules): number =>
  DEALS.trust.kept * Math.min(1, worth(owed(d), defs, rules) / DEALS.trust.keptFullValue);

export type Outcome = 'kept' | 'late' | 'mended';

/** How a settled deal ended, from what's stored (to answer a retried settle); null if it isn't settled. */
export function outcomeOf(d: Deal): Outcome | null {
  if (d.status === 'mended') return 'mended';
  if (d.status !== 'kept' || d.kind === 'trade' || d.settledAt === undefined) return null;
  return d.dueAt !== undefined && d.settledAt > d.dueAt ? 'late' : 'kept';
}

/** The player hands over what they owe, at the NPC. Before the due date it's kept; after it, late; after broken, mended. */
export function settle(
  d: Deal,
  playerHas: Readonly<Record<string, number>>,
  stock: Stock,
  defs: Defs,
  rules: DealRules,
  now: number,
):
  | { ok: false; why: Refusal }
  | { ok: true; deal: Deal; stock: Stock; outcome: Outcome; trust: number; bond: number } {
  if (d.status !== 'open' && d.status !== 'late' && d.status !== 'broken')
    return { ok: false, why: 'bad_terms' };
  const items = owed(d);
  if (!has(playerHas, items)) return { ok: false, why: 'player_lacks' };
  const full = keptTrust(d, defs, rules);
  const outcome: Outcome =
    d.status === 'broken' ? 'mended' : d.dueAt !== undefined && now > d.dueAt ? 'late' : 'kept';
  const trust =
    outcome === 'kept' ? full : outcome === 'late' ? DEALS.trust.late : full * DEALS.trust.mendedShare;
  return {
    ok: true,
    deal: { ...d, status: outcome === 'mended' ? 'mended' : 'kept', settledAt: now },
    stock: shift(stock, items, 1),
    outcome,
    trust,
    bond: outcome === 'kept' ? DEALS.bond.kept : 0,
  };
}

export interface DueEvent {
  dealId: string;
  npcId: string;
  playerId: string;
  kind: 'remind' | 'late' | 'broken';
  /** Trust change for this NPC (only on broken). */
  trust: number;
  bond: number;
}

/** The sim's due-date check, run on the town tick: reminders a day before, late at the due date, broken after grace. */
export function checkDue(deals: readonly Deal[], now: number): { deals: Deal[]; events: DueEvent[] } {
  const events: DueEvent[] = [];
  const out = deals.map((d) => {
    if ((d.status !== 'open' && d.status !== 'late') || d.dueAt === undefined) return d;
    const ev = (kind: DueEvent['kind'], trust = 0, bond = 0): void => {
      events.push({ dealId: d.id, npcId: d.npcId, playerId: d.playerId, kind, trust, bond });
    };
    if (now >= d.dueAt + DEALS.graceH * HOUR) {
      ev('broken', DEALS.trust.broken, DEALS.bond.broken);
      return { ...d, status: 'broken' as const };
    }
    if (d.status === 'open' && now >= d.dueAt) {
      ev('late');
      return { ...d, status: 'late' as const };
    }
    if (d.status === 'open' && d.remindedAt === undefined && now >= d.dueAt - DEALS.remindBeforeH * HOUR) {
      ev('remind');
      return { ...d, remindedAt: now };
    }
    return d;
  });
  return { deals: out, events };
}

/** Plain lines when characters' bank has none for this NPC or code. */
export const PLAIN_LINES: Record<DealLineCode, string> = {
  accept: 'All right. Agreed?',
  bad_terms: "I don't follow. Put it to me plainly.",
  unknown_item: "I don't know what that is.",
  untradable: "That's not something to trade.",
  unnamed: "Don't know what that is, and neither do you. Ask Hank.",
  not_in_stock: "I haven't got that to spare.",
  not_lendable: "That's not something I lend.",
  player_lacks: "You haven't got that with you.",
  bag_full: "You've no room to carry it.",
  too_little: "That's not enough for what you're asking.",
  too_long: 'Not for that long.',
  too_many_open: "Let's settle what's between us first.",
  no_lends: "I won't lend to you. Not now.",
  no_deals: 'No. Not with you.',
  out_of_range: 'Come closer if you want to deal.',
  remind: '{items}, by {due}. Remember.',
  late: 'You owe me {items}. It was due.',
  kept: 'Good. We are square.',
  broken: 'You never brought {items}.',
  mended: 'Late. But you came.',
  wronged: 'You said {due}. {items}. You never came.',
};

/** A line for this code, from the bank (picked by `pick`, 0..1) or plain, with {items} and {due} filled in. */
export function dealLine(
  code: DealLineCode,
  bank: DealLines | undefined,
  fill: { items?: string; due?: string },
  pick = 0,
): string {
  const lines = bank?.[code];
  const raw = lines?.length ? (lines[Math.floor(pick * lines.length)] ?? lines[0] ?? '') : PLAIN_LINES[code];
  const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);
  const due = fill.due ?? 'the day we said';
  // A sentence may open with {due} ("Yesterday, you said."), wherever it is in the line.
  return cap(
    raw
      .replace('{items}', fill.items ?? 'it')
      .replace(/(^|[.!?]\s+)\{due\}/, (_m, pre: string) => `${pre}${cap(due)}`)
      .replace('{due}', due),
  );
}

/**
 * A dialogue turn's suggestion, made safe for the deal card (phase B): kept only what the card itself could offer.
 * Items must be real and tradable; the player's side must be in their bag and the NPC's in its stock (a lend's only
 * from what it lends); anything else is dropped, not shrunk (quietly giving fewer than was said would mislead).
 * Repeats merge; `due` becomes until dawn or the end of a New York day (1 day if missing). Null when nothing a card
 * could show is left. The NPC's yes or no is then evaluate()'s, never the model's.
 */
export function fromProposal(
  p: DealProposal,
  ctx: {
    npcId: string;
    playerHas: Readonly<Record<string, number>>;
    stock: Stock;
    rules: DealRules;
    defs: Defs;
    now: number;
  },
): DealTerms | null {
  const npc = ctx.rules.npcs[ctx.npcId];
  if (!npc) return null;
  const side = (
    items: DealProposal['give'],
    pool: Readonly<Record<string, number>>,
    only?: readonly string[],
  ) => {
    const merged = new Map<string, number>();
    for (const { item, qty } of items) merged.set(item, (merged.get(item) ?? 0) + qty);
    const out: DealItem[] = [];
    for (const [item, qty] of merged) {
      const def = ctx.defs.get(item);
      if (!def?.tradable || qty > 99) continue;
      if (Math.floor(pool[item] ?? 0) < qty) continue;
      if (only && !only.includes(item)) continue;
      out.push({ item, qty });
    }
    return out.slice(0, DEALS.maxStacks);
  };
  const get = side(p.get, ctx.stock, p.kind === 'lend' ? npc.lends : undefined);
  const give = p.kind === 'lend' ? [] : side(p.give, ctx.playerHas);
  const ok =
    p.kind === 'trade'
      ? give.length > 0 && get.length > 0
      : p.kind === 'lend'
        ? get.length > 0
        : give.length > 0;
  if (!ok) return null;
  const terms: DealTerms = { kind: p.kind, npcId: ctx.npcId, give, get };
  if (p.kind !== 'trade')
    terms.dueAt = p.due === 'tonight' ? dueTonight(ctx.now) : dueBy(ctx.now, p.due ?? 1);
  return terms;
}

/**
 * The due day as a word for a line said after it ("You said {due}."): "yesterday", a weekday within the week, else "a
 * while back". New York days.
 */
export function dueWord(dueAt: number, now: number): string {
  const days = Math.round((startOfHollowDay(now) - startOfHollowDay(dueAt)) / 86_400_000);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 7)
    return new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'America/New_York' }).format(dueAt);
  return 'a while back';
}

/**
 * The one-off line for the next talk after a broken deal (Azia, 2026-12-16): the wronged NPC raises it once, in its
 * own voice (characters' `wrongedHow`), and never again unless the settler does. Code-made from the stored deal:
 * item names and a day word, never the settler's name or anything they wrote. Shown once, then marked delivered.
 */
export function wrongedLine(d: Deal, itemName: (id: string) => string, now: number, how?: string): string {
  const what = owed(d)
    .map((i) => `${i.qty} ${itemName(i.item)}`)
    .join(' and ');
  const due = d.dueAt === undefined ? '' : `, due ${dueWord(d.dueAt, now)}`;
  const fact =
    d.kind === 'lend'
      ? `They never returned the ${what} you lent them${due}.`
      : `They never brought you the ${what} they promised${due}.`;
  return [
    `${fact} Raise it once, your way, in this reply; after this, don't bring it up again unless they do.`,
    how ?? '',
  ]
    .filter(Boolean)
    .join(' ');
}

/**
 * What another NPC heard about this settler (gossip about deals, DEALS.gossip): who told them, whose deal it was. Only
 * in talks with that settler ("this settler"), never their name. The hearer doesn't raise it [DEFAULT].
 */
export function heardLine(kind: Deal['kind'], wronged: string, teller: string): string {
  const what =
    kind === 'lend' ? `didn't return what ${wronged} lent them` : `didn't keep a promise to ${wronged}`;
  return `${teller} told you this settler ${what}. Don't raise it yourself; if they bring it up, you know.`;
}

/**
 * What heard broken deals take off this NPC's trust, before heardShare: each counts as the break did for the one
 * wronged, or what was left of it once mended. Only within heardDays.
 */
export function heardTrust(heard: readonly { status: Deal['status']; at: number }[], now: number): number {
  let sum = 0;
  for (const h of heard) {
    if (now - h.at > DEALS.heardDays * 86_400_000) continue;
    if (h.status === 'broken') sum += DEALS.trust.broken;
    else if (h.status === 'mended') sum += DEALS.trust.broken * (1 - DEALS.trust.mendedShare);
  }
  return sum;
}

/**
 * Trusted, code-made lines for the dialogue prompt (agreements.md §21.2; wired in phase B2 with the re-record): what
 * this NPC has on the shelf and the player's open agreements with it. Facts only: no trust, no values.
 */
export function dealContextLines(
  shelf: { stock: readonly DealItem[]; lends: readonly string[] },
  agreements: readonly Deal[],
  itemName: (id: string) => string,
  weekday: (ms: number) => string,
): string[] {
  // Always `name [id]`: the model proposes with the ids in brackets, and says the names (backend1, npc v5).
  const named = (id: string) => `${itemName(id)} [${id}]`;
  const list = (items: readonly DealItem[]) => items.map((i) => `${i.qty} × ${named(i.item)}`).join(', ');
  const lines = [
    shelf.stock.length ? `You have to trade: ${list(shelf.stock)}.` : 'You have nothing to spare right now.',
    shelf.lends.length ? `You'd lend: ${shelf.lends.map(named).join(', ')}.` : "You don't lend things.",
  ];
  for (const d of agreements) {
    const what = list(owed(d));
    const when = d.dueAt === undefined ? '' : ` by ${weekday(d.dueAt)}`;
    const state = d.status === 'broken' ? ' They never did.' : d.status === 'late' ? " It's late." : '';
    lines.push(
      d.kind === 'lend'
        ? `They have your ${what}, to return${when}.${state}`
        : `They promised you ${what}${when}.${state}`,
    );
  }
  return lines;
}
