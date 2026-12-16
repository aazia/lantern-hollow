// Simple deals with NPCs on the server (agreements.md §21.3, §21.7): stores what backend2's pure rules
// (src/sim/deals.ts) decide, never decides a rule itself. Terms come only from the deal card (shared/deals.ts), never
// from text (security.md §15). Agree re-checks the terms against the state now, and items, the deal, stock, trust
// and the bond change in one transaction (SurvivalStore.exchange). Trust is never sent to players (#161).
import type {
  Deal,
  DealItem,
  DealLineCode,
  DealLines,
  DealProposal,
  DealTerms,
  Refusal,
} from '../../shared/deals.ts';
import { DEALS } from '../../src/sim/config.ts';
import {
  agree,
  checkDue,
  clampTrust,
  dealLine,
  effectiveTrust,
  evaluate,
  fromProposal,
  initialStock,
  outcomeOf,
  owed,
  restock,
  settle,
  wares,
  type DealRules,
  type DueEvent,
  type Outcome,
  type Stock,
} from '../../src/sim/deals.ts';
import type { Defs } from '../../src/sim/inventory.ts';
import type { Clock } from '../../src/sim/clock.ts';
import type { Sql } from '../sql.ts';
import type { MemoryStore } from './memory.ts';
import type { SurvivalStore } from './survival-store.ts';
import type { PlayerSurvival } from '../../src/sim/survival.ts';

const DAY = 86_400_000;
const OPEN = "('open', 'late', 'broken')";

interface Row {
  body: string;
}

export type Agreed = { deal: Deal; player: PlayerSurvival; line: string } | { why: Refusal; line: string };
export type Settled =
  { deal: Deal; player: PlayerSurvival; outcome: Outcome; line: string } | { why: Refusal; line: string };

export class DealStore {
  constructor(
    private readonly sql: Sql,
    private readonly clock: Clock,
    private readonly defs: Defs,
    private readonly rules: DealRules,
    private readonly memory: Pick<MemoryStore, 'nudgeBond'>,
    private readonly banks: Readonly<Record<string, DealLines>> = {},
    private readonly log: (e: Record<string, unknown>) => void = () => {},
  ) {}

  /** The NPC's shelf for the card: whole items in stock now, and what it lends. */
  shelf(npcId: string): { stock: DealItem[]; lends: string[] } {
    return {
      stock: wares(this.stock(npcId, this.clock.now())),
      lends: [...(this.rules.npcs[npcId]?.lends ?? [])],
    };
  }

  /** Does this NPC deal at all (has a row in deals.json)? */
  deals(npcId: string): boolean {
    return npcId in this.rules.npcs;
  }

  trust(npcId: string, playerId: string): number {
    return (
      this.sql.one<{ trust: number }>(
        'SELECT trust FROM deal_trust WHERE npc_id = ? AND player_id = ?',
        npcId,
        playerId,
      )?.trust ?? 0
    );
  }

  private addTrust(npcId: string, playerId: string, delta: number, now: number): void {
    if (!delta) return;
    this.sql.run(
      `INSERT INTO deal_trust (npc_id, player_id, trust, updated_at) VALUES (?, ?, ?, ?)
       ON CONFLICT (npc_id, player_id) DO UPDATE SET trust = excluded.trust, updated_at = excluded.updated_at`,
      npcId,
      playerId,
      clampTrust(this.trust(npcId, playerId) + delta),
      now,
    );
  }

  /** The NPC's stock now: stored, restocked for the time since it was saved. */
  stock(npcId: string, now: number): Stock {
    const npc = this.rules.npcs[npcId];
    if (!npc) return {};
    const r = this.sql.one<{ stock: string; updated_at: number }>(
      'SELECT stock, updated_at FROM npc_stock WHERE npc_id = ?',
      npcId,
    );
    if (!r) return initialStock(npc);
    return restock(JSON.parse(r.stock) as Stock, npc, (now - r.updated_at) / DAY);
  }

  private saveStock(npcId: string, stock: Stock, now: number): void {
    this.sql.run(
      `INSERT INTO npc_stock (npc_id, stock, updated_at) VALUES (?, ?, ?)
       ON CONFLICT (npc_id) DO UPDATE SET stock = excluded.stock, updated_at = excluded.updated_at`,
      npcId,
      JSON.stringify(stock),
      now,
    );
  }

