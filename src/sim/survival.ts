// The survival seam the server calls (survival.md §16.2–16.5, living-npcs.md §14.5e). All the rules are here, pure:
// the Town DO stores the states, runs `apply` inside a transaction, saves what comes back and sends the events. It
// never decides a rule itself. Pass an rng seeded per action (e.g. `${playerId}:${msgId}`) so a retried message
// gives the same result.
import { z } from 'zod';
import {
  checkInventory,
  checkItems,
  type Inventory,
  type ItemDef,
  type ItemStack,
} from '../../shared/items.ts';
import { SURVIVAL } from './config.ts';
import type { GeneRules } from './dna.ts';
import {
  afterEating,
  cannotPickAt,
  noFungi,
  parseFungi,
  type Conditions,
  type Fungi,
  type FungusKnowledge,
} from './fungi.ts';
import { recordStrip, takeCap, type Mycelium } from './mycelium.ts';
import { addItems, removeAt, type Defs } from './inventory.ts';
import { checkCooking, cookOne, CookingFile, type Cooking } from './cooking.ts';
import {
  catchUp,
  eat,
  fullNeeds,
  tickOnline,
  type Away,
  type HungerBand,
  band,
  type Needs,
} from './needs.ts';
import type { PopulationState } from './population.ts';
import type { Rng } from './rng.ts';
import { CropDef, harvest, plant, water, type Plot } from './skills/gardening.ts';
import { gather, GatherNode } from './skills/gathering.ts';
import { hunt, HuntYield } from './skills/hunting.ts';
import {
  DropTable,
  Spot,
  search,
  newWorldDrops,
  type Rarity,
  type Refills,
  type ScavengingData,
  type WorldDrops,
} from './skills/scavenging.ts';
import { gain, level, type SkillId, type Skills } from './skills/skills.ts';

/** Bumped whenever PlayerSurvival or WorldSurvival changes shape, so stored rows can be migrated. */
export const SURVIVAL_VERSION = 1;

/** One settler's survival state (stored per player). */
export interface PlayerSurvival {
  version: number;
  bag: Inventory;
  /** The tent pantry: eaten while you're away (§16.2). */
  pantry: Inventory;
  needs: Needs;
  skills: Skills;
  /** Mushrooms Hank has named for you, and hunches (src/sim/fungi.ts). Missing = knows nothing. */
  fungi?: FungusKnowledge;
}

/** The town's shared survival state (stored once). */
export interface WorldSurvival {
  version: number;
  /** When each searched spot / gathered node is full again. */
  refills: Refills;
  /** Today's world-wide finds per rarity tier. */
  drops: WorldDrops;
  /** Garden plots by id (the server creates them when a plot is claimed). */
  plots: Record<string, Plot>;
  /** The mushrooms' network: caps per patch, stress, flushes (src/sim/mycelium.ts). Missing: quiet. */
  mycelium?: Mycelium;
}

/** Content the rules read (validated at load: checkItems, ScavengingData, GatherNode, CropDef, HuntYield). */
export interface SurvivalContent {
  defs: Defs;
  scavenging: ScavengingData;
  nodes: readonly GatherNode[];
  /** By seed item id. */
  crops: ReadonlyMap<string, CropDef>;
  /** By species id. */
  hunt: ReadonlyMap<string, HuntYield>;
  /** Mushroom species and where they grow (content/rules/fungi.json); none when omitted. */
  fungi?: Fungi;
  /** The town's rarity tier (§14.5e), 0 until that system exists. */
  townTier?: number;
  /** Recipes (content/rules/cooking.json); none when omitted, so nothing cooks. */
  cooking?: Cooking;
}

export type SurvivalAction =
  | { type: 'eat'; slot: number }
  /** Use one of this mushroom on yourself (content/rules/effects.json); the server picks the effect. */
  | { type: 'use'; slot: number }
  | { type: 'drop'; slot: number; qty: number }
  | { type: 'pantryPut'; slot: number; qty: number }
  | { type: 'pantryTake'; slot: number; qty: number }
  | { type: 'search'; spotId: string }
  | { type: 'gather'; nodeId: string }
  /** Pick at a mushroom spot (fungi.json). */
  | { type: 'pick'; spotId: string }
  | { type: 'plant'; plotId: string; slot: number }
  | { type: 'water'; plotId: string }
  | { type: 'harvest'; plotId: string }
  | { type: 'hunt'; species: string; individualId: number }
  /** Cook one of the item in this bag slot (the server checks you're at a fire). */
  | { type: 'cook'; slot: number };

