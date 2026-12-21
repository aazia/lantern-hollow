// Mushrooms as data (docs/design/drafts/mushrooms.md, Azia's answers 2026-12-16). Every species is a row in
// content/rules/fungi.json plus its item in content/items.json: adding one needs no code (a test proves it).
// Pure: time, weather and whether the player is an adult are passed in.
//
// - Where and when: places, months (New York), time of day, rain flushes.
// - Who may pick: `adult` species only when the caller says the player is an adult (ctx.adult, default false).
//   Launch is 18+ (#314), so every player is an adult today; the `adult` tags and young lines stay as data in
//   case younger players are ever let in. Build no new young-only paths.
// - What you know: only Hank names a mushroom (by friendship); eating one and living gives a hunch, never the
//   name; when you die for good, the new settler keeps a faint hunch of what the old one knew.
import { z } from 'zod';
import type { ItemDef } from '../../shared/items.ts';
import { RARITIES } from '../../shared/items.ts';
import {
  CLOCK_MARKS,
  hollowTime,
  inWindow,
  localHour,
  nextMark,
  type ClockMark,
  type DayPhase,
} from './clock.ts';

const slug = z
  .string()
  .regex(/^[a-z][a-z0-9-]*$/)
  .max(48);

/** Places mushrooms grow (visuals' names for the new ones: glade-pond, dark-grove, b2-planks). */
export const FUNGUS_PLACES = [
  'riverbank',
  'reef',
  'meadow',
  'cap-litter',
  'giants',
  'logs',
  'b2-planks',
  'glade-pond',
  'dark-grove',
  'market',
] as const;
export const SUBSTRATES = ['ground', 'moss', 'wood', 'stump', 'trunk', 'stone', 'wet-stone'] as const;
/** A stretch of the day between two clock marks, [from, to), wrapping past midnight (src/sim/clock.ts). */
export const TimeWindow = z.strictObject({ from: z.enum(CLOCK_MARKS), to: z.enum(CLOCK_MARKS) });
export type TimeWindow = z.infer<typeof TimeWindow>;
const NEXT_PHASE: Record<DayPhase, ClockMark> = { dawn: 'day', day: 'dusk', dusk: 'night', night: 'dawn' };
/** `any`, a window, or one phase (short for the window from that phase to the next). */
const FungusTime = z
  .union([z.literal('any'), z.enum(['dawn', 'day', 'dusk', 'night']), TimeWindow])
  .transform((t): 'any' | TimeWindow =>
    t === 'any' ? 'any' : typeof t === 'string' ? { from: t, to: NEXT_PHASE[t] } : t,
  );

/** What a species needs besides its place and season (plan B3). */
export const FungusNeeds = z.strictObject({
  /** Only in rain (or wet ground after it), or only when it's dry. */
  weather: z.enum(['rain', 'dry']).optional(),
  /** Only where another species (showing now) grows within this many metres. */
  near: z.strictObject({ species: slug, withinM: z.number().min(2).max(80) }).optional(),
  /** Shy: it won't be picked while another settler is within this many metres of it. */
  alone: z.number().min(2).max(40).optional(),
  /** Only while a mycelium flush of its species is on. */
  flush: z.literal(true).optional(),
});
export type FungusNeeds = z.infer<typeof FungusNeeds>;

