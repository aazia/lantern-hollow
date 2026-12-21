// What an NPC says after it saw a mushroom's effect on a settler (plan B5): prewritten, one line per NPC per kind of
// sight, no AI. Pure: the data, its check, and the choice of line. The server (server/core/witness.ts) keeps the rows.
import { z } from 'zod';
import { WITNESS_SIGHTS, type Sight } from './effects.ts';

const line = z.string().trim().min(1).max(200);
export const WitnessFile = z.strictObject({
  $comment: z.string().optional(),
  lines: z.record(
    z.string().min(1),
    z.strictObject(Object.fromEntries(WITNESS_SIGHTS.map((s) => [s, line])) as Record<Sight, typeof line>),
  ),
});
export type WitnessLines = z.infer<typeof WitnessFile>['lines'];

/** How far away an NPC can be and still have seen it, how long it remembers to say so, and the quiet between. */
export const WITNESS = { rangeM: 15, lapseH: 24, quietH: 2 } as const;

/** The line for this NPC and sight, with the settler's name in (a name is never read as a pattern). */
export function witnessLine(
  lines: WitnessLines,
  npcId: string,
  sight: Sight,
  name: string,
): string | undefined {
  const l = lines[npcId]?.[sight];
  return l?.replace(/\{name\}/g, () => name);
}

/** What the NPC remembers, in words only the code writes: no name, no player text (§15); the episode's people say who. */
export function sightSummary(sight: Sight): string {
  const what: Record<Sight, string> = {
    size: 'a different size for a while',
    light: 'glowing for a while',
    giddy: 'giggling and giddy for a while',
    trail: 'leaving a trail behind them for a while',
  };
  return `Saw them ${what[sight]}.`;
}
