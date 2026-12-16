// Ambient chatter (CLAUDE.md §0, content/cast/ambient/README.md): pre-written exchanges between two founders, played
// instead of a live NPC–NPC talk when the AI budget is tight (or before AI talk exists). Written by characters; this
// is the shape. They change nothing: no affinity, memory, gossip or Forum. Pure.
import { z } from 'zod';

const npcId = z.string().regex(/^[a-z][a-z0-9-]*$/);

export const AMBIENT_WHEN = ['any', 'day', 'evening', 'night'] as const;
export type AmbientWhen = (typeof AMBIENT_WHEN)[number];

export const AmbientLine = z.strictObject({ by: npcId, text: z.string().trim().min(1).max(300) });

export const AmbientExchange = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  when: z.enum(AMBIENT_WHEN),
  lines: z.array(AmbientLine).min(2).max(4),
});
export type AmbientExchange = z.infer<typeof AmbientExchange>;

export const AmbientFile = z
  .strictObject({ pair: z.tuple([npcId, npcId]), exchanges: z.array(AmbientExchange).min(1) })
  .refine(({ pair: [a, b] }) => a < b, 'pair ids in alphabetical order')
  .refine(
    ({ pair, exchanges }) => exchanges.every((e) => e.lines.every((l) => pair.includes(l.by))),
    'every line is by one of the pair',
  )
  .refine(
    ({ exchanges }) => new Set(exchanges.map((e) => e.id)).size === exchanges.length,
    'exchange ids unique',
  );
export type AmbientFile = z.infer<typeof AmbientFile>;
