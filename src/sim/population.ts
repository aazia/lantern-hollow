// Creature populations and the food web (survival.md §16.4, living-npcs.md §14.13).
//
// Pure and deterministic, for the sim island (src/sim/):
// - no Date.now() and no Math.random(): time comes in as arguments (ms), randomness from an
//   injected seeded RNG ({ next(), int(n), pick(arr) }, e.g. createRng in src/sim/rng.ts);
// - state is plain JSON, so the Town Durable Object can store it and the fast-forward
//   simulator can replay it;
// - every function returns a new state and never mutates its input.
// Species are data: any id can be added at runtime (new species from §14.13 manifestations,
// ecosystem variants), with no code change. All cap rules live in RULES below.
//
// Variant tiers (§14.13): how bold and how frequent variants are comes from content/rules/ecosystem.json, per
// tier. The caller picks the tier with tierFor(townAwakening(npcAwareness, playerAwareness)).tier
// (src/creatures/ecosystem.js): the town's awakening alone, never the passing of time. Tier 0 is the default.
//
// Creature DNA (src/sim/dna.ts): when the state has `dna` and the caller passes the gene rules (`{ genes }`), every
// animal is also an individual with genes; without them, nothing here changes (same draws, same output).
//
// Written with erasable TypeScript only (types, no enums or namespaces), so Node runs it
// directly today and the strict tsconfig on the server branch accepts it unchanged.

import { z } from 'zod';
import ecosystem from '../../content/rules/ecosystem.json' with { type: 'json' };
import {
  createDna,
  driftedSpecies,
  huntIndividuals,
  huntOne,
  poolOf,
  splitVariety,
  syncDna,
  type DnaState,
  type Drift,
  type GeneRules,
  type SpeciesDna,
  type Taken,
} from './dna.ts';
import { sanitizeForms } from './dnaForms.ts';

export interface Rng {
  next(): number; // [0, 1)
  int(n: number): number; // 0..n-1
  pick<T>(arr: readonly T[]): T;
}

export type Role = 'grazer' | 'predator' | 'scavenger' | 'pollinator' | 'decomposer' | 'symbiont';

export interface SpeciesDef {
  id: string;
  role: Role;
  /** What it eats: plant types as "plant:<type>", other species by id. */
  diet: string[];
  population: {
    start: number;
    /** Intrinsic growth per real day (0.05 = 5% a day when food is plentiful). */
    growth: number;
    /** Carrying capacity before food limits. */
    cap: number;
    /** Below this, the population is fragile (and food sources get a recovery floor). */
    minViable: number;
  };
  /** Players depend on it for food: it never goes extinct (§16.10, §14.13 safety). */
  foodSource?: boolean;
  /** Protected outside its hunting season; in season the town shares a cap (§16.4). */
  season?: { startDay: number; endDay: number; townCap: number };
  /** Ecosystem variants only: where it came from, its look seed, its tier, and a second parent (hybrids). */
  parent?: string;
  seed?: number;
  tier?: number;
  mate?: string;
  /** For creature DNA: its parts in genome order (for quirks) and quirks it forbids. */
  dna?: SpeciesDna;
  /** A variety made by drift: the gene means its look bakes in (expressGenes in src/creatures/schema.js). */
  drift?: Drift;
}

export interface SpeciesState {
  def: SpeciesDef;
  count: number;
  addedAt: number;
  takenThisSeason: number;
  seasonKey: number;
}

export interface PlantState {
  biomass: number;
  cap: number;
  /** Regrowth per real day toward cap (plants regrow every day, §16.4). */
  regrow: number;
}

export interface LogEntry {
  at: number;
  kind: 'added' | 'variant' | 'extinct' | 'recovered' | 'taken' | 'refused';
  id: string;
  note?: string;
  /** Variant entries: the tier it was made at. */
  tier?: number;
}

export interface PopulationState {
  now: number;
  species: Record<string, SpeciesState>;
  plants: Record<string, PlantState>;
  /** ms timestamps of variants created, for the weekly cap. */
  variantTimes: number[];
  log: LogEntry[];
  /** Individuals and gene pools (src/sim/dna.ts); absent until enableDna. */
  dna?: DnaState;
}