export const FungusDef = z
  .strictObject({
    id: slug,
    /** The item a pick gives. */
    item: slug,
    /** By-products a pick also gives (e.g. the weeping knob's sap). */
    also: z
      .array(z.strictObject({ item: slug, qty: z.number().int().min(1).max(20) }))
      .max(4)
      .default([]),
    /** Shown before Hank names it, lower case with the article (characters). */
    unknown: z.string().trim().min(3).max(80),
    places: z.array(z.enum(FUNGUS_PLACES)).min(1).max(6),
    substrate: z.enum(SUBSTRATES),
    rarity: z.enum(RARITIES),
    /** How many grow in one place, and how far apart (metres). */
    cluster: z.strictObject({
      min: z.number().int().min(1).max(100),
      max: z.number().int().min(1).max(100),
      spacingM: z.number().positive().max(10),
    }),
    /** New York months it shows (1–12). */
    months: z.array(z.number().int().min(1).max(12)).min(1).max(12),
    /** When it shows (Azia: widened to match drafts/mushrooms.md). */
    time: FungusTime.default('any'),
    /** When it glows, if only some of the time (jellylamp: all day, lit at night). The client gets `lit`. */
    lit: TimeWindow.optional(),
    /** Picked bare, it comes back up only when the clock reaches this mark, then stands (dusk rockets). */
    appears: z.enum(CLOCK_MARKS).optional(),
    /** Only after rain (wood species flush). */
    rainFlush: z.boolean().default(false),
    /** What else it needs before it shows or can be picked (plan B3). All of them must hold. */
    needs: FungusNeeds.optional(),
    /** How many items one pick gives. */
    pick: z.number().int().min(1).max(20).default(1),
    /** How long it stands in the ground (hours), and how long a picked spot takes to come back. */
    standsH: z
      .number()
      .positive()
      .max(24 * 120),
    regrowH: z
      .number()
      .positive()
      .max(24 * 120),
    /** `required`: no knife, no pick. `or-sting`: you can pick bare-handed, and it stings. */
    knife: z.enum(['required', 'or-sting']).optional(),
    /** The species it's easily mistaken for. */
    lookalike: slug.optional(),
    /** Hank names it once your friendship with him is at least this (0–100). */
    hank: z.strictObject({ minFriendship: z.number().min(0).max(100) }),
    /** Adults only (a tag kept as data; launch is 18+): only adults pick it, and its item can't change hands. */
    adult: z.boolean().default(false),
    /** What eating it does beyond hunger (the client and dialogue show it later). `young`: kept as data, unused. */
    effect: z.strictObject({ adult: slug.max(24), young: slug.max(24).optional() }).optional(),
  })
  .refine((d) => d.cluster.max >= d.cluster.min, 'cluster.max is below cluster.min')
  .refine((d) => new Set(d.months).size === d.months.length, 'a month is listed twice');
export type FungusDef = z.infer<typeof FungusDef>;

/** A place a species grows. Positions come from the world later (`at`, like scavenging spots). */
export const FungusSpot = z.strictObject({
  id: slug,
  species: slug,
  place: z.enum(FUNGUS_PLACES),
  /** Where it is (visuals). `world`: land, or the reef world's own frame. `y` only for spots up a trunk or on a stump
   *  (else the ground, heightAt). A spot without `at` isn't sent to clients and can't be picked; reef spots wait until
   *  the server knows who is underwater. */
  at: z
    .strictObject({
      world: z.enum(['land', 'reef']).default('land'),
      x: z.number().finite().min(-2000).max(2000),
      z: z.number().finite().min(-2000).max(2000),
      y: z.number().finite().min(-50).max(200).optional(),
    })
    .optional(),
});
export type FungusSpot = z.infer<typeof FungusSpot>;

/**
 * The mycelium (docs/design/drafts/mycelium.md): how spots link, and what travels along the links. Every number is a
 * [DEFAULT, Azia to confirm]. Rules in src/sim/mycelium.ts.
 */
const pair = z.tuple([z.string().min(1), z.string().min(1)]);
export const Network = z.strictObject({
  /** Spots of one species link to their nearest `maxLinks` neighbours within `linkM` metres. */
  linkM: z.number().positive().max(500),
  maxLinks: z.number().int().min(0).max(12),
  /** A patch picked bare: linked patches within `hops` fruit less and regrow slower for `hours`. */
  stress: z.strictObject({
    hours: z
      .number()
      .positive()
      .max(24 * 30),
    hops: z.number().int().min(0).max(4),
    /** The level passed on falls by this factor per hop (the stripped patch itself gets 1). */
    perHop: z.number().min(0).max(1),
    maxStack: z.number().positive().max(10),
    /** At full stress: regrowth takes this many times as long, and the patch holds this share of its caps. */
    regrowX: z.number().min(1).max(10),
    capsX: z.number().min(0).max(1),
  }),
  /** A fruiting wave that spreads one link every `hopH` hours, up to `maxHops`. */
  flush: z.strictObject({
    hopH: z
      .number()
      .positive()
      .max(24 * 7),
    maxHops: z.number().int().min(0).max(10),
    extraCaps: z.number().int().min(0).max(20),
    /** Regrowth in the wave takes this share of the usual time. */
    refillX: z.number().positive().max(1),
    perSpeciesMax: z.number().int().min(0).max(10),
    hollowMax: z.number().int().min(0).max(50),
    /** The first days of a species' season can start one (once a season). */
    seasonDays: z.number().int().min(0).max(31),
    /** A creature that falls within this many metres of a patch can start one. */
    deathM: z.number().min(0).max(200),
    /** After a flush of a species starts, no other for it for this long. */
    cooldownH: z
      .number()
      .min(0)
      .max(24 * 60),
  }),
  /** Hand fixes where the ground says otherwise (across the river): spot id pairs. */
  links: z
    .strictObject({ add: z.array(pair).max(500).default([]), cut: z.array(pair).max(500).default([]) })
    .optional(),
});
export type Network = z.infer<typeof Network>;