export type SurvivalEvent =
  /** `died`: lethal food (the server starts the ghost state, §16.6). */
  | { kind: 'ate'; item: string; gained: number; ill: boolean; band: HungerBand; died?: true }
  /** Picked bare-handed something that stings (the nettlecrown). */
  | { kind: 'stung'; item: string }
  /** One used up (the server answers with the effect: `effect`). */
  | { kind: 'used'; item: string }
  | { kind: 'found'; items: ItemStack[]; tiers?: Rarity[] }
  /** Found but no room in the bag: left where it was (the client can show it on the ground). */
  | { kind: 'full'; items: ItemStack[] }
  | { kind: 'xp'; skill: SkillId; xp: number; level: number; levelUp: boolean }
  | { kind: 'plot'; plot: Plot }
  | { kind: 'hunted'; species: string; individualId: number; form?: string }
  /** A planting that failed (the seed is used up). */
  | { kind: 'failed'; item: string }
  /** You took the last cap: the patch is bare, and its network felt it (the mycelium). */
  | { kind: 'bare'; spotId: string }
  /** One of `from` went on the fire and came off as `item` (fresh). */
  | { kind: 'cooked'; from: string; item: string; qty: number };

export interface ActionCtx {
  now: number;
  rng: Rng;
  content: SurvivalContent;
  /** Needed only for `hunt`. */
  population?: PopulationState;
  genes?: GeneRules;
  /** The player may see adult content (backend1's content level). Default false: adult species can't be picked. */
  adult?: boolean;
  /** Weather that matters to mushrooms (rain flushes). */
  conditions?: Conditions;
}

export type ApplyResult =
  | {
      player: PlayerSurvival;
      world: WorldSurvival;
      events: SurvivalEvent[];
      /** Set only when a hunt changed it: the caller saves it with the rest. */
      population?: PopulationState;
    }
  | { error: string };

/** content/rules/scavenging.json: drop tables, search spots and gather nodes. */
export const ScavengingFile = z.strictObject({
  $comment: z.string().optional(),
  tables: z.array(DropTable).max(64),
  spots: z.array(Spot).max(500),
  nodes: z.array(GatherNode).max(500).default([]),
});
/** content/rules/harvests.json: what gardens grow and what hunted creatures give. */
export const HarvestsFile = z.strictObject({
  $comment: z.string().optional(),
  crops: z.array(CropDef).max(100),
  hunt: z.array(HuntYield).max(50),
});

/**
 * Loads and cross-checks survival content (content/items.json, content/rules/scavenging.json,
 * content/rules/harvests.json, content/rules/fungi.json): every file parses, ids are unique, every item named exists, crops grow from seeds,
 * hunted meat is food, and every table has a common entry. Run at load and in CI; refuse to start on errors.
 */
