// The hollow's creature species, from their genomes (content/creatures/<id>.json, survival.md §16.4), as the
// population rules want them (backend2's SpeciesDef, src/sim/population.ts), plus where each lives on land until
// visuals' content/world/spawns.json exists. Pure.
import { z } from 'zod';
import type { PlantState, Role, SpeciesDef } from './population.ts';
import type { SpawnZones } from './creatures.ts';
import type { FormDef } from './dna.ts';
import { riverW, riverX } from '../core/terrain.ts';

/** The creature-file roles that aren't population roles, and what they count as. */
const ROLE_ALIASES: Readonly<Record<string, Role>> = {
  'seed eater': 'grazer',
  'filter feeder': 'grazer',
  flier: 'pollinator',
  hunter: 'predator',
};
const ROLES: readonly Role[] = ['grazer', 'predator', 'scavenger', 'pollinator', 'decomposer', 'symbiont'];

/** The parts of a creature file the population needs; everything else (looks, animation) is the client's. */
export const CreatureFile = z
  .object({
    id: z.string().regex(/^[a-z][a-z0-9-]*$/),
    name: z.string().min(1),
    parts: z.array(z.object({ type: z.string() }).loose()).default([]),
    ecology: z
      .object({
        role: z.string(),
        biome: z.string(),
        diet: z.array(z.string()).max(20),
        danger: z.number().int().min(0).max(5),
      })
      .loose(),
    population: z.object({
      start: z.number().int().min(1).max(500),
      growth: z.number().min(0).max(1),
      cap: z.number().int().min(1).max(1000),
      minViable: z.number().int().min(1).max(100),
    }),
    forms: z
      .array(z.object({ id: z.string(), inheritance: z.string(), rarity: z.string().optional() }).loose())
      .default([]),
  })
  .loose();
export type CreatureFile = z.infer<typeof CreatureFile>;

/** Creatures that live only in the reef (the client's own world, not on the server's map). They still breed and
 *  drift; they just never come out near players on land. */
export const REEF_BIOMES: ReadonlySet<string> = new Set(['reef', 'reef anemones']);

export function roleOf(role: string): Role {
  const r = ROLE_ALIASES[role] ?? role;
  if (!(ROLES as readonly string[]).includes(r)) throw new Error(`unknown creature role "${role}"`);
  return r as Role;
}

/**
 * A creature file as a population species. `huntable`: species with a hunt entry in harvests.json; they feed
 * settlers, so they're food sources and never die out (§16.10). No hunting seasons yet. [DEFAULT]
 */
export function speciesFromCreature(f: CreatureFile, huntable: boolean): SpeciesDef {
  return {
    id: f.id,
    role: roleOf(f.ecology.role),
    diet: f.ecology.diet,
    population: f.population,
    ...(huntable && { foodSource: true }),
    dna: {
      parts: f.parts.map((p) => p.type),
      forms: f.forms.map(
        (x) => ({ id: x.id, inheritance: x.inheritance, ...(x.rarity && { rarity: x.rarity }) }) as FormDef,
      ),
    },
  };
}

/**
 * PLACEHOLDER spawn zones until visuals' content/world/spawns.json: circles along the river by biome, every 40 m
 * from one end of the hollow to the other. Fliers sit a little above the ground. [DEFAULT, placeholder]
 */
export function standInZones(creatures: readonly CreatureFile[]): SpawnZones {
  const zones: SpawnZones = {};
  for (const c of creatures) {
    const biome = c.ecology.biome;
    if (REEF_BIOMES.has(biome)) continue;
    const list: SpawnZones[string] = [];
    for (let z = -120, k = 0; z <= 120; z += 40, k++) {
      const side = k % 2 === 0 ? 1 : -1;
      const bank = riverW(z) + 3;
      if (biome === 'river') list.push({ x: riverX(z), z, r: 3, alt: -0.5 });
      else if (biome === 'riverbank') list.push({ x: riverX(z) + side * bank, z, r: 5 });
      else {
        const air = /canopy/.test(biome) ? 4 : /gills/.test(biome) ? 2 : c.ecology.role === 'flier' ? 1.5 : 0;
        list.push({ x: riverX(z) + side * (bank + 14), z: z + 10, r: 10, ...(air && { alt: air }) });
      }
    }
    zones[c.id] = list;
  }
  return zones;
}

/** visuals' content/world/spawns.json (#220): circles by biome. */
export const SpawnsFile = z
  .object({
    zones: z
      .array(
        z
          .object({
            id: z.string(),
            biome: z.string(),
            world: z.enum(['land', 'reef']).default('land'),
            circle: z.object({
              x: z.number().finite(),
              z: z.number().finite(),
              r: z.number().positive().max(500),
            }),
            alt: z.number().min(-50).max(50).optional(),
            time: z.enum(['day', 'night', 'any']).optional(),
          })
          .loose(),
      )
      .max(1000),
  })
  .loose();

/** Each land species gets the zones of its biome (reef zones are the client's own world). Max 32 per species,
 *  the spawner's limit: the first 32 in file order. */
export function zonesFromSpawns(file: unknown, creatures: readonly CreatureFile[]): SpawnZones {
  const f = SpawnsFile.parse(file);
  const zones: SpawnZones = {};
  for (const c of creatures) {
    const list = f.zones
      .filter((z) => z.world === 'land' && z.biome === c.ecology.biome)
      .slice(0, 32)
      .map((z) => ({
        x: z.circle.x,
        z: z.circle.z,
        r: z.circle.r,
        ...(z.alt !== undefined && { alt: z.alt }),
        ...(z.time && { time: z.time }),
      }));
    if (list.length) zones[c.id] = list;
  }
  return zones;
}

/**
 * Plants the creatures eat, until the ecosystem rules list them (backend2's content/rules/ecosystem.json):
 * every "plant:<type>" in a diet gets room for all its eaters at their cap, and regrows by a third a day.
 * [DEFAULT] Without plants every grazer starves to its floor within a week.
 */
export function plantsFor(creatures: readonly CreatureFile[], perEater = 20): Record<string, PlantState> {
  const need: Record<string, number> = {};
  for (const c of creatures)
    for (const d of c.ecology.diet)
      if (d.startsWith('plant:')) need[d.slice(6)] = (need[d.slice(6)] ?? 0) + c.population.cap * perEater;
  return Object.fromEntries(
    Object.entries(need)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([id, cap]) => [id, { biomass: cap, cap, regrow: 0.3 }]),
  );
}