/** Gene rules from content/rules/genes.json (parseGeneRules in src/sim/dna.ts). */
export interface DnaOpts {
  genes?: GeneRules;
}

/** Every cap and constant of the model (data, not caller code). */
export const RULES = {
  dayMs: 86_400_000,
  /** Sub-step length for integration, so results don't depend on how often step() runs. */
  maxStepMs: 3_600_000,
  /** Performance budget: total creatures alive in the town at once. */
  maxTotalCreatures: 2000,
  /** Species with their own entry (presets + variants + manifested). */
  maxSpecies: 64,
  /** Hard ceiling on any one species' cap, whatever its data says (spread cap, §14.13). */
  maxSpeciesCap: 400,
  /** Biomass one animal eats per day, by role. */
  appetite: {
    grazer: 1,
    predator: 0.8,
    scavenger: 0.4,
    pollinator: 0.15,
    decomposer: 0.3,
    symbiont: 0.1,
  } as Record<Role, number>,
  /** Prey a predator eats per day when prey is plentiful (a full belly): its catch is shared across all its prey
   *  (multi-prey Holling type II), so two prey species don't each feed it a full meal. */
  catchRate: 0.4,
  /** Catchable prey (all its prey together) at which a predator gets half its fill. */
  halfSaturation: 25,
  /** A starving population shrinks this fast per day. */
  starveRate: 0.35,
  /** Recovery floor for food sources: migrants trickle back in to this many. */
  foodFloor: 4,
  migrantsPerDay: 0.5,
  /** Hard ceilings under the variant tiers' data (equal to CEILINGS in src/creatures/ecosystem.js; a test checks). */
  maxVariantsPerWeek: 10,
  maxVariantChancePerDay: 0.5,
  maxHybrid: 1,
  /** Share of the parent population that becomes the variant. */
  variantShare: 0.15,
  /** Keep the log bounded. */
  maxLog: 500,
} as const;

const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));

/** What the sim reads from each variant tier; the rest of the tier is the variant maker's. */
const TierRow = z.object({
  tier: z.number().int().nonnegative(),
  perWeek: z.number().int().nonnegative(),
  chancePerDay: z.number().min(0).max(1),
  hybrid: z.number().min(0).max(1),
});
export type VariantTier = z.infer<typeof TierRow>;

/** Parse the variant tiers out of the ecosystem rules (throws if the shape is wrong or tiers are out of order). */
export function parseVariantTiers(rules: unknown): VariantTier[] {
  const tiers = z.object({ variantTiers: z.object({ tiers: z.array(TierRow).min(1) }) }).parse(rules)
    .variantTiers.tiers;
  tiers.forEach((t, i) => {
    if (t.tier !== i) throw new Error(`variant tier ${i} is numbered ${t.tier}`);
  });
  return tiers.map((t) => ({
    tier: t.tier,
    perWeek: Math.min(t.perWeek, RULES.maxVariantsPerWeek),
    chancePerDay: Math.min(t.chancePerDay, RULES.maxVariantChancePerDay),
    hybrid: Math.min(t.hybrid, RULES.maxHybrid),
  }));
}

const VARIANT_TIERS = parseVariantTiers(ecosystem);

/** A tier's caps by number, clamped to the tiers that exist (like tier() in src/creatures/ecosystem.js). */
export function variantTier(n = 0): VariantTier {
  const t = VARIANT_TIERS[clamp(Math.floor(Number.isFinite(n) ? n : 0), 0, VARIANT_TIERS.length - 1)];
  if (!t) throw new Error('no variant tiers'); // unreachable: parseVariantTiers needs at least one
  return t;
}

const variantsThisWeek = (s: PopulationState, now: number): number =>
  s.variantTimes.filter((t) => now - t < 7 * RULES.dayMs).length;
const clone = (s: PopulationState): PopulationState => JSON.parse(JSON.stringify(s)) as PopulationState;

function pushLog(s: PopulationState, e: LogEntry): void {
  s.log.push(e);
  if (s.log.length > RULES.maxLog) s.log.splice(0, s.log.length - RULES.maxLog);
}

export function createState(now: number, plants: Record<string, PlantState> = {}): PopulationState {
  return {
    now,
    species: {},
    plants: JSON.parse(JSON.stringify(plants)) as Record<string, PlantState>,
    variantTimes: [],
    log: [],
  };
}