/** Used when a file has no `network` (tests, old fixtures). */
export const DEFAULT_NETWORK: Network = {
  linkM: 35,
  maxLinks: 4,
  stress: { hours: 48, hops: 2, perHop: 0.5, maxStack: 3, regrowX: 2, capsX: 0.5 },
  flush: {
    hopH: 12,
    maxHops: 4,
    extraCaps: 2,
    refillX: 0.25,
    perSpeciesMax: 1,
    hollowMax: 4,
    seasonDays: 3,
    deathM: 15,
    cooldownH: 72,
  },
};

export const FungiFile = z.strictObject({
  $comment: z.string().optional(),
  network: Network.optional(),
  species: z.array(FungusDef).max(200),
  spots: z.array(FungusSpot).max(1000).default([]),
});

export interface Fungi {
  species: ReadonlyMap<string, FungusDef>;
  /** Species by the item a pick gives (to know what was eaten). */
  byItem: ReadonlyMap<string, FungusDef>;
  spots: readonly FungusSpot[];
  network: Network;
  /** The mycelium: each spot's linked spots (same species, placed on land), nearest first. Built at load. */
  links: ReadonlyMap<string, readonly string[]>;
}

export const noFungi = (): Fungi => ({
  species: new Map(),
  byItem: new Map(),
  spots: [],
  network: DEFAULT_NETWORK,
  links: new Map(),
});

/**
 * content/rules/fungi.json, cross-checked against the items: every item exists; a species' main item is food, or
 * a non-food it's fine to carry; lookalikes and spot species exist; spots grow where their species does; an adult
 * species' items can't change hands (so they never reach a young player).
 */
export function parseFungi(
  raw: unknown,
  defs: ReadonlyMap<string, ItemDef>,
): { fungi?: Fungi; errors: string[] } {
  const r = FungiFile.safeParse(raw);
  if (!r.success)
    return { errors: r.error.issues.map((x) => `fungi: ${x.path.join('.') || '(file)'}: ${x.message}`) };
  const errors: string[] = [];
  const species = new Map<string, FungusDef>();
  const byItem = new Map<string, FungusDef>();
  for (const f of r.data.species) {
    if (species.has(f.id)) errors.push(`fungus ${f.id}: id used twice`);
    species.set(f.id, f);
    if (byItem.has(f.item))
      errors.push(`fungus ${f.id}: item "${f.item}" is already ${byItem.get(f.item)?.id}'s`);
    byItem.set(f.item, f);
    for (const id of [f.item, ...f.also.map((a) => a.item)]) {
      const d = defs.get(id);
      if (!d) errors.push(`fungus ${f.id}: no item "${id}"`);
      else if (f.adult && d.tradable) errors.push(`fungus ${f.id}: adult, but "${id}" is tradable`);
    }
  }
  for (const f of species.values()) {
    if (f.lookalike && !species.has(f.lookalike))
      errors.push(`fungus ${f.id}: no lookalike "${f.lookalike}"`);
    if (f.lookalike === f.id) errors.push(`fungus ${f.id}: its own lookalike`);
  }
  const spotIds = new Set<string>();
  for (const s of r.data.spots) {
    if (spotIds.has(s.id)) errors.push(`fungus spot ${s.id}: id used twice`);
    spotIds.add(s.id);
    const f = species.get(s.species);
    if (!f) errors.push(`fungus spot ${s.id}: no species "${s.species}"`);
    else if (!f.places.includes(s.place))
      errors.push(`fungus spot ${s.id}: ${f.id} doesn't grow in ${s.place}`);
  }
  const network = r.data.network ?? DEFAULT_NETWORK;
  const bySpot = new Map(r.data.spots.map((s) => [s.id, s]));
  for (const [a, b] of [...(network.links?.add ?? []), ...(network.links?.cut ?? [])]) {
    const x = bySpot.get(a);
    const y = bySpot.get(b);
    if (!x || !y) errors.push(`network link ${a}–${b}: no such spot`);
    else if (x.species !== y.species) errors.push(`network link ${a}–${b}: different species`);
    else if (a === b) errors.push(`network link ${a}–${b}: a spot can't link to itself`);
  }
  if (errors.length) return { errors };
  return {
    fungi: { species, byItem, spots: r.data.spots, network, links: buildLinks(r.data.spots, network) },
    errors,
  };
}

