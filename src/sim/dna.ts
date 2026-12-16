// Creature DNA (survival.md §16.4; Azia 2026-12-15): every creature is an individual with a few genes on top of its
// species genome. Babies take each gene from one parent or a blend and mutate a little; predators and hunters catch
// the more visible and bigger ones more often, so species drift the way they're pushed, and a species that has
// drifted far enough becomes a named variety through the variant flow in population.ts (same tier caps).
//
// Pure and deterministic: the DNA has its own seeded random stream kept in the state, so the count model's draws
// (population.ts) are unchanged. Gene ids, ranges and quirk rates are data: content/rules/genes.json (visuals'),
// parsed by parseGeneRules; src/creatures/schema.js expressGenes() turns an individual into its look.
import { z } from 'zod';
import { createRng, type Rng, type RngState } from './rng.ts';

// ---- Rules (content/rules/genes.json) ----

const QuirkRule = z.object({
  /** Chance a newborn gets it fresh (congenital quirks). */
  newPerBirth: z.number().min(0).max(1).default(0),
  /** Chance it passes to a child when a parent has it. */
  inherit: z.number().min(0).max(1).default(0),
  /** Acquired in life (e.g. surviving an attack), never inherited. */
  acquired: z.boolean().default(false),
});
export const GeneRules = z.object({
  genes: z
    .array(z.object({ id: z.string().regex(/^[a-zA-Z]+$/), range: z.number().positive() }).loose())
    .min(1)
    .max(16),
  quirks: z.object({ missing: QuirkRule, damaged: QuirkRule, oddEye: QuirkRule }).loose(),
  defaultAllowedQuirks: z.array(z.enum(['missing', 'damaged', 'oddEye'])),
});
export type GeneRules = z.infer<typeof GeneRules>;
export const parseGeneRules = (data: unknown): GeneRules => GeneRules.parse(data);

/** The genes the sim selects on; the rest drift neutrally. Must exist in the rules. */
const SELECTED = ['light', 'contrast', 'size'] as const;

/** Sim tunables for breeding and selection. */
export const DNA = {
  geneMax: 100,
  /** Founders: genes drawn around 0 (triangular, ±foundSpread). */
  foundSpread: 50,
  /** Chance a gene is the parents' average instead of one parent's. */
  blend: 0.3,
  mutationChance: 0.05,
  mutationMax: 10,
  /** Visibility = 1 + light·w + contrast·w (genes as −1…1), at least visibilityMin. */
  visibility: { light: 0.8, contrast: 0.6, min: 0.2 },
  /** Hunters notice bigger creatures more. */
  hunterSize: 1.5,
  /** Non-predation deaths: bigger ones starve first; a weak pull back to the species norm. */
  deathSize: 0.5,
  deathStabilise: 0.1,
  /** Generations: this share of each species dies and is replaced by births per day, besides predation. */
  turnoverPerDay: 0.02,
  /** Below its minimum viable size, this share of births are migrants with fresh genes (keeps diversity). */
  migrantShare: 0.5,
  /** A predator's catch leaves a survivor with a damaged part this often (per catch). */
  escapeDamage: 0.3,
  /** A hunt leaves another creature damaged (a missed strike) this often (per kill). */
  missDamage: 0.1,
  /** Drift → variety: a gene's mean this far from the species norm, held this many daily snapshots. */
  driftThreshold: 25,
  driftDays: 14,
  /** Pool history: daily for this many days, then weekly up to weeklyMax entries. */
  dailyKeep: 60,
  weeklyMax: 104,
} as const;

// ---- State ----

export interface Quirks {
  /** Index + 1 of a missing non-eye part (congenital). */
  missing?: number;
  /** Index + 1 of a damaged non-eye part (acquired, never inherited). */
  damaged?: number;
  /** An odd eye, −100…100 (congenital). */
  oddEye?: number;
}
export interface Individual {
  id: number;
  /** For anything purely cosmetic the client wants per individual. */
  seed: number;
  /** Day number it was born (founders: the day DNA started). */
  born: number;
  /** Genes in rules order, −100…100. */
  g: number[];
  q?: Quirks;
}
export interface PoolSnapshot {
  day: number;
  n: number;
  mean: number[];
  sd: number[];
}
export interface DnaState {
  rng: RngState;
  nextId: number;
  lastDay: number;
  individuals: Record<string, Individual[]>;
  pool: Record<string, PoolSnapshot[]>;
  /** Fractional deaths carried between steps, per species: predation and ordinary turnover. */
  acc: Record<string, { pred: number; turn: number }>;
}
/** What the sim knows about a species' body, for quirks: part types in genome order; what it forbids. */
export interface SpeciesDna {
  parts?: string[];
  forbid?: string[];
}