const totalCount = (s: PopulationState): number =>
  Object.values(s.species).reduce((n, sp) => n + sp.count, 0);

/** Clamp a definition to the rules, so data (or a manifestation) can't break the sim. */
export function sanitize(def: SpeciesDef): SpeciesDef {
  const cap = clamp(Math.round(def.population.cap), 1, RULES.maxSpeciesCap);
  return {
    ...def,
    id: String(def.id).slice(0, 64),
    diet: def.diet.slice(0, 12).map(String),
    ...(def.dna && {
      dna: {
        ...(def.dna.parts && { parts: def.dna.parts.slice(0, 12).map(String) }),
        ...(def.dna.forbid && { forbid: def.dna.forbid.slice(0, 8).map(String) }),
        ...(def.dna.forms && { forms: sanitizeForms(def.dna.forms) }),
        ...(def.dna.forbidForms && { forbidForms: def.dna.forbidForms.slice(0, 12).map(String) }),
      },
    }),
    ...(def.tier !== undefined && { tier: variantTier(def.tier).tier }),
    ...(def.mate !== undefined && { mate: String(def.mate).slice(0, 64) }),
    population: {
      cap,
      start: clamp(Math.round(def.population.start), 0, cap),
      growth: clamp(def.population.growth, 0, 0.5),
      minViable: clamp(Math.round(def.population.minViable), 0, cap),
    },
  };
}

/** Add a species (preset, variant or manifested) at runtime. Unknown ids are fine; a
 * duplicate id, or one past the species or creature budget, is refused (logged). */
export function addSpecies(
  state: PopulationState,
  def: SpeciesDef,
  now: number = state.now,
  count?: number,
): PopulationState {
  const s = clone(state);
  const d = sanitize(def);
  if (s.species[d.id]) {
    pushLog(s, { at: now, kind: 'refused', id: d.id, note: 'id already exists' });
    return s;
  }
  if (Object.keys(s.species).length >= RULES.maxSpecies) {
    pushLog(s, { at: now, kind: 'refused', id: d.id, note: 'species budget full' });
    return s;
  }
  const room = Math.max(0, RULES.maxTotalCreatures - totalCount(s));
  const n = Math.min(count ?? d.population.start, d.population.cap, room);
  s.species[d.id] = { def: d, count: n, addedAt: now, takenThisSeason: 0, seasonKey: -1 };
  pushLog(s, {
    at: now,
    kind: d.parent ? 'variant' : 'added',
    id: d.id,
    note: d.parent ? `from ${d.parent}` : undefined,
    ...(d.parent && d.tier !== undefined && { tier: d.tier }),
  });
  return s;
}

/** Prey that can be caught: below its minViable a species hides (a refuge), so predators never take it lower. */
const catchable = (s: PopulationState, id: string): number => {
  const sp = s.species[id];
  return sp ? Math.max(0, sp.count - sp.def.population.minViable) : 0;
};

/** How full a predator gets from its animal prey (0..1): Holling type II over all its prey together. */
function preyFill(s: PopulationState, sp: SpeciesState): number {
  const n = sp.def.diet.filter((d) => !d.startsWith('plant:')).reduce((a, id) => a + catchable(s, id), 0);
  return n / (n + RULES.halfSaturation);
}

/** Food available to a species right now, as a fraction of one day's need (0..1).
 * Plants: standing biomass. Animal food: how full its catch can make it, so a few prey can't feed many predators.
 * An empty diet is a fixed food supply (it eats what the model doesn't track), so it neither starves nor booms. */
function foodFraction(s: PopulationState, sp: SpeciesState): number {
  if (sp.def.diet.length === 0) return 0.75;
  const need = sp.count * RULES.appetite[sp.def.role];
  if (need <= 0) return 1;
  let have = 0;
  for (const item of sp.def.diet)
    if (item.startsWith('plant:')) have += s.plants[item.slice(6)]?.biomass ?? 0;
  return clamp(have / need + preyFill(s, sp), 0, 1);
}