  private saveDeal(d: Deal): void {
    this.sql.run(
      `INSERT INTO deals (id, npc_id, player_id, kind, status, body, due_at, created_at, settled_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET status = excluded.status, body = excluded.body, settled_at = excluded.settled_at`,
      d.id,
      d.npcId,
      d.playerId,
      d.kind,
      d.status,
      JSON.stringify(d),
      d.dueAt ?? null,
      d.createdAt,
      d.settledAt ?? null,
    );
  }

  deal(id: string): Deal | undefined {
    const r = this.sql.one<Row>('SELECT body FROM deals WHERE id = ?', id);
    return r ? (JSON.parse(r.body) as Deal) : undefined;
  }

  /** The player's open, late and broken deals (for "Promises" and the frog), oldest first. */
  agreements(playerId: string): Deal[] {
    return this.sql
      .all<Row>(
        `SELECT body FROM deals WHERE player_id = ? AND status IN ${OPEN} ORDER BY created_at`,
        playerId,
      )
      .map((r) => JSON.parse(r.body) as Deal);
  }

  private openWith(npcId: string, playerId: string): number {
    return (
      this.sql.one<{ n: number }>(
        "SELECT COUNT(*) AS n FROM deals WHERE npc_id = ? AND player_id = ? AND status IN ('open', 'late')",
        npcId,
        playerId,
      )?.n ?? 0
    );
  }