/**
 * The mycelium's links: each placed land spot to its nearest `maxLinks` spots of the same species within `linkM`,
 * made symmetric, then the hand fixes. Deterministic (ties by id). Unplaced and reef spots have no links yet.
 */
export function buildLinks(spots: readonly FungusSpot[], net: Network): Map<string, string[]> {
  const land = spots.flatMap((s) => (s.at?.world === 'land' ? [{ ...s, at: s.at }] : []));
  const out = new Map<string, Set<string>>(land.map((s) => [s.id, new Set<string>()]));
  const setOf = (id: string) => {
    const had = out.get(id);
    if (had) return had;
    const made = new Set<string>();
    out.set(id, made);
    return made;
  };
  const link = (a: string, b: string) => {
    setOf(a).add(b);
    setOf(b).add(a);
  };
  for (const s of land) {
    const near = land
      .filter((o) => o.id !== s.id && o.species === s.species)
      .map((o) => ({ id: o.id, d: Math.hypot(o.at.x - s.at.x, o.at.z - s.at.z) }))
      .filter((o) => o.d <= net.linkM)
      .sort((a, b) => a.d - b.d || (a.id < b.id ? -1 : 1))
      .slice(0, net.maxLinks);
    for (const o of near) link(s.id, o.id);
  }
  for (const [a, b] of net.links?.add ?? []) link(a, b);
  for (const [a, b] of net.links?.cut ?? []) {
    out.get(a)?.delete(b);
    out.get(b)?.delete(a);
  }
  const at = new Map(spots.map((s) => [s.id, s.at]));
  const dist = (a: string, b: string) => {
    const x = at.get(a);
    const y = at.get(b);
    return x && y ? Math.hypot(x.x - y.x, x.z - y.z) : Infinity;
  };
  return new Map(
    [...out].map(([id, set]) => [id, [...set].sort((a, b) => dist(id, a) - dist(id, b) || (a < b ? -1 : 1))]),
  );
}

/** Month 1–12 in New York. */
export function monthNY(ms: number): number {
  return Number(hollowTime(ms).dayKey.slice(5, 7));
}

export interface Conditions {
  /** It rained recently (the server's weather, src/sim/weather.ts `wet`; omitted = dry). */
  rain?: boolean;
  /** A flush of this species is going on in the hollow now (the mycelium). */
  flushing?: (species: string) => boolean;
  /** Whether another settler is within `m` metres of this point (never the one picking). */
  peopleNear?: (at: { x: number; z: number }, m: number) => boolean;
}

/** Whether this species shows now: in its months, at its time of day, and after rain if it needs it. */
export function showing(f: FungusDef, now: number, cond: Conditions = {}): boolean {
  if (!f.months.includes(monthNY(now))) return false;
  if (f.time !== 'any' && !inWindow(localHour(now), f.time)) return false;
  if (f.rainFlush && cond.rain !== true) return false;
  const n = f.needs;
  if (n?.weather === 'rain' && cond.rain !== true) return false;
  if (n?.weather === 'dry' && cond.rain === true) return false;
  if (n?.flush && cond.flushing?.(f.id) !== true) return false;
  return true;
}

