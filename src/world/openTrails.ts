// Trails stay walkable (decisions/2026-12-16-visuals-trail-fix.md): the world's thin solids beside a trail stop
// being solid (the rule is src/core/paths.ts thinBesideTrail). They are drawn as before. Run once, after every builder.
import { thinBesideTrail } from '../core/paths.ts';
import { colliders } from '../render/materials.ts';

export function initOpenTrails1(): void {
  for (let i = colliders.length - 1; i >= 0; i--) {
    const c = colliders[i];
    if (c && thinBesideTrail(c[0], c[1], c[2], c.length > 3)) colliders.splice(i, 1);
  }
}
