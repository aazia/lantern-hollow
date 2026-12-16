// Ground-cover thinning (content/world/foliage.json): which plants of a layer the world keeps. Filters after the seeded
// stream has placed them, so nothing else moves; the rule is src/core/thin.ts.
import RULES from '../../content/world/foliage.json' with { type: 'json' };
import { keepAt, saltOf } from '../core/thin.ts';

export type FoliageLayer = keyof typeof RULES.keep;
export const FOLIAGE = RULES;

/** Whether the plant at (x, z) of this layer stays. */
export const keeps = (x: number, z: number, layer: FoliageLayer): boolean =>
  keepAt(x, z, RULES.keep[layer], saltOf(layer));

/** The plants of a layer that stay. */
export const thin = <T extends { x: number; z: number }>(items: T[], layer: FoliageLayer): T[] =>
  items.filter((it) => keeps(it.x, it.z, layer));