const DAY = 86_400_000;
const clampGene = (x: number): number => Math.max(-DNA.geneMax, Math.min(DNA.geneMax, Math.round(x)));
const geneIndex = (rules: GeneRules, id: string): number => rules.genes.findIndex((g) => g.id === id);
const gv = (ind: Individual, i: number): number => (i < 0 ? 0 : (ind.g[i] ?? 0) / DNA.geneMax);

export function createDna(seed: string, now: number): DnaState {
  return {
    rng: createRng(`dna:${seed}`).state(),
    nextId: 1,
    lastDay: Math.floor(now / DAY),
    individuals: {},
    pool: {},
    acc: {},
  };
}

// ---- Traits ----

/** How easy it is to spot: lighter and higher-contrast creatures show up in the dark hollow. */
export function visibility(ind: Individual, rules: GeneRules): number {
  const v = DNA.visibility;
  const x =
    1 + v.light * gv(ind, geneIndex(rules, 'light')) + v.contrast * gv(ind, geneIndex(rules, 'contrast'));
  return Math.max(v.min, x);
}

/** Meat compared with a creature of exactly the species size: scales with volume. */
export function meatFactor(ind: Individual, rules: GeneRules): number {
  const i = geneIndex(rules, 'size');
  const range = rules.genes[i]?.range ?? 0;
  return (1 + range * gv(ind, i)) ** 3;
}

const hunterWeight = (ind: Individual, rules: GeneRules): number =>
  visibility(ind, rules) * (1 + DNA.hunterSize * gv(ind, geneIndex(rules, 'size')));

const otherDeathWeight = (ind: Individual, rules: GeneRules): number =>
  1 +
  DNA.deathSize * Math.max(0, gv(ind, geneIndex(rules, 'size'))) +
  DNA.deathStabilise * ind.g.reduce((s, x) => s + (x / DNA.geneMax) ** 2, 0);

// ---- Quirks ----

const allowed = (rules: GeneRules, sp: SpeciesDna, kind: keyof Quirks): boolean =>
  rules.defaultAllowedQuirks.includes(kind) && !(sp.forbid ?? []).includes(kind);
/** Non-eye part slots (index + 1): eyes never go missing or get damaged. */
const bodyParts = (sp: SpeciesDna): number[] =>
  (sp.parts ?? []).flatMap((t, i) => (t.startsWith('eye.') ? [] : [i + 1]));

function congenital(rules: GeneRules, sp: SpeciesDna, r: Rng, a?: Quirks, b?: Quirks): Quirks | undefined {
  const q: Quirks = {};
  const parts = bodyParts(sp);
  if (allowed(rules, sp, 'missing') && parts.length) {
    const from = [a?.missing, b?.missing].filter((x): x is number => x !== undefined && parts.includes(x));
    if (from.length && r.next() < rules.quirks.missing.inherit) q.missing = r.pick(from);
    else if (r.next() < rules.quirks.missing.newPerBirth) q.missing = r.pick(parts);
  }
  if (allowed(rules, sp, 'oddEye')) {
    const from = [a?.oddEye, b?.oddEye].filter((x): x is number => x !== undefined);
    if (from.length && r.next() < rules.quirks.oddEye.inherit) q.oddEye = r.pick(from);
    else if (r.next() < rules.quirks.oddEye.newPerBirth) q.oddEye = clampGene(r.next() * 200 - 100) || 1;
  }
  return Object.keys(q).length ? q : undefined;
}

function damage(rules: GeneRules, sp: SpeciesDna, r: Rng, ind: Individual): void {
  const parts = bodyParts(sp);
  if (!allowed(rules, sp, 'damaged') || !parts.length) return;
  ind.q = { ...ind.q, damaged: r.pick(parts) };
}

// ---- Birth and death ----

function founder(d: DnaState, rules: GeneRules, sp: SpeciesDna, r: Rng, day: number): Individual {
  const g = rules.genes.map(() => clampGene((r.next() + r.next() - 1) * DNA.foundSpread));
  const q = congenital(rules, sp, r);
  return { id: d.nextId++, seed: r.int(2 ** 31), born: day, g, ...(q && { q }) };
}

/** A child of two parents: each gene from one or a blend, then a small mutation chance. */
export function breed(
  rules: GeneRules,
  sp: SpeciesDna,
  r: Rng,
  a: Individual,
  b: Individual,
): Omit<Individual, 'id' | 'born'> {
  const g = rules.genes.map((_, i) => {
    const x = a.g[i] ?? 0;
    const y = b.g[i] ?? 0;
    let v = r.next() < DNA.blend ? (x + y) / 2 : r.next() < 0.5 ? x : y;
    if (r.next() < DNA.mutationChance) v += (r.next() * 2 - 1) * DNA.mutationMax;
    return clampGene(v);
  });
  const q = congenital(rules, sp, r, a.q, b.q);
  return { seed: r.int(2 ** 31), g, ...(q && { q }) };
}

