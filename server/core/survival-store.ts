// Survival state on the server (survival.md §16.2–16.5): stores what backend2's pure rules (src/sim/survival.ts)
// return, never decides a rule itself. One row per player (migration 15); `updated_at` is when the state was last
// brought up to date, so the time since then, on coming back, is the time away.
import { ALL_FEATURES, type Features } from '../../src/sim/features.ts';
import { SURVIVAL } from '../../src/sim/config.ts';
import type { PopulationState } from '../../src/sim/population.ts';
import type { GeneRules } from '../../src/sim/dna.ts';
import { addItems, countOf, removeItem } from '../../src/sim/inventory.ts';
import type { DealItem } from '../../shared/deals.ts';
import type { HungerBand } from '../../src/sim/needs.ts';
import { createRng } from '../../src/sim/rng.ts';
import {
  apply,
  newPlayer,
  newWorld,
  returnFromAway,
  SURVIVAL_VERSION,
  tick,
  validatePlayer,
  type PlayerSurvival,
  type SurvivalAction,
  type SurvivalContent,
  type SurvivalEvent,
  type WorldSurvival,
} from '../../src/sim/survival.ts';
import type { Clock } from '../../src/sim/clock.ts';
import type { Sql } from '../sql.ts';
import type { Conditions, FungusKnowledge } from '../../src/sim/fungi.ts';
import type { Mycelium } from '../../src/sim/mycelium.ts';
import type { Refills } from '../../src/sim/skills/scavenging.ts';

export type ActResult = { player: PlayerSurvival; events: SurvivalEvent[] } | { error: string };

export class SurvivalStore {
  constructor(
    private readonly sql: Sql,
    private readonly clock: Clock,
    private readonly content: SurvivalContent,
    private readonly log: (e: Record<string, unknown>) => void = () => {},
    private readonly features: Readonly<Features> = ALL_FEATURES,
  ) {}

  /** Time that counts against hunger: none while hunger is switched off. */
  private elapsed(at: number | undefined, now: number): number {
    return this.features.hunger && at !== undefined ? Math.max(0, now - at) : 0;
  }

  private read(playerId: string): { p: PlayerSurvival; at: number } | null {
    const r = this.sql.one<{ state: string; updated_at: number }>(
      'SELECT state, updated_at FROM survival_players WHERE player_id = ?',
      playerId,
    );
    if (!r) return null;
    const p = JSON.parse(r.state) as PlayerSurvival;
    const bad = validatePlayer(p, this.content.defs);
    if (bad.length) this.log({ ev: 'survival_invalid', player: playerId, problems: bad.slice(0, 5) });
    return { p, at: r.updated_at };
  }

  save(playerId: string, p: PlayerSurvival, at: number): void {
    this.sql.run(
      `INSERT INTO survival_players (player_id, state, version, updated_at) VALUES (?, ?, ?, ?)
       ON CONFLICT (player_id) DO UPDATE SET state = excluded.state, version = excluded.version, updated_at = excluded.updated_at`,
      playerId,
      JSON.stringify(p),
      SURVIVAL_VERSION,
      at,
    );
  }

  /** The player's state as it is now, without saving (for reads between ticks). */
  get(playerId: string): PlayerSurvival {
    return this.read(playerId)?.p ?? newPlayer();
  }

  /** Coming back: create the state, or catch it up over the time away (hunger, pantry, spoilage). Saved. */
  arrive(playerId: string): { player: PlayerSurvival; awayMs: number } {
    const now = this.clock.now();
    return this.sql.tx(() => {
      const had = this.read(playerId);
      if (!had) {
        const p = newPlayer();
        this.save(playerId, p, now);
        return { player: p, awayMs: 0 };
      }
      const r = returnFromAway(had.p, had.at, now, this.content, createRng(`${playerId}:away:${had.at}`));
      const player = {
        ...r.player,
        // Switched off: nobody comes back hungry (or still starving from before), and nothing has gone off.
        needs: this.features.hunger
          ? r.player.needs
          : { ...had.p.needs, hunger: SURVIVAL.hunger.max, zeroSince: undefined },
        pantry: this.features.spoilage ? r.player.pantry : had.p.pantry,
      };
      this.save(playerId, player, now);
      return { player, awayMs: now - had.at };
    });
  }

  /** Playing: hunger falls since the last update. Returns the band and whether it changed. */
  tick(playerId: string): { player: PlayerSurvival; band: HungerBand; changed: boolean; died: boolean } {
    const now = this.clock.now();
    return this.sql.tx(() => {
      const had = this.read(playerId);
      const before = had?.p ?? newPlayer();
      const r = tick(before, this.elapsed(had?.at, now), now);
      this.save(playerId, r.player, now);
      return { player: r.player, band: r.band, changed: tick(before, 0, now).band !== r.band, died: r.died };
    });
  }

  /** One player action through the rules, in one transaction; rng seeded by the message so a retry is the same. */
  act(
    playerId: string,
    msgId: string,
    action: SurvivalAction,
    /** For a hunt: the creature population, and where to save it (same transaction). */
    hunt?: { population: PopulationState; genes: GeneRules; save(p: PopulationState): void },
    /** `adult`: from the content level (default false: adult-only species can't be picked). */
    who: { adult?: boolean; conditions?: Conditions } = {},
  ): ActResult {
    const now = this.clock.now();
    return this.sql.tx(() => {
      const had = this.read(playerId);
      // Bring hunger up to date first, so eating counts against today's hunger.
      const p = had ? tick(had.p, this.elapsed(had.at, now), now).player : newPlayer();
      const r = apply(p, this.world(now), action, {
        now,
        rng: createRng(`${playerId}:${msgId}`),
        content: this.content,
        ...(hunt && { population: hunt.population, genes: hunt.genes }),
        adult: who.adult === true,
        ...(who.conditions && { conditions: who.conditions }),
      });
      if ('error' in r) return { error: r.error };
      if (r.population) hunt?.save(r.population);
      this.save(playerId, r.player, now);
      this.saveWorld(r.world);
      return { player: r.player, events: r.events };
    });
  }