  /** What the NPC says, in its own words when characters' bank has the code. */
  line(npcId: string, code: DealLineCode, items: readonly DealItem[] = [], dueAt?: number, pick = 0): string {
    const names = items
      .map((i) => `${i.qty} ${this.defs.get(i.item)?.name.toLowerCase() ?? i.item}`)
      .join(' and ');
    const due =
      dueAt === undefined
        ? undefined
        : new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'America/New_York' }).format(dueAt);
    return dealLine(code, this.banks[npcId], { items: names, ...(due && { due }) }, pick);
  }

  /** The deal an agree with this msgId made, if it bound. */
  agreedBy(msgId: string): Deal | undefined {
    return this.deal(`deal-${msgId}`.slice(0, 64));
  }

  /**
   * A retried agree or settle (same msgId after a reconnect) whose first try took effect: the answer again, nothing
   * applied twice. Null when the first try changed nothing (refused, or never arrived): then it simply runs.
   */
  replay(
    playerId: string,
    a: { type: 'agree'; msgId: string } | { type: 'settle'; dealId: string },
  ): { deal: Deal; outcome?: Outcome; line: string } | null {
    if (a.type === 'agree') {
      const d = this.agreedBy(a.msgId);
      if (!d || d.playerId !== playerId) return null;
      return { deal: d, line: this.line(d.npcId, d.kind === 'trade' ? 'kept' : 'accept', owed(d), d.dueAt) };
    }
    const d = this.deal(a.dealId);
    const outcome = d && d.playerId === playerId ? outcomeOf(d) : null;
    if (!d || !outcome) return null;
    return { deal: d, outcome, line: this.line(d.npcId, outcome, owed(d)) };
  }

  /** A dialogue turn's suggestion (phase B), made safe: the terms a card may show and the NPC's verdict, or null. */
  suggest(
    playerId: string,
    npcId: string,
    p: DealProposal,
    bag: Readonly<Record<string, number>>,
  ): { terms: DealTerms; why: Refusal | null; line: string } | null {
    const now = this.clock.now();
    const terms = fromProposal(p, {
      npcId,
      playerHas: bag,
      stock: this.stock(npcId, now),
      rules: this.rules,
      defs: this.defs,
      now,
    });
    if (!terms) return null;
    const why = this.check(playerId, terms, bag);
    return { terms, why, line: this.line(npcId, why ?? 'accept', owed(terms as Deal), terms.dueAt) };
  }

  /** The card's terms, checked against the state now (what the NPC would say before Agree). */
  check(playerId: string, terms: DealTerms, bag: Readonly<Record<string, number>>): Refusal | null {
    const now = this.clock.now();
    const v = evaluate({
      terms,
      rules: this.rules,
      defs: this.defs,
      trust: effectiveTrust(this.trust(terms.npcId, playerId)),
      stock: this.stock(terms.npcId, now),
      playerHas: bag,
      openWithNpc: this.openWith(terms.npcId, playerId),
      now,
    });
    return v.ok ? null : v.why;
  }

  /** Agree: re-checked now, then the items, the deal and the stock in one transaction. The id comes from the msgId. */
  agree(playerId: string, msgId: string, terms: DealTerms, survival: SurvivalStore): Agreed {
    const now = this.clock.now();
    const why = this.check(playerId, terms, survival.bagCounts(playerId));
    if (why) return { why, line: this.line(terms.npcId, why) };
    const a = agree(terms, this.stock(terms.npcId, now), { id: `deal-${msgId}`.slice(0, 64), playerId }, now);
    const out = terms.kind === 'trade' ? terms.give : [];
    const r = survival.exchange(playerId, out, terms.get, () => {
      this.saveDeal(a.deal);
      this.saveStock(terms.npcId, a.stock, now);
    });
    if ('error' in r) return { why: r.error, line: this.line(terms.npcId, r.error) };
    this.log({ ev: 'deal_agreed', npc: terms.npcId, player: playerId, kind: terms.kind, deal: a.deal.id });
    const code = terms.kind === 'trade' ? 'kept' : 'accept';
    return { deal: a.deal, player: r.player, line: this.line(terms.npcId, code, owed(a.deal), a.deal.dueAt) };
  }

  /** Settle: the player hands over what they owe; trust and the bond change in the same transaction. */
  settle(playerId: string, dealId: string, survival: SurvivalStore): Settled {
    const now = this.clock.now();
    const d = this.deal(dealId);
    if (!d || d.playerId !== playerId) return { why: 'bad_terms', line: PLAIN_BAD };
    const stock = this.stock(d.npcId, now);
    const s = settle(d, survival.bagCounts(playerId), stock, this.defs, this.rules, now);
    if (!s.ok) return { why: s.why, line: this.line(d.npcId, s.why, owed(d)) };
    const r = survival.exchange(playerId, owed(d), [], () => {
      this.saveDeal(s.deal);
      this.saveStock(d.npcId, s.stock, now);
      this.addTrust(d.npcId, playerId, s.trust, now);
      if (s.bond)
        this.memory.nudgeBond(d.npcId, { kind: 'player', id: playerId }, s.bond, `deal ${s.outcome}`, null, {
          kind: 'deal',
        });
    });
    if ('error' in r) return { why: r.error, line: this.line(d.npcId, r.error) };
    this.log({ ev: 'deal_settled', npc: d.npcId, player: playerId, deal: d.id, outcome: s.outcome });
    return {
      deal: s.deal,
      player: r.player,
      outcome: s.outcome,
      line: this.line(d.npcId, s.outcome, owed(d)),
    };
  }

  /** The due-date check on the tick: reminders, late, broken (trust and bond for broken). Returns what happened. */
  tick(): DueEvent[] {
    const now = this.clock.now();
    return this.sql.tx(() => {
      const open = this.sql
        .all<Row>("SELECT body FROM deals WHERE status IN ('open', 'late') AND due_at IS NOT NULL")
        .map((r) => JSON.parse(r.body) as Deal);
      const r = checkDue(open, now);
      const changed = new Set(r.events.map((e) => e.dealId));
      for (const d of r.deals) if (changed.has(d.id)) this.saveDeal(d);
      for (const e of r.events) {
        if (e.kind !== 'broken') continue;
        this.addTrust(e.npcId, e.playerId, e.trust, now);
        this.memory.nudgeBond(e.npcId, { kind: 'player', id: e.playerId }, e.bond, 'deal broken', null, {
          kind: 'deal',
        });
        // Gossip about it waits for Azia (DEALS.gossip): only this NPC gets stricter, and nothing reaches the Forum.
        this.log({
          ev: 'deal_broken',
          npc: e.npcId,
          player: e.playerId,
          deal: e.dealId,
          gossip: DEALS.gossip,
        });
      }
      return r.events;
    });
  }

  /** For Azia's relationship panel (#161): trust per NPC and player. Never sent to players. */
  allTrust(): { npcId: string; playerId: string; trust: number }[] {
    return this.sql
      .all<{ npc_id: string; player_id: string; trust: number }>(
        'SELECT npc_id, player_id, trust FROM deal_trust ORDER BY npc_id, player_id',
      )
      .map((r) => ({ npcId: r.npc_id, playerId: r.player_id, trust: Math.round(r.trust * 10) / 10 }));
  }
}

const PLAIN_BAD = "I don't follow. Put it to me plainly.";