function substep(s: PopulationState, ms: number, rng: Rng, predated?: Record<string, number>): void {
  const days = ms / RULES.dayMs;
  const ids = Object.keys(s.species).sort(); // stable order: deterministic
  // 1. plants regrow (logistic toward cap)
  for (const p of Object.values(s.plants))
    p.biomass += p.regrow * days * (1 - p.biomass / Math.max(p.cap, 1e-6)) * p.cap;
  // 2. measure food BEFORE anyone eats (what was there this step), then eat:
  //    grazers take biomass, predators take prey
  const fed: Record<string, number> = {};
  for (const id of ids) {
    const sp = s.species[id];
    if (sp) fed[id] = foodFraction(s, sp);
  }
  for (const id of ids) {
    const sp = s.species[id];
    if (!sp || sp.count <= 0) continue;
    const plants = sp.def.diet
      .filter((d) => d.startsWith('plant:'))
      .map((d) => s.plants[d.slice(6)])
      .filter((p): p is NonNullable<typeof p> => p !== undefined);
    const want = sp.count * RULES.appetite[sp.def.role] * days;
    for (const p of plants) p.biomass -= Math.min(p.biomass, want / plants.length);
    if (sp.def.role === 'predator') {
      // One belly: the day's catch is shared across its prey by how many of each can be caught.
      const preyIds = sp.def.diet.filter((d) => !d.startsWith('plant:') && s.species[d]);
      const avail = preyIds.map((id) => catchable(s, id));
      const total = avail.reduce((a, b) => a + b, 0);
      if (total > 0) {
        const meal = RULES.catchRate * sp.count * (total / (total + RULES.halfSaturation)) * days;
        preyIds.forEach((id, i) => {
          const prey = s.species[id];
          if (!prey) return;
          const caught = Math.min((meal * (avail[i] ?? 0)) / total, avail[i] ?? 0);
          if (predated) predated[id] = (predated[id] ?? 0) + caught;
          prey.count -= caught;
        });
      }
    }
  }
  // 3. growth or starvation, with a little noise
  for (const id of ids) {
    const sp = s.species[id];
    if (!sp) continue;
    const { growth, cap } = sp.def.population;
    const f = fed[id] ?? 0;
    const noise = 1 + (rng.next() - 0.5) * 0.1;
    // a starving population near its minimum hides and hangs on (refuge): hunger alone stops at minViable, so it
    // can rebound when food returns
    const refuge = clamp(
      (sp.count - sp.def.population.minViable) / Math.max(sp.def.population.minViable * 1.5, 1),
      0,
      1,
    );
    const rate =
      f >= 0.5 ? growth * (2 * f - 1) * (1 - sp.count / cap) : -RULES.starveRate * (1 - 2 * f) * refuge;
    sp.count = clamp(sp.count + sp.count * rate * noise * days, 0, cap);
  }
  // 4. extinction, and the recovery floor for food sources
  for (const id of ids) {
    const sp = s.species[id];
    if (!sp) continue;
    if (sp.def.foodSource && sp.count < RULES.foodFloor) {
      const before = sp.count;
      sp.count = Math.min(RULES.foodFloor, sp.count + RULES.migrantsPerDay * days);
      if (before < 1 && sp.count >= 1) pushLog(s, { at: s.now, kind: 'recovered', id });
    } else if (sp.count > 0 && sp.count < 0.5) {
      sp.count = 0;
      pushLog(s, { at: s.now, kind: 'extinct', id });
    }
  }
  // 5. the creature budget: trim the most numerous species first
  let over = totalCount(s) - RULES.maxTotalCreatures;
  const countOf = (id: string): number => s.species[id]?.count ?? 0;
  for (const id of ids.slice().sort((a, b) => countOf(b) - countOf(a))) {
    if (over <= 0) break;
    const sp = s.species[id];
    if (!sp) continue;
    const cut = Math.min(over, sp.count);
    sp.count -= cut;
    over -= cut;
  }
  s.now += ms;
}

/** Advance the world by dtMs. Integrates in sub-steps of at most RULES.maxStepMs, so a
 * week in one call and a week in 10,000 calls agree closely. */