/** Remove one individual, chosen with probability proportional to weight. */
function removeWeighted(list: Individual[], w: (i: Individual) => number, r: Rng): Individual | undefined {
  if (!list.length) return undefined;
  const ws = list.map(w);
  let x = r.next() * ws.reduce((s, v) => s + v, 0);
  let k = 0;
  while (k < list.length - 1 && (x -= ws[k] ?? 0) >= 0) k++;
  return list.splice(k, 1)[0];
}

/**
 * One species after a sim step. Predators' catches and ordinary turnover kill individuals (the visible ones and the
 * big or odd ones, respectively); births from two parents then refill to the whole-animal count; any further drop
 * in the count is ordinary deaths. So selection works at a steady population too, not only while it falls.
 */
function syncSpecies(
  d: DnaState,
  rules: GeneRules,
  id: string,
  sp: SpeciesDna & { minViable: number },
  count: number,
  predated: number,
  days: number,
  r: Rng,
): void {
  const list = (d.individuals[id] ??= []);
  const want = Math.max(0, Math.floor(count + 1e-9));
  if (list.length === 0) {
    for (let i = 0; i < want; i++) list.push(founder(d, rules, sp, r, d.lastDay));
    return;
  }
  const acc = (d.acc[id] ??= { pred: 0, turn: 0 });
  acc.pred = Math.min(acc.pred + predated, list.length);
  acc.turn += list.length * DNA.turnoverPerDay * days;
  for (; acc.pred >= 1 && list.length > 1; acc.pred--) {
    removeWeighted(list, (i) => visibility(i, rules), r);
    if (r.next() < DNA.escapeDamage) damage(rules, sp, r, r.pick(list));
  }
  for (; acc.turn >= 1 && list.length > 1; acc.turn--)
    removeWeighted(list, (i) => otherDeathWeight(i, rules), r);
  while (list.length > want) removeWeighted(list, (i) => otherDeathWeight(i, rules), r);
  while (list.length < want) {
    // A crashed population would otherwise descend from a handful of animals; migrants keep it varied.
    if (list.length < Math.max(4, sp.minViable) && r.next() < DNA.migrantShare) {
      list.push(founder(d, rules, sp, r, d.lastDay));
      continue;
    }
    const a = r.pick(list);
    const b = list.length > 1 ? r.pick(list) : a;
    list.push({ id: d.nextId++, born: d.lastDay, ...breed(rules, sp, r, a, b) });
  }
}

/** The gene pool of one species: count, mean and spread per gene. */
export function poolOf(list: Individual[], genes: number): PoolSnapshot {
  const n = list.length;
  const mean = Array.from({ length: genes }, (_, i) =>
    n ? list.reduce((s, x) => s + (x.g[i] ?? 0), 0) / n : 0,
  );
  const sd = mean.map((m, i) =>
    n ? Math.sqrt(list.reduce((s, x) => s + ((x.g[i] ?? 0) - m) ** 2, 0) / n) : 0,
  );
  return {
    day: 0,
    n,
    mean: mean.map((v) => Math.round(v * 10) / 10),
    sd: sd.map((v) => Math.round(v * 10) / 10),
  };
}

function snapshot(d: DnaState, rules: GeneRules, day: number): void {
  for (const [id, list] of Object.entries(d.individuals)) {
    const hist = (d.pool[id] ??= []);
    hist.push({ ...poolOf(list, rules.genes.length), day });
    // Keep daily entries for dailyKeep days; older ones thin to one a week, capped.
    const old = hist.filter((h) => h.day <= day - DNA.dailyKeep && h.day % 7 === 0).slice(-DNA.weeklyMax);
    d.pool[id] = [...old, ...hist.filter((h) => h.day > day - DNA.dailyKeep)];
  }
}

/**
 * Bring the individuals in line with the counts after a sim step (population.ts calls this).
 * `predated`: animals each species lost to predators in that step.
 */
export function syncDna(
  d: DnaState,
  rules: GeneRules,
  species: Record<string, { count: number; def: { dna?: SpeciesDna; population?: { minViable: number } } }>,
  predated: Record<string, number>,
  now: number,
  dtMs: number,
): void {
  const r = createRng(d.rng);
  for (const id of Object.keys(species).sort()) {
    const s = species[id];
    if (s)
      syncSpecies(
        d,
        rules,
        id,
        { ...s.def.dna, minViable: s.def.population?.minViable ?? 0 },
        s.count,
        predated[id] ?? 0,
        dtMs / DAY,
        r,
      );
  }
  // Species gone from the sim lose their individuals (their pool history stays, for the admin view).
  const alive = <T>(rec: Record<string, T>) =>
    Object.fromEntries(Object.entries(rec).filter(([id]) => species[id]));
  d.individuals = alive(d.individuals);
  d.acc = alive(d.acc);
  const day = Math.floor(now / DAY);
  while (d.lastDay < day) snapshot(d, rules, ++d.lastDay);
  d.rng = r.state();
}

