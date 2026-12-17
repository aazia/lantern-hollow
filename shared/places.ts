// Named places (content/world/places.json, visuals'): one source for where things are, read by the client's map
// and the server. The server's new arrivals start at the place with id "arrival" (the arrival bank).
import { z } from 'zod';
import PLACES_JSON from '../content/world/places.json' with { type: 'json' };

export const Place = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  kind: z.string().min(1),
  x: z.number().finite(),
  z: z.number().finite(),
  placeholder: z.boolean().optional(),
  /** false: on the map (and tents keep their distance) but the hills aren't flattened round it (tools/world/terrain.mjs). */
  flat: z.boolean().optional(),
});
export type Place = z.infer<typeof Place>;

export const PlacesFile = z
  .object({ places: z.array(Place).min(1) })
  .loose()
  .superRefine((f, ctx) => {
    if (!f.places.some((p) => p.id === 'arrival'))
      ctx.addIssue({ code: 'custom', message: 'places.json needs a place with id "arrival"' });
  });

export const PLACES: readonly Place[] = PlacesFile.parse(PLACES_JSON).places;

export const placeById = (id: string): Place | undefined => PLACES.find((p) => p.id === id);

/** Where a new settler first stands (CLAUDE.md §2: you arrive by the river). */
export const ARRIVAL: Place = (() => {
  const a = placeById('arrival');
  if (!a) throw new Error('places.json needs a place with id "arrival"');
  return a;
})();