export function step(state: PopulationState, dtMs: number, rng: Rng, opts: DnaOpts = {}): PopulationState {
  const s = clone(state);
  const dna = opts.genes && s.dna ? { d: s.dna, genes: opts.genes } : null;
  let left = Math.max(0, dtMs);
  while (left > 0) {
    const ms = Math.min(left, RULES.maxStepMs);
    const predated: Record<string, number> = {};
    substep(s, ms, rng, dna ? predated : undefined);
    if (dna) syncDna(dna.d, dna.genes, s.species, predated, s.now, ms);
    left -= ms;
  }
  return s;
}

/** Turn on creature DNA: from the next step, every animal is an individual (founders drawn around the species). */
export function enableDna(state: PopulationState, seed: string): PopulationState {
  const s = clone(state);
  s.dna ??= createDna(seed, s.now);
  return s;
}

/** A species' gene pool over time (daily, then weekly), for the admin view. */
export const genePool = (state: PopulationState, id: string) => state.dna?.pool[id] ?? [];

const dayOfYear = (now: number): number => Math.floor(now / RULES.dayMs) % 365;
const inSeason = (season: NonNullable<SpeciesDef['season']>, day: number): boolean =>
  season.startDay <= season.endDay
    ? day >= season.startDay && day <= season.endDay
    : day >= season.startDay || day <= season.endDay;

/** Hunting: take up to n animals. Protected species can only be taken in season, under the
 * town cap; a food source is never hunted below its minViable. Returns the new state and how many
 * were actually taken. */
export function take(
  state: PopulationState,
  id: string,
  n: number,
  now: number = state.now,
  opts: DnaOpts = {},
): { state: PopulationState; taken: number; reason?: string; individuals?: Taken[] } {
  const s = clone(state);
  const sp = s.species[id];
  if (!sp) return { state: s, taken: 0, reason: 'unknown species' };
  const { allowed, reason } = allowedTake(sp, n, now);
  if (reason) return { state: s, taken: 0, reason };
  sp.count -= allowed;
  sp.takenThisSeason += allowed;
  if (allowed > 0) pushLog(s, { at: now, kind: 'taken', id, note: String(allowed) });
  // With DNA, the hunters find the visible and the big ones first; each comes with its meat.
  if (opts.genes && s.dna && allowed > 0)
    return {
      state: s,
      taken: allowed,
      individuals: huntIndividuals(s.dna, opts.genes, id, sp.def.dna ?? {}, allowed),
    };
  return { state: s, taken: allowed };
}

/** A player hunts one creature they picked (DNA on): same seasons, caps and food floors as take(). */
export function takeIndividual(
  state: PopulationState,
  id: string,
  individualId: number,
  now: number,
  genes: GeneRules,
): { state: PopulationState; taken?: Taken; reason?: string } {
  const s = clone(state);
  const sp = s.species[id];
  if (!sp || !s.dna) return { state: s, reason: 'unknown species' };
  const { allowed, reason } = allowedTake(sp, 1, now);
  if (reason || allowed < 1) return { state: s, reason: reason ?? 'protected' };
  const taken = huntOne(s.dna, genes, id, individualId, sp.def.dna ?? {});
  if (!taken) return { state: s, reason: 'not here' };
  sp.count -= 1;
  sp.takenThisSeason += 1;
  pushLog(s, { at: now, kind: 'taken', id, note: '1' });
  return { state: s, taken };
}

/** How many of n may be taken now (seasons, the town's season cap, food floors). Resets the season tally. */
function allowedTake(sp: SpeciesState, n: number, now: number): { allowed: number; reason?: string } {
  let allowed = Math.max(0, Math.floor(Math.min(n, sp.count)));
  if (sp.def.season) {
    const day = dayOfYear(now);
    if (!inSeason(sp.def.season, day)) return { allowed: 0, reason: 'out of season' };
    const key = Math.floor(now / (RULES.dayMs * 365));
    if (sp.seasonKey !== key) {
      sp.seasonKey = key;
      sp.takenThisSeason = 0;
    }
    allowed = Math.min(allowed, sp.def.season.townCap - sp.takenThisSeason);
    if (allowed <= 0) return { allowed: 0, reason: 'season cap reached' };
  }
  // Hunting alone never pushes a food source into the fragile zone (PM: "hunting never wipes out a species"):
  // it stops at minViable. Predators, hunger and winters still can; then migrants refill it to the food floor.
  if (sp.def.foodSource) {
    allowed = Math.min(allowed, Math.max(0, Math.floor(sp.count - sp.def.population.minViable)));
    if (allowed <= 0 && n > 0) return { allowed: 0, reason: 'too few left to hunt' };
  }
  return { allowed };
}