// ---- Hunting ----

export interface Taken {
  id: number;
  meat: number;
  g: number[];
  q?: Quirks;
}

/** Hunters take n creatures, finding the visible and the big ones first. A missed strike can damage another. */
export function huntIndividuals(
  d: DnaState,
  rules: GeneRules,
  speciesId: string,
  sp: SpeciesDna,
  n: number,
): Taken[] {
  const list = d.individuals[speciesId];
  if (!list) return [];
  const r = createRng(d.rng);
  const out: Taken[] = [];
  for (let k = 0; k < n && list.length; k++) {
    const ind = removeWeighted(list, (i) => hunterWeight(i, rules), r);
    if (!ind) break;
    out.push({ id: ind.id, meat: meatFactor(ind, rules), g: ind.g, ...(ind.q && { q: ind.q }) });
    if (list.length && r.next() < DNA.missDamage) damage(rules, sp, r, r.pick(list));
  }
  d.rng = r.state();
  return out;
}

/** A player targets one creature (the client shows individuals). */
export function huntOne(
  d: DnaState,
  rules: GeneRules,
  speciesId: string,
  individualId: number,
): Taken | undefined {
  const list = d.individuals[speciesId];
  const k = list?.findIndex((i) => i.id === individualId) ?? -1;
  if (!list || k < 0) return undefined;
  const [ind] = list.splice(k, 1);
  return ind && { id: ind.id, meat: meatFactor(ind, rules), g: ind.g, ...(ind.q && { q: ind.q }) };
}

// ---- Drift → named variety ----

/**
 * A species whose gene pool has sat far from its norm (any gene's mean beyond driftThreshold, same side) for the
 * last driftDays daily snapshots. Returns the drifted species ids, most drifted first.
 */
export function driftedSpecies(d: DnaState): { id: string; score: number }[] {
  const out: { id: string; score: number }[] = [];
  for (const [id, hist] of Object.entries(d.pool)) {
    const recent = hist.slice(-DNA.driftDays);
    if (recent.length < DNA.driftDays) continue;
    const genes = recent[0]?.mean.length ?? 0;
    let score = 0;
    for (let i = 0; i < genes; i++) {
      const ms = recent.map((h) => h.mean[i] ?? 0);
      const held = ms.every((m) => m >= DNA.driftThreshold) || ms.every((m) => m <= -DNA.driftThreshold);
      if (held) score = Math.max(score, Math.abs(ms[ms.length - 1] ?? 0));
    }
    if (score > 0) out.push({ id, score });
  }
  return out.sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : 1));
}

/** The drift a variety carries: the gene means of the individuals that split off, by gene id. */
export type Drift = Record<string, number>;

/**
 * Split `n` individuals off a parent as a new variety: the ones furthest along the parent's drift. Their genes are
 * re-centred on their own mean (the variety's genome bakes the drift in, via expressGenes), so their individual
 * quirks stay small. The parent's remaining individuals keep their genes.
 */
export function splitVariety(
  d: DnaState,
  rules: GeneRules,
  parentId: string,
  varietyId: string,
  n: number,
): Drift {
  const list = d.individuals[parentId] ?? [];
  const pool = poolOf(list, rules.genes.length);
  const along = (ind: Individual) => ind.g.reduce((s, x, i) => s + x * (pool.mean[i] ?? 0), 0);
  const picked = [...list].sort((a, b) => along(b) - along(a) || a.id - b.id).slice(0, Math.max(0, n));
  const ids = new Set(picked.map((i) => i.id));
  d.individuals[parentId] = list.filter((i) => !ids.has(i.id));
  const mean = poolOf(picked, rules.genes.length).mean.map(Math.round);
  d.individuals[varietyId] = picked.map((i) => ({
    ...i,
    g: i.g.map((x, k) => clampGene(x - (mean[k] ?? 0))),
  }));
  d.pool = Object.fromEntries(Object.entries(d.pool).filter(([id]) => id !== varietyId));
  return Object.fromEntries(rules.genes.map((g, k) => [g.id, mean[k] ?? 0]));
}

/** Rules sanity for the selection the sim runs: the genes it selects on must exist. */
export function checkGeneRules(rules: GeneRules): string[] {
  return SELECTED.filter((id) => geneIndex(rules, id) < 0).map((id) => `gene "${id}" is missing`);
}
