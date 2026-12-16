// The Forum (npcs.md §5.7, living-npcs.md §14.7, docs/design/specs/forum.md): the town's notice board, Bernardo's
// morning edition. The format file is characters' (content/cast/forum/format.json); this is its shape, and the
// shape of an item as players get it. Pure.
import { z } from 'zod';

export const FORUM_KINDS = ['notable', 'rumour', 'notice', 'weather'] as const;
export type ForumKind = (typeof FORUM_KINDS)[number];

const n = z.number().int().nonnegative();

export const ForumFormat = z.object({
  masthead: z.string().min(1),
  tagline: z.string().min(1),
  edition: z.object({
    postBy: z.string().regex(/^\d\d:\d\d$/),
    timeZone: z.literal('America/New_York'),
    maxItems: n,
    maxItemsPerNpc: n,
    maxRumours: n,
    maxWeather: n,
    minItems: n,
  }),
  order: z.array(z.enum(FORUM_KINDS)),
  item: z.object({ headlineMax: n, bodySentences: z.tuple([n, n]), bodyMax: n, psMax: n }),
  bylines: z.array(z.string().min(1)).min(1),
  headlineStyle: z.string(),
  sinceLastVisit: z.string(),
  quietDay: z.array(z.string().min(1)).min(1),
});
export type ForumFormat = z.infer<typeof ForumFormat>;

/** One printed item, as players get it (names and sources stay on the server). */
export const ForumItem = z.object({
  id: z.string(),
  date: z.string(),
  kind: z.enum(FORUM_KINDS),
  headline: z.string(),
  body: z.string(),
  ps: z.string().optional(),
  byline: z.string(),
  postedAt: z.number(),
});
export type ForumItem = z.infer<typeof ForumItem>;