export interface VariantProposal {
  parent: string;
  seed: number;
  tier: number;
  /** A second parent, for hybrids (only tiers with hybrid > 0). */
  mate?: string;
  /** DNA on: the parent has drifted; its gene means now (the variety's own, set by addVariant, may differ). */
  drift?: Drift;
}

/** The ecosystem's own variants (§16.4). Call once per sim day with the town's current tier: it may propose a
 * parent and a seed; the caller builds the look with src/creatures/variant (same seed) and then calls
 * addVariant. Respects the tier's weekly cap and daily chance. Tier 0 draws exactly what it did before tiers. */
export function proposeVariant(
  state: PopulationState,
  rng: Rng,
  now: number = state.now,
  opts: { tier?: number } & DnaOpts = {},
): VariantProposal | null {
  const t = variantTier(opts.tier);
  if (variantsThisWeek(state, now) >= t.perWeek) return null;
  if (rng.next() >= t.chancePerDay) return null;
  const parents = Object.keys(state.species)
    .sort()
    .filter((id) => {
      const sp = state.species[id];
      return sp !== undefined && sp.count >= Math.max(10, sp.def.population.minViable * 2);
    });
  if (!parents.length) return null;
  // DNA on: a species that has drifted far enough goes first (no extra draw), so drift becomes a named variety
  // through the same caps. With no drifted species the draws are exactly as before.
  const drifted =
    opts.genes && state.dna ? driftedSpecies(state.dna).find((x) => parents.includes(x.id)) : undefined;
  const out: VariantProposal = {
    parent: drifted ? drifted.id : rng.pick(parents),
    seed: rng.int(2 ** 31),
    tier: t.tier,
  };
  if (drifted && opts.genes && state.dna) {
    const mean = poolOf(state.dna.individuals[drifted.id] ?? [], opts.genes.genes.length).mean;
    out.drift = Object.fromEntries(opts.genes.genes.map((g, i) => [g.id, Math.round(mean[i] ?? 0)]));
  }
  // Extra draws only where hybrids are allowed, so lower tiers keep their exact random sequence.
  if (t.hybrid > 0 && rng.next() < t.hybrid) {
    const others = parents.filter((id) => id !== out.parent);
    if (others.length) out.mate = rng.pick(others);
  }
  return out;
}

/** Split a share of the parent off as a new variant species (cap rules inside). */
export function addVariant(
  state: PopulationState,
  parentId: string,
  variantId: string,
  now: number = state.now,
  opts: { tier?: number; seed?: number; mate?: string; drift?: boolean } & DnaOpts = {},
): PopulationState {
  const parent = state.species[parentId];
  if (!parent) return state;
  const t = variantTier(opts.tier);
  if (variantsThisWeek(state, now) >= t.perWeek) {
    const s = clone(state);
    pushLog(s, { at: now, kind: 'refused', id: variantId, note: 'weekly variant cap' });
    return s;
  }
  const share = Math.floor(parent.count * RULES.variantShare);
  const def: SpeciesDef = {
    ...parent.def,
    id: variantId,
    parent: parentId,
    tier: t.tier,
    population: { ...parent.def.population, start: share },
  };
  delete def.seed;
  delete def.mate;
  if (opts.seed !== undefined) def.seed = opts.seed;
  // A mate that isn't a species (any more) is dropped, not an error.
  if (opts.mate !== undefined && opts.mate !== parentId && state.species[opts.mate]) def.mate = opts.mate;
  const s = addSpecies(state, def, now, share);
  const added = s.species[variantId];
  const parentNow = s.species[parentId];
  if (added?.def.parent === parentId && added.addedAt === now && parentNow) {
    parentNow.count -= share;
    s.variantTimes = s.variantTimes.filter((t) => now - t < 7 * RULES.dayMs).concat(now);
    // A drift variety takes the most-drifted individuals with it and carries their gene means as its look.
    if (opts.drift && opts.genes && s.dna)
      added.def.drift = splitVariety(s.dna, opts.genes, parentId, variantId, share);
  }
  return s;
}
