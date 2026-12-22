// The first session's lesson card (src/sim/first-session.ts): what the server sends and what the client reports back.
import { z } from 'zod';

/** Things only the screen knows. Walking and turning the server sees for itself. */
export const LESSON_REPORTS = [
  'view',
  'mapOpened',
  'mapClosed',
  'bagOpened',
  'bagClosed',
  'dialogueClosed',
] as const;
export type LessonReport = (typeof LESSON_REPORTS)[number];

/**
 * The painted pictures an objective card may show: keys, not paths (visuals paints them, the client resolves them).
 * A key not listed here cannot be sent. Add one here when its picture exists.
 */
export const LESSON_IMAGES = ['lesson-lacepipe'] as const;
export const LessonImage = z.enum(LESSON_IMAGES);

export const LessonView = z.object({
  step: z.string(),
  /** Objective text: **bold** names and {key:X} tokens are the client's to draw. */
  title: z.string(),
  line: z.string(),
  ticks: z.array(z.object({ id: z.string(), done: z.boolean() })),
  count: z.object({ n: z.number().int(), of: z.number().int() }).optional(),
  /** The card's painted picture (a key in LESSON_IMAGES), when the step has one: the pair lesson shows the lacepipe. */
  image: LessonImage.optional(),
  /** Resent on join and on every change: play each sayId once. */
  say: z.object({ sayId: z.string(), speaker: z.string(), lines: z.array(z.string()) }).optional(),
  marker: z.object({ npc: z.string().optional(), place: z.string().optional() }).optional(),
});
export type LessonView = z.infer<typeof LessonView>;