/** Whether a species' spot meets its `near` need now: another species showing, placed, close enough. */
export function nearOk(
  fg: Fungi,
  spot: FungusSpot,
  f: FungusDef,
  now: number,
  cond: Conditions = {},
): boolean {
  const need = f.needs?.near;
  if (!need || !spot.at) return true;
  const other = fg.species.get(need.species);
  if (!other || !showing(other, now, cond)) return false;
  const at = spot.at;
  return fg.spots.some(
    (s) =>
      s.species === other.id &&
      s.at?.world === at.world &&
      Math.hypot(s.at.x - at.x, s.at.z - at.z) <= need.withinM,
  );
}

/** Why a spot can't be picked now (the species' own reasons, plus the spot's: needs a neighbour, shy of company). */
export function cannotPickAt(
  fg: Fungi,
  spot: FungusSpot,
  f: FungusDef,
  now: number,
  who: { adult?: boolean; hasKnife: boolean },
  cond: Conditions = {},
): ReturnType<typeof cannotPick> | 'not while someone is near' {
  const why = cannotPick(f, now, who, cond);
  if (why) return why;
  if (!nearOk(fg, spot, f, now, cond)) return 'not showing';
  const alone = f.needs?.alone;
  if (alone && spot.at && cond.peopleNear?.(spot.at, alone)) return 'not while someone is near';
  return null;
}

/** Whether it's glowing now: always while showing, unless it has a `lit` window. */
export const litNow = (f: FungusDef, now: number): boolean => !f.lit || inWindow(localHour(now), f.lit);

/** When a patch picked bare (regrown at `at`) is up again: at `at`, or at the species' next `appears` mark. */
export const upAgainAt = (f: FungusDef, at: number): number => (f.appears ? nextMark(at, f.appears) : at);

/** Why this player can't pick here now, or null. */
export function cannotPick(
  f: FungusDef,
  now: number,
  who: { adult?: boolean; hasKnife: boolean },
  cond: Conditions = {},
): 'not showing' | 'adults only' | 'needs a knife' | null {
  if (f.adult && who.adult !== true) return 'adults only';
  if (!showing(f, now, cond)) return 'not showing';
  if (f.knife === 'required' && !who.hasKnife) return 'needs a knife';
  return null;
}

// ---- What a settler knows -------------------------------------------------------------------------------------

export type Hunch = 'safe' | 'unsafe';

/** Per settler (PlayerSurvival.fungi). Optional in storage: a missing one is "knows nothing". */
export interface FungusKnowledge {
  /** Species Hank has named for you. */
  known: string[];
  /** A feeling about a species you can't name: from eating one and living, or from a past life. */
  hunch: Record<string, Hunch>;
  /** When this settler picked a patch bare, the last day's worth (the mycelium; Hank notices). */
  stripped?: number[];
  /** When Hank last told them about it in an answer (banked line), and last got the note in a talk turn. */
  toldAt?: number;
  notedAt?: number;
}

export const noKnowledge = (): FungusKnowledge => ({ known: [], hunch: {} });

/** Is it safe to eat? Not food, risky or lethal food are all "unsafe" for a hunch. */
export function safeToEat(d: ItemDef | undefined): boolean {
  return !!d?.food && d.food.risk === 0 && !d.food.lethal;
}

/** What the player sees it called: the item's name once Hank has named it, else the unknown description. */
export function labelFor(
  f: FungusDef,
  k: FungusKnowledge | undefined,
  defs: ReadonlyMap<string, ItemDef>,
): string {
  if (k?.known.includes(f.id)) return defs.get(f.item)?.name ?? f.unknown;
  return f.unknown;
}