export function parseSurvivalContent(
  items: unknown,
  scavenging: unknown,
  harvests: unknown,
  fungi?: unknown,
  townTier = 0,
  cooking?: unknown,
): { content?: SurvivalContent; errors: string[] } {
  const errors: string[] = [];
  const it = Array.isArray(items) ? checkItems(items) : { items: [], errors: ['items: not a list'] };
  errors.push(...it.errors);
  const sc = ScavengingFile.safeParse(scavenging);
  const hv = HarvestsFile.safeParse(harvests);
  const issues = (name: string, e: z.ZodError) =>
    e.issues.map((x) => `${name}: ${x.path.join('.') || '(file)'}: ${x.message}`);
  if (!sc.success) errors.push(...issues('scavenging', sc.error));
  if (!hv.success) errors.push(...issues('harvests', hv.error));
  if (!sc.success || !hv.success) return { errors };
  const defs: Defs = new Map(it.items.map((d) => [d.id, d]));
  const need = (where: string, id: string, check?: (d: ItemDef) => string | null) => {
    const d = defs.get(id);
    if (!d) errors.push(`${where}: no item "${id}"`);
    else if (check) {
      const bad = check(d);
      if (bad) errors.push(`${where}: "${id}" ${bad}`);
    }
  };
  const unique = (what: string, ids: string[]) => {
    const seen = new Set<string>();
    for (const id of ids) {
      if (seen.has(id)) errors.push(`${what}: "${id}" is used twice`);
      seen.add(id);
    }
  };
  const { tables, spots, nodes } = sc.data;
  unique(
    'tables',
    tables.map((t) => t.id),
  );
  unique('spots and nodes', [...spots.map((x) => x.id), ...nodes.map((x) => x.id)]);
  unique(
    'crops',
    hv.data.crops.map((c) => c.seed),
  );
  unique(
    'hunt',
    hv.data.hunt.map((h) => h.species),
  );
  const tableIds = new Set(tables.map((t) => t.id));
  for (const t of tables) {
    if (!t.entries.some((e) => e.tier === 'common' && e.minTownTier === 0))
      errors.push(`table ${t.id}: no common entry (a search must always be able to find something)`);
    for (const e of t.entries) need(`table ${t.id}`, e.item);
  }
  for (const x of spots) if (!tableIds.has(x.table)) errors.push(`spot ${x.id}: no table "${x.table}"`);
  for (const n of nodes) need(`node ${n.id}`, n.item);
  for (const c of hv.data.crops) {
    need(`crop ${c.seed}`, c.seed, (d) => (d.kind === 'seed' ? null : 'is not a seed'));
    need(`crop ${c.seed}`, c.crop);
  }
  for (const h of hv.data.hunt) {
    need(`hunt ${h.species}`, h.meat, (d) => (d.food ? null : 'is not food'));
    for (const d of h.drops) need(`hunt ${h.species}`, d.item);
  }
  let fg = noFungi();
  if (fungi !== undefined) {
    const f = parseFungi(fungi, defs);
    errors.push(...f.errors);
    if (f.fungi) fg = f.fungi;
  }
  // Spots, nodes and mushroom spots share the world's refill timers, so their ids must not clash.
  unique('spots, nodes and mushroom spots', [
    ...spots.map((x) => x.id),
    ...nodes.map((x) => x.id),
    ...fg.spots.map((x) => x.id),
  ]);
  let recipes: Cooking = [];
  if (cooking !== undefined) {
    const ck = CookingFile.safeParse(cooking);
    if (!ck.success) errors.push(...issues('cooking', ck.error));
    else {
      errors.push(...checkCooking(ck.data.recipes, defs));
      recipes = ck.data.recipes;
    }
  }
  if (errors.length) return { errors };
  return {
    content: {
      defs,
      fungi: fg,
      cooking: recipes,
      scavenging: { tables, spots },
      nodes,
      crops: new Map(hv.data.crops.map((c) => [c.seed, c])),
      hunt: new Map(hv.data.hunt.map((h) => [h.species, h])),
      townTier,
    },
    errors,
  };
}

export const newPlayer = (): PlayerSurvival => ({
  version: SURVIVAL_VERSION,
  bag: { capacity: SURVIVAL.bag.capacity, items: [] },
  pantry: { capacity: SURVIVAL.bag.pantryCapacity, items: [] },
  needs: fullNeeds(),
  skills: {},
});

export const newWorld = (now: number): WorldSurvival => ({
  version: SURVIVAL_VERSION,
  refills: {},
  drops: newWorldDrops(now),
  plots: {},
});

/** Problems with a stored player state against the item definitions ([] when valid). */
export function validatePlayer(p: PlayerSurvival, defs: ReadonlyMap<string, ItemDef>): string[] {
  const out = [
    ...checkInventory(p.bag, defs).map((e) => `bag: ${e}`),
    ...checkInventory(p.pantry, defs).map((e) => `pantry: ${e}`),
  ];
  if (p.version !== SURVIVAL_VERSION) out.push(`version ${p.version}, expected ${SURVIVAL_VERSION}`);
  if (!(p.needs.hunger >= 0 && p.needs.hunger <= SURVIVAL.hunger.max))
    out.push(`hunger ${p.needs.hunger} out of range`);
  return out;
}

/** Playing: hunger falls; `died` after too long at 0 (the server starts the ghost state, §16.6). */
export function tick(
  p: PlayerSurvival,
  dtMs: number,
  now: number,
): { player: PlayerSurvival; died: boolean; band: HungerBand } {
  const r = tickOnline(p.needs, dtMs, now);
  return { player: { ...p, needs: r.needs }, died: r.died, band: band(r.needs.hunger) };
}

/** Coming back after time away (lastSeen → now): offline hunger, the pantry, spoilage. Never kills. */
export function returnFromAway(
  p: PlayerSurvival,
  lastSeen: number,
  now: number,
  content: SurvivalContent,
  rng: Rng,
): { player: PlayerSurvival; away: Omit<Away, 'needs' | 'pantry'> } {
  const { needs, pantry, ...away } = catchUp(p.needs, p.pantry, content.defs, lastSeen, now, rng);
  return { player: { ...p, needs, pantry }, away };
}

