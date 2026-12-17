// The cast's tents (content/world/npc-tents.json): regular tents where Bernardo and Augie live. Shared by the game
// and the server (the data and its schema here; the geometry is core's, src/core/tents.ts): which stand (Bernardo's from the start, the others once their NPC has arrived), their boxes
// (the same as a settler's tent, src/core/tents.ts), and where the NPC steps out of the door.
import { z } from 'zod';
import type { Collider } from '../src/core/collide.ts';
import { type StandingTent, type TentShapes, doorPose, tentColliders } from '../src/core/tents.ts';
import NPC_TENTS_JSON from '../content/world/npc-tents.json' with { type: 'json' };
import RULES from '../content/rules/tents.json' with { type: 'json' };

export const NPC_TENTS = z
  .object({
    about: z.string(),
    tents: z.array(
      z.object({
        npc: z.string(),
        x: z.number(),
        z: z.number(),
        shape: z.enum(['ridge', 'dome', 'lean-to']),
        colour: z.string().regex(/^#[0-9a-f]{6}$/i),
        stands: z.enum(['start', 'arrival']),
        default: z.boolean().optional(),
        note: z.string().optional(),
      }),
    ),
  })
  .parse(NPC_TENTS_JSON).tents;
export type NpcTent = (typeof NPC_TENTS)[number];

const SHAPES = RULES.shapes as unknown as TentShapes;
const standing = (t: NpcTent): StandingTent => ({ x: t.x, z: t.z, shape: t.shape });

/** The cast's tents standing now, given who has arrived. */
export function npcTentsStanding(arrived: Iterable<string>): NpcTent[] {
  const here = new Set(arrived);
  return NPC_TENTS.filter((t) => t.stands === 'start' || here.has(t.npc));
}

/** Their boxes, for movement and routes (the server adds these to its solids, as it does settlers' tents). */
export function npcTentColliders(arrived: Iterable<string>): Collider[] {
  return tentColliders(npcTentsStanding(arrived).map(standing), SHAPES);
}

/** Where the NPC stands stepping out of its tent (for its cast spot and arrival entry). */
export function npcTentDoor(npc: string): { x: number; z: number; rotY: number } | null {
  const t = NPC_TENTS.find((x) => x.npc === npc);
  return t ? doorPose(standing(t), SHAPES) : null;
}
