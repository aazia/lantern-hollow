// The hidden things of the veil (content/world/veil.json, tools/world/veil-spots.ts): open dry ground, off the trails,
// clear of every solid and place, spread out. Regenerate with: npx tsx tools/world/veil-spots.ts
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import VEIL from '../../content/world/veil.json' with { type: 'json' };
import { COLLIDERS } from '../../shared/colliders.ts';
import { PLACES } from '../../shared/places.ts';
import { isOpen } from '../../src/core/collide.ts';
import { pathDistance, PATHS } from '../../src/core/paths.ts';
import { groundOk } from '../../src/sim/tents.ts';

const File = z.object({
  about: z.string(),
  things: z
    .array(
      z.object({
        id: z.string(),
        kind: z.enum(['lacecap', 'veilbloom', 'whisper-ring']),
        x: z.number(),
        z: z.number(),
        scale: z.number().min(0.5).max(2),
        rotY: z.number(),
      }),
    )
    .min(20),
});
const { things } = File.parse(VEIL);

describe('the veil hidden things', () => {
  it('have unique ids and all three kinds', () => {
    expect(new Set(things.map((t) => t.id)).size).toBe(things.length);
    expect(new Set(things.map((t) => t.kind)).size).toBe(3);
  });
  it('stand on open dry ground off the trails, clear of solids and places', () => {
    for (const t of things) {
      expect(groundOk(t.x, t.z, 1), t.id).toBe(true);
      expect(isOpen(t.x, t.z, 1, COLLIDERS), t.id).toBe(true);
      expect(pathDistance(t.x, t.z) - PATHS.width / 2, t.id).toBeGreaterThanOrEqual(1);
      for (const p of PLACES)
        if (p.kind !== 'water') expect(Math.hypot(p.x - t.x, p.z - t.z), t.id).toBeGreaterThan(3);
    }
  });
  it('are spread out', () => {
    for (const a of things)
      for (const b of things) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(6);
  });
});