/** Puts found items in the bag; what doesn't fit is reported as `full`. */
function receive(
  p: PlayerSurvival,
  items: ItemStack[],
  defs: Defs,
  events: SurvivalEvent[],
  tiers?: Rarity[],
): PlayerSurvival {
  if (!items.length) return p;
  const { inv, overflow } = addItems(p.bag, items, defs);
  events.push({ kind: 'found', items, ...(tiers && { tiers }) });
  if (overflow.length) events.push({ kind: 'full', items: overflow });
  return { ...p, bag: inv };
}

function practise(
  p: PlayerSurvival,
  skill: SkillId,
  xp: number,
  now: number,
  events: SurvivalEvent[],
): PlayerSurvival {
  if (xp <= 0) return p;
  const r = gain(p.skills, skill, xp, now);
  events.push({ kind: 'xp', skill, xp, level: r.level, levelUp: r.levelUp });
  return { ...p, skills: r.skills };
}

/** One player action. Everything not done comes back as `{ error }` with a short reason for the client. */
export function apply(p: PlayerSurvival, w: WorldSurvival, a: SurvivalAction, ctx: ActionCtx): ApplyResult {
  const { now, rng, content } = ctx;
  const defs = content.defs;
  const events: SurvivalEvent[] = [];
  const slotOf = (inv: Inventory, i: number) => (Number.isInteger(i) ? inv.items[i] : undefined);
  switch (a.type) {
    case 'eat': {
      const stack = slotOf(p.bag, a.slot);
      if (!stack) return { error: 'no such slot' };
      const ate = eat(p.needs, defs, stack, now, rng);
      if (!ate) return { error: defs.get(stack.item)?.food ? 'rotten' : 'not food' };
      const bag = removeAt(p.bag, a.slot, 1).inv;
      events.push({
        kind: 'ate',
        item: stack.item,
        gained: ate.gained,
        ill: ate.ill,
        band: band(ate.needs.hunger),
        ...(ate.died && { died: true as const }),
      });
      const player: PlayerSurvival = { ...p, bag, needs: ate.needs };
      // Eating a mushroom and living gives a hunch about it (never its name: that's Hank's).
      const f = content.fungi?.byItem.get(stack.item);
      if (f && !ate.died) player.fungi = afterEating(p.fungi, f, ate.ill);
      return { player, world: w, events };
    }
    case 'use': {
      const stack = slotOf(p.bag, a.slot);
      if (!stack) return { error: 'no such slot' };
      if (!content.fungi?.byItem.get(stack.item)) return { error: 'nothing to use that for' };
      events.push({ kind: 'used', item: stack.item });
      return { player: { ...p, bag: removeAt(p.bag, a.slot, 1).inv }, world: w, events };
    }
    case 'drop':
    case 'pantryPut':
    case 'pantryTake': {
      const from = a.type === 'pantryTake' ? p.pantry : p.bag;
      if (!slotOf(from, a.slot) || !(a.qty >= 1)) return { error: 'no such slot' };
      const { inv, removed } = removeAt(from, a.slot, Math.floor(a.qty));
      if (!removed) return { error: 'no such slot' };
      if (a.type === 'drop') return { player: { ...p, bag: inv }, world: w, events };
      const to = a.type === 'pantryPut' ? p.pantry : p.bag;
      const r = addItems(to, [removed], defs);
      if (r.overflow.length) return { error: 'no room' };
      return {
        player:
          a.type === 'pantryPut' ? { ...p, bag: inv, pantry: r.inv } : { ...p, pantry: inv, bag: r.inv },
        world: w,
        events,
      };
    }
    case 'search': {
      const spot = content.scavenging.spots.find((s) => s.id === a.spotId);
      const table = spot && content.scavenging.tables.find((t) => t.id === spot.table);
      if (!spot || !table) return { error: 'no such spot' };
      const r = search({
        spot,
        table,
        now,
        rng,
        defs,
        scavenging: level(p.skills.scavenging, now),
        gardening: level(p.skills.gardening, now),
        townTier: content.townTier ?? 0,
        refills: w.refills,
        world: w.drops,
      });
      if (r.reason) return { error: r.reason };
      let player = receive(p, r.found, defs, events, r.tiers);
      player = practise(player, 'scavenging', r.xp, now, events);
      return { player, world: { ...w, refills: r.refills, drops: r.world }, events };
    }
    case 'gather': {
      const node = content.nodes.find((n) => n.id === a.nodeId);
      if (!node) return { error: 'no such node' };
      const r = gather(node, w.refills, w.drops, defs, now);
      if (r.reason) return { error: r.reason };
      let player = receive(p, r.found, defs, events);
      player = practise(player, 'scavenging', r.xp, now, events);
      return { player, world: { ...w, refills: r.refills, drops: r.world }, events };
    }
    case 'pick': {
      const fg = content.fungi ?? noFungi();
      const spot = fg.spots.find((x) => x.id === a.spotId);
      const f = spot && fg.species.get(spot.species);
      if (!spot || !f) return { error: 'no such spot' };
      const hasKnife = p.bag.items.some((x) => defs.get(x.item)?.tool?.actions.includes('cut'));
      const why = cannotPickAt(fg, spot, f, now, { adult: ctx.adult, hasKnife }, ctx.conditions);
      if (why) return { error: why };
      // A patch holds caps; picking takes one (the mycelium). The day's world limit still applies (gather).
      const cap = takeCap(w.mycelium, fg, f, spot.id, w.refills, now);
      if ('error' in cap) return { error: cap.error };
      const r = gather(
        { id: spot.id, item: f.item, qty: f.pick, regrowH: f.regrowH },
        {},
        w.drops,
        defs,
        now,
      );
      if (r.reason) return { error: r.reason };
      if (f.knife === 'or-sting' && !hasKnife) events.push({ kind: 'stung', item: f.item });
      let player = receive(p, [...r.found, ...f.also.map((x) => ({ ...x, madeAt: now }))], defs, events);
      player = practise(player, 'scavenging', r.xp, now, events);
      if (cap.bare) {
        events.push({ kind: 'bare', spotId: spot.id });
        player = { ...player, fungi: recordStrip(player.fungi, now) };
      }
      return {
        player,
        world: { ...w, refills: cap.refills, drops: r.world, mycelium: cap.mycelium },
        events,
      };
    }
    case 'plant': {
      const plot = w.plots[a.plotId];
      if (!plot) return { error: 'no such plot' };
      const stack = slotOf(p.bag, a.slot);
      const crop = stack && content.crops.get(stack.item);
      if (!stack || !crop) return { error: 'not a seed' };
      const r = plant(plot, crop, level(p.skills.gardening, now), defs, now, rng);
      if (r.reason === 'occupied') return { error: 'occupied' };
      let player: PlayerSurvival = { ...p, bag: removeAt(p.bag, a.slot, 1).inv };
      if (r.reason === 'failed') events.push({ kind: 'failed', item: stack.item });
      else events.push({ kind: 'plot', plot: r.plot });
      player = practise(player, 'gardening', r.xp, now, events);
      return { player, world: { ...w, plots: { ...w.plots, [plot.id]: r.plot } }, events };
    }
    case 'water':
    case 'harvest': {
      const plot = w.plots[a.plotId];
      if (!plot) return { error: 'no such plot' };
      const crop = plot.seed ? content.crops.get(plot.seed) : undefined;
      const r = a.type === 'water' ? water(plot, crop, now) : harvest(plot, crop, defs, now, rng);
      // A dead plot is cleared by harvesting it (nothing found); anything else not done is an error.
      if (r.reason && !(a.type === 'harvest' && r.reason === 'dead')) return { error: r.reason };
      events.push({ kind: 'plot', plot: r.plot });
      let player = receive(p, r.found, defs, events);
      player = practise(player, 'gardening', r.xp, now, events);
      return { player, world: { ...w, plots: { ...w.plots, [plot.id]: r.plot } }, events };
    }
    case 'cook': {
      const stack = slotOf(p.bag, a.slot);
      if (!stack) return { error: 'no such slot' };
      const r = cookOne(content.cooking ?? [], defs, stack, now);
      if ('error' in r) return { error: r.error };
      // The raw one comes off first, so a last one frees its own slot for the cooked one.
      const taken = removeAt(p.bag, a.slot, 1).inv;
      const put = addItems(taken, [r.to], defs);
      if (put.overflow.length) return { error: 'bag full' };
      events.push({ kind: 'cooked', from: stack.item, item: r.to.item, qty: r.to.qty });
      return { player: { ...p, bag: put.inv }, world: w, events };
    }
    case 'hunt': {
      const y = content.hunt.get(a.species);
      if (!y) return { error: 'cannot hunt that' };
      if (!ctx.population || !ctx.genes) return { error: 'no population' };
      const r = hunt(ctx.population, p.bag, y, a.individualId, now, ctx.genes, defs, rng);
      if (r.reason) return { error: r.reason };
      events.push({
        kind: 'hunted',
        species: a.species,
        individualId: a.individualId,
        ...(r.form && { form: r.form }),
      });
      let player = receive(p, r.found, defs, events);
      player = practise(player, 'hunting', r.xp, now, events);
      return { player, world: w, events, population: r.population };
    }
  }
}