/** Hank names a species for you, if your friendship with him is high enough. */
export function hankNames(
  k: FungusKnowledge | undefined,
  f: FungusDef,
  friendship: number,
):
  { knowledge: FungusKnowledge; named: true } | { knowledge: FungusKnowledge; named: false; why: 'not yet' } {
  const cur = k ?? noKnowledge();
  if (friendship < f.hank.minFriendship) return { knowledge: cur, named: false, why: 'not yet' };
  if (cur.known.includes(f.id)) return { knowledge: cur, named: true };
  const hunch = Object.fromEntries(Object.entries(cur.hunch).filter(([id]) => id !== f.id));
  return { knowledge: { ...cur, known: [...cur.known, f.id], hunch }, named: true };
}

/** After eating one and living: a hunch (never the name) from how it went. Known species don't change. */
export function afterEating(k: FungusKnowledge | undefined, f: FungusDef, ill: boolean): FungusKnowledge {
  const cur = k ?? noKnowledge();
  if (cur.known.includes(f.id)) return cur;
  return { ...cur, hunch: { ...cur.hunch, [f.id]: ill ? 'unsafe' : 'safe' } };
}

/**
 * Dying for good (§16.6; backend1 decides when): the new settler keeps a faint hunch, safe or not, for each
 * species the old one knew by name. No names, and old hunches don't carry over.
 */
export function finalDeath(
  k: FungusKnowledge | undefined,
  species: ReadonlyMap<string, FungusDef>,
  defs: ReadonlyMap<string, ItemDef>,
): FungusKnowledge {
  const hunch: Record<string, Hunch> = {};
  for (const id of k?.known ?? []) {
    const f = species.get(id);
    if (f) hunch[id] = safeToEat(defs.get(f.item)) ? 'safe' : 'unsafe';
  }
  return { known: [], hunch };
}

// ---- What the server sends, and what Hank says ------------------------------------------------------------------

/** Items in this bag that are mushrooms the player can't name (deals refuse them; labels replace their names). */
export function unnamedItems(
  items: readonly { item: string }[],
  k: FungusKnowledge | undefined,
  fungi: Fungi,
): Set<string> {
  const out = new Set<string>();
  for (const s of items) {
    const f = fungi.byItem.get(s.item);
    if (f && !k?.known.includes(f.id)) out.add(s.item);
  }
  return out;
}

/** The `inventory` message's labels: for each unnamed mushroom in the bag, what it looks like and any hunch. */
export function inventoryLabels(
  items: readonly { item: string }[],
  k: FungusKnowledge | undefined,
  fungi: Fungi,
): Record<string, { label: string; hunch?: Hunch }> {
  const out: Record<string, { label: string; hunch?: Hunch }> = {};
  for (const item of unnamedItems(items, k, fungi)) {
    const f = fungi.byItem.get(item);
    if (!f) continue;
    const hunch = k?.hunch[f.id];
    out[item] = { label: f.unknown, ...(hunch && { hunch }) };
  }
  return out;
}

export interface SpotView {
  id: string;
  species: string;
  at: { x: number; y?: number; z: number };
  label: string;
  hunch?: Hunch;
  stressed?: 1 | 2 | 3;
  flush?: true;
  /** Caps on the patch now (0 when picked bare: draw only its base; else 1..cluster.max, more in a flush). */
  caps?: number;
  /** Glowing now (a species with a `lit` window; others always glow while they show). */
  lit?: boolean;
}

/**
 * The spots this player sees now: placed on land (reef spots wait until the server knows who is underwater), showing
 * now, and never an adult species for a player who isn't an adult. A spot picked bare (not `ready`) is still sent,
 * with `caps: 0`, so the client keeps drawing its base (visuals, Batch 2b).
 */
export function spotsFor(
  fungi: Fungi,
  now: number,
  who: { adult: boolean; knowledge?: FungusKnowledge },
  defs: ReadonlyMap<string, ItemDef>,
  ready: (spotId: string) => boolean,
  cond: Conditions = {},
  /** The mycelium's view of each spot (src/sim/mycelium.ts spotState). */
  state?: (spotId: string, f: FungusDef) => { stressed?: 1 | 2 | 3; flush?: true; caps?: number },
): SpotView[] {
  const out: SpotView[] = [];
  for (const s of fungi.spots) {
    const f = fungi.species.get(s.species);
    if (!f || !s.at || s.at.world !== 'land') continue;
    if (f.adult && !who.adult) continue;
    if (!showing(f, now, cond) || !nearOk(fungi, s, f, now, cond)) continue;
    const hunch = who.knowledge?.known.includes(f.id) ? undefined : who.knowledge?.hunch[f.id];
    out.push({
      id: s.id,
      species: f.id,
      at: { x: s.at.x, z: s.at.z, ...(s.at.y !== undefined && { y: s.at.y }) },
      label: labelFor(f, who.knowledge, defs),
      ...(hunch && { hunch }),
      ...state?.(s.id, f),
      ...(!ready(s.id) && { caps: 0 }),
      ...(f.lit && { lit: litNow(f, now) }),
    });
  }
  return out;
}