  /**
   * A hand-over with an NPC (deals, agreements.md §21.3): `out` leaves the bag, `inn` arrives in it (food fresh now),
   * and `also` writes the deal's side, all in one transaction. Nothing moves unless all of it fits.
   */
  exchange(
    playerId: string,
    out: readonly DealItem[],
    inn: readonly DealItem[],
    also: () => void,
  ): { player: PlayerSurvival } | { error: 'player_lacks' | 'bag_full' } {
    const now = this.clock.now();
    return this.sql.tx(() => {
      const had = this.read(playerId);
      const p = had ? tick(had.p, this.elapsed(had.at, now), now).player : newPlayer();
      let bag = p.bag;
      for (const { item, qty } of out) {
        const r = removeItem(bag, item, qty);
        if (r.removed < qty) return { error: 'player_lacks' as const };
        bag = r.inv;
      }
      const fresh = inn.map(({ item, qty }) => ({
        item,
        qty,
        ...(this.content.defs.get(item)?.food?.spoils && { madeAt: now }),
      }));
      const added = addItems(bag, fresh, this.content.defs);
      if (added.overflow.length) return { error: 'bag_full' as const };
      const player = { ...p, bag: added.inv };
      this.save(playerId, player, now);
      also();
      return { player };
    });
  }

  /** How many of each item the player carries in the bag (what they can hand over). */
  bagCounts(playerId: string): Record<string, number> {
    const out: Record<string, number> = {};
    for (const s of this.get(playerId).bag.items) out[s.item] = (out[s.item] ?? 0) + s.qty;
    return out;
  }

  /** How many of an item the player has, bag and pantry. */
  carries(playerId: string, item: string): number {
    const p = this.get(playerId);
    return countOf(p.bag, item) + countOf(p.pantry, item);
  }

  /**
   * An NPC gives the player an item, once ever (the gifts table). A full bag still takes a tool: it goes on top as an
   * extra slot rather than being lost. Returns the event, or null if it was already given.
   */
  give(npcId: string, playerId: string, item: string): SurvivalEvent | null {
    const now = this.clock.now();
    return this.sql.tx(() => {
      const done = this.sql.one(
        'SELECT 1 AS x FROM gifts WHERE npc_id = ? AND player_id = ? AND item = ?',
        npcId,
        playerId,
        item,
      );
      if (done) return null;
      const had = this.read(playerId);
      const p = had ? tick(had.p, this.elapsed(had.at, now), now).player : newPlayer();
      const stack = { item, qty: 1 };
      const { inv, overflow } = addItems(p.bag, [stack], this.content.defs);
      const bag = overflow.length ? { capacity: p.bag.capacity, items: [...p.bag.items, stack] } : inv;
      this.save(playerId, { ...p, bag }, now);
      this.sql.run(
        'INSERT INTO gifts (npc_id, player_id, item, at) VALUES (?, ?, ?, ?)',
        npcId,
        playerId,
        item,
        now,
      );
      return { kind: 'found', items: [stack] };
    });
  }

  given(npcId: string, playerId: string, item: string): boolean {
    return !!this.sql.one(
      'SELECT 1 AS x FROM gifts WHERE npc_id = ? AND player_id = ? AND item = ?',
      npcId,
      playerId,
      item,
    );
  }

  /** Whether a spot or node is full again (not picked bare): for what the player is shown. */
  ready(id: string): boolean {
    const now = this.clock.now();
    return (this.world(now).refills[id] ?? 0) <= now;
  }

  /** When each picked-bare spot or node is full again. */
  refills(): Refills {
    return this.world(this.clock.now()).refills;
  }

  /** The mushrooms' network now (src/sim/mycelium.ts). */
  mycelium(): Mycelium | undefined {
    return this.world(this.clock.now()).mycelium;
  }

  /** Changes the network (hourly season flushes, a creature fell), in one transaction. */
  updateMycelium(f: (m: Mycelium | undefined, now: number) => Mycelium | undefined): Mycelium | undefined {
    const now = this.clock.now();
    return this.sql.tx(() => {
      const w = this.world(now);
      const m = f(w.mycelium, now);
      if (m !== w.mycelium) this.saveWorld({ ...w, ...(m && { mycelium: m }) });
      return m;
    });
  }

  /** Changes what the player knows about mushrooms (Hank named one), in one transaction. */
  learn(playerId: string, f: (k: FungusKnowledge | undefined) => FungusKnowledge): PlayerSurvival {
    const now = this.clock.now();
    return this.sql.tx(() => {
      const had = this.read(playerId);
      const p = had ? tick(had.p, this.elapsed(had.at, now), now).player : newPlayer();
      const player = { ...p, fungi: f(p.fungi) };
      this.save(playerId, player, now);
      return player;
    });
  }

  private world(now: number): WorldSurvival {
    const r = this.sql.one<{ state: string }>('SELECT state FROM survival_world WHERE id = 1');
    return r ? (JSON.parse(r.state) as WorldSurvival) : newWorld(now);
  }

  private saveWorld(w: WorldSurvival): void {
    this.sql.run(
      `INSERT INTO survival_world (id, state, version) VALUES (1, ?, ?)
       ON CONFLICT (id) DO UPDATE SET state = excluded.state, version = excluded.version`,
      JSON.stringify(w),
      SURVIVAL_VERSION,
    );
  }
}
