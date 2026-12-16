// The world's colliders (content/world/colliders.json, generated from the built world by client's tool), validated
// once, for the server's movement check, NPC routes and tent spots. The functions over them are src/core/collide.ts.
import { z } from 'zod';
import COLLIDERS_JSON from '../content/world/colliders.json' with { type: 'json' };
import type { Collider } from '../src/core/collide.ts';

const finite = z.number().finite();
/** A height band (src/core/collide.ts Band): the collider stops only feet from y0 to y1. */
const band = { y0: finite.optional(), y1: finite.optional() };
const ColliderSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('circle'), x: finite, z: finite, r: z.number().positive(), ...band }),
  z.object({
    kind: z.literal('box'),
    x: finite,
    z: finite,
    hw: z.number().positive(),
    hd: z.number().positive(),
    rotY: finite,
    ...band,
  }),
]);

export const COLLIDERS: readonly Collider[] = z.array(ColliderSchema).parse(COLLIDERS_JSON);

/** A settler's body radius in the game's own collision (src/player/move.ts). */
export const PLAYER_RADIUS = 0.3;