/** Hank's mushroom lines (content/cast/mushrooms/hank.json, characters). */
const line = z.string().trim().min(1).max(300);
export const HankFungiLines = z.strictObject({
  $comment: z.string().optional(),
  named: z.record(z.string(), z.strictObject({ adult: line, young: line.optional() })),
  bittercapBad: line,
  notYet: z.array(line).min(1).max(10),
  notYetGourd: line,
  sack: z.array(line).min(1).max(10),
  notMushroom: line,
  /** The mycelium (src/sim/mycelium.ts): taking the last cap, a third patch stripped in a day, a resting patch. */
  overpick: z.strictObject({
    last: z.array(line).min(1).max(6),
    again: z.array(line).min(1).max(6),
    recovering: z.array(line).min(1).max(6),
  }),
  /** A flush of the asked species is on: `{place}` where it began, `{days}` how long ago (both required). */
  flush: z
    .array(line.refine((l) => l.includes('{place}') && l.includes('{days}'), 'needs {place} and {days}'))
    .min(1)
    .max(6),
});
export type HankFungiLines = z.infer<typeof HankFungiLines>;

/** Problems with Hank's lines against the species ([] when every species has a line and every line a species). */
export function checkHankLines(lines: HankFungiLines, fungi: Fungi): string[] {
  const errors: string[] = [];
  for (const id of fungi.species.keys()) if (!lines.named[id]) errors.push(`hank: no line for "${id}"`);
  for (const id of Object.keys(lines.named))
    if (!fungi.species.has(id)) errors.push(`hank: no species "${id}"`);
  return errors;
}

export type AskOutcome =
  | { kind: 'named'; species: string }
  | { kind: 'notYet'; species: string }
  | { kind: 'sack' }
  | { kind: 'notMushroom' };

/** What Hank says for an ask. `pick` (0–1) chooses among alternatives, seeded by the caller. */
export function hankLine(lines: HankFungiLines, o: AskOutcome, young: boolean, pick: number): string {
  const one = (xs: readonly string[]) =>
    xs[Math.min(xs.length - 1, Math.floor(pick * xs.length))] ?? xs[0] ?? '';
  switch (o.kind) {
    case 'named': {
      const l = lines.named[o.species];
      return (young ? l?.young : undefined) ?? l?.adult ?? lines.notMushroom;
    }
    case 'notYet':
      return o.species === 'thinking-gourd' ? lines.notYetGourd : one(lines.notYet);
    case 'sack':
      return one(lines.sack);
    case 'notMushroom':
      return lines.notMushroom;
  }
}

/** One of Hank's mycelium lines, `{place}` and `{days}` filled in for a flush. */
export function hankExtra(
  lines: HankFungiLines,
  kind: 'last' | 'again' | 'recovering' | 'flush',
  pick: number,
  vars: { place: string; days: string } = { place: 'here', days: 'today' },
): string {
  const xs = kind === 'flush' ? lines.flush : lines.overpick[kind];
  const l = xs[Math.min(xs.length - 1, Math.floor(pick * xs.length))] ?? xs[0] ?? '';
  return l.replaceAll('{place}', vars.place).replaceAll('{days}', vars.days);
}

/**
 * The one trusted, code-made line for Hank's turn (§15) when the settler carries mushrooms they can't name: no names,
 * no ids. Absent otherwise, so ordinary turns don't change.
 */
export const UNNAMED_LINE =
  "They're carrying mushrooms they can't name yet. Don't name them in talk; if they want to know, they'll show you one.";
