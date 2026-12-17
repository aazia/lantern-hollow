// The hollow's creatures on the server (survival.md §16.4; agreed snapshot shape 2026-12-16). The population and
// every individual's DNA live in SQL (migration 17); which of them are out near players, and where they walk, is in
// memory and rebuilt after a restart. Rules are backend2's: population.ts (ecology, hunting floors), dna.ts
// (inheritance, light selection) and creatures.ts (spawning near players, wandering, fleeing).
import { CREATURES } from '../../src/sim/config.ts';
import {
  creatureId,
  creatureState,
  parseCreatureId,
  posAt,
  spawnNear,
  stepCreatures,
  type Out,
  type PlayerPos,
  type SpawnZones,
} from '../../src/sim/creatures.ts';
import type { GeneRules } from '../../src/sim/dna.ts';
import { addSpecies, createState, enableDna, step, type PopulationState } from '../../src/sim/population.ts';
import { createRng } from '../../src/sim/rng.ts';
import type { Clock } from '../../src/sim/clock.ts';
import type { CreatureFile } from '../../src/sim/species.ts';
import { speciesFromCreature } from '../../src/sim/species.ts';
import { PLANTS } from '../../src/sim/plants.ts';
import type { Sql } from '../sql.ts';
import type { ActResult, SurvivalStore } from './survival-store.ts';

/** The ecology steps once per hour of real time (catching up after gaps, §20.5). */
const ECOLOGY_EVERY_MS = 3_600_000;
/** Creatures move at most this often (ticks and player moves both ask). */
const MOVE_EVERY_MS = 1_000;
/** How close a settler must be to hunt a creature (server poses). [DEFAULT] */
export const HUNT_REACH_M = 2.5;

export type CreatureView = ReturnType<typeof creatureState>;
export type Gone = { id: string; why: 'hunted' | 'left' | 'died' };

export class Wildlife {
  private pop: PopulationState;
  private out: Out = {};
  private lastMove = 0;
  /** Which creatures each player has been sent DNA for (first sight only). */
  private seen = new Map<string, Set<string>>();

  constructor(
    private readonly sql: Sql,
    private readonly clock: Clock,
    private readonly files: readonly CreatureFile[],
    private readonly huntable: ReadonlySet<string>,
    private readonly genes: GeneRules,
    readonly zones: SpawnZones,
    private readonly log: (e: Record<string, unknown>) => void,
  ) {
    this.pop = this.load();
  }

  /** The saved population, or a new one: every species from its file, DNA on, founders born. */
  private load(): PopulationState {
    const row = this.sql.one<{ state: string }>('SELECT state FROM population WHERE id = 1');
    if (row) return JSON.parse(row.state) as PopulationState;
    const now = this.clock.now();
    let s = createState(now, PLANTS()); // backend2's content/rules/plants.json
    for (const f of this.files) s = addSpecies(s, speciesFromCreature(f, this.huntable.has(f.id)), now);
    s = enableDna(s, 'hollow');
    s = step(s, 1, createRng(`population:${now}`), { genes: this.genes });
    this.save(s);
    this.log({ ev: 'population_created', species: Object.keys(s.species).length });
    return s;
  }

  private save(s: PopulationState): void {
    this.pop = s;
    this.sql.run(
      `INSERT INTO population (id, state, version, updated_at) VALUES (1, ?, 1, ?)
       ON CONFLICT (id) DO UPDATE SET state = excluded.state, version = population.version + 1,
         updated_at = excluded.updated_at`,
      JSON.stringify(s),
      this.clock.now(),
    );
  }

  get population(): PopulationState {
    return this.pop;
  }

  /** The hourly ecology: births, deaths, predators, food, drift. True when it ran. */
  ecology(): boolean {
    const now = this.clock.now();
    const dt = now - this.pop.now;
    if (dt < ECOLOGY_EVERY_MS) return false;
    this.save(step(this.pop, dt, createRng(`population:${now}`), { genes: this.genes }));
    return true;
  }

  /**
   * Bring creatures out near these players and move them (flee, wander, graze, sleep). At most once a second unless
   * forced. Returns what changed, or null when it didn't run.
   */
  move(players: readonly PlayerPos[], force = false): { changed: string[]; gone: Gone[] } | null {
    const now = this.clock.now();
    if (!force && now - this.lastMove < MOVE_EVERY_MS) return null;
    this.lastMove = now;
    const rng = createRng(`creatures:${now}`);
    const s = spawnNear(this.pop, this.zones, players, this.out, now, rng);
    const m = stepCreatures(this.pop, s.out, players, this.zones, now, rng);
    this.out = m.out;
    return { changed: [...new Set([...s.added, ...m.changed])], gone: s.gone };
  }

  /** The creatures out within this player's interest radius, with DNA the first time they see each one. */
  near(playerId: string, at: { x: number; z: number }, only?: readonly string[]): CreatureView[] {
    const now = this.clock.now();
    const seen = this.seen.get(playerId) ?? new Set<string>();
    this.seen.set(playerId, seen);
    const ids = only ?? Object.keys(this.out);
    const views: CreatureView[] = [];
    for (const id of ids) {
      const c = this.out[id];
      if (!c) continue;
      const p = posAt(c.motion, now);
      if (Math.hypot(p.x - at.x, p.z - at.z) > CREATURES.interestRadiusM) continue;
      views.push(creatureState(this.pop, id, c, !seen.has(id)));
      seen.add(id);
    }
    return views;
  }

  /** A player left: next time they come, they get DNA again. */
  forget(playerId: string): void {
    this.seen.delete(playerId);
  }

  /**
   * Hunt one creature (survival.md §16.4): it must be out and within reach. The rules (knife, floors, which
   * individual, meat by size, the DNA selection) are backend2's; the population is saved in the hunt's own
   * transaction. On success the creature is gone for everyone.
   */
  hunt(
    playerId: string,
    msgId: string,
    creature: string,
    at: { x: number; z: number },
    survival: SurvivalStore,
  ): { result: ActResult; gone?: Gone } {
    const id = parseCreatureId(creature);
    const c = id && this.out[creatureId(id.species, id.ind)];
    if (!id || !c) return { result: { error: 'it got away' } };
    const p = posAt(c.motion, this.clock.now());
    if (Math.hypot(p.x - at.x, p.z - at.z) > HUNT_REACH_M) return { result: { error: 'too far' } };
    const result = survival.act(
      playerId,
      msgId,
      { type: 'hunt', species: id.species, individualId: id.ind },
      { population: this.pop, genes: this.genes, save: (s) => this.save(s) },
    );
    if ('error' in result) return { result };
    const key = creatureId(id.species, id.ind);
    this.out = Object.fromEntries(Object.entries(this.out).filter(([k]) => k !== key));
    for (const s of this.seen.values()) s.delete(key);
    this.log({ ev: 'hunted', player: playerId, species: id.species });
    return { result, gone: { id: key, why: 'hunted' } };
  }

  /** Is there something to hunt this close? (the first session's tracking). */
  anyHuntableNear(at: { x: number; z: number }, m: number): boolean {
    const now = this.clock.now();
    return Object.entries(this.out).some(([key, c]) => {
      if (!this.huntable.has(parseCreatureId(key)?.species ?? '')) return false;
      const p = posAt(c.motion, now);
      return Math.hypot(p.x - at.x, p.z - at.z) <= m;
    });
  }

  /** How many are out now (tests, admin). */
  outCount(): number {
    return Object.keys(this.out).length;
  }
}
