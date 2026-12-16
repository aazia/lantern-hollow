// The hollow's plants as food (survival.md §16.4): content/rules/plants.json, validated once, as the PlantState map
// createState(now, PLANTS) takes. Plants are data (CLAUDE.md §0): a new plant type is a JSON edit.
import { z } from 'zod';
import plantsJson from '../../content/rules/plants.json' with { type: 'json' };
import type { PlantState } from './population.ts';

const Plant = z.object({
  biome: z.string().min(1),
  cap: z.number().positive().max(100_000),
  regrow: z.number().positive().max(5),
  start: z.number().nonnegative().optional(),
});
export const PlantsFile = z.object({ plants: z.record(z.string().regex(/^[a-z][a-z_]*$/), Plant) });
export type PlantsFile = z.infer<typeof PlantsFile>;

/** Each plant at its start biomass (default: its cap). */
export function plantStates(file: PlantsFile): Record<string, PlantState> {
  return Object.fromEntries(
    Object.entries(file.plants).map(([id, p]) => [
      id,
      { biomass: Math.min(p.start ?? p.cap, p.cap), cap: p.cap, regrow: p.regrow },
    ]),
  );
}

export const PLANT_FILE: PlantsFile = PlantsFile.parse(plantsJson);
/** A fresh copy each call: callers mutate population state. */
export const PLANTS = (): Record<string, PlantState> => plantStates(PLANT_FILE);
