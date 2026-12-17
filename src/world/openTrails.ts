// Trails stay walkable (decisions/2026-12-16-visuals-trail-fix.md). A thin solid (a fence or lantern post, a thin
// stem: no wider than THIN_R, with no height band, so never a bridge rail) whose edge comes within TRAIL_MARGIN of a
// trail's edge is not solid: it is drawn as before, and a settler brushes past it. Run once, after every builder.
import { PATHS, pathDistance } from '../core/paths.ts';
import { colliders } from '../render/materials.ts';

export const THIN_R = 0.12,
  TRAIL_MARGIN = 0.6;

export function initOpenTrails1(): void {
  const edge = PATHS.width / 2 + TRAIL_MARGIN;
  for (let i = colliders.length - 1; i >= 0; i--) {
    const c = colliders[i];
    if (c && c.length === 3 && c[2] <= THIN_R && pathDistance(c[0], c[1]) - c[2] < edge)
      colliders.splice(i, 1);
  }
}
