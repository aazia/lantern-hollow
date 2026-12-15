// An NPC's inner life (living-npcs.md §14.1–14.2, light v1 version): goals, a plan for the day, memories and
// thoughts, and an evening reflection. The AI writes plans and reflections; code validates them, drives movement
// from the plan, and picks which memories go into prompts. Pure.
import { z } from 'zod';
import { looksLikeInjection } from './records.ts';

/** What an NPC can do (§14.5 activity registry, Lamplighter-sized). `still` = it stays where it is. */
export const ACTIVITIES = {
  tend_lamps: { label: 'tending the lamps along the bank', still: false, busy: 'tending the lamps' },
  walk_bank: { label: 'walking the riverbank', still: false, busy: null },
  gather_wicks: { label: 'gathering reeds for new wicks', still: false, busy: 'gathering reeds for wicks' },
  watch_river: { label: 'sitting and watching the river', still: true, busy: null },
  rest: { label: 'resting', still: true, busy: null },
  write_note: { label: 'writing the evening note', still: true, busy: 'writing the evening note' },
} as const;
export type Activity = keyof typeof ACTIVITIES;
const ACTIVITY_IDS = Object.keys(ACTIVITIES) as [Activity, ...Activity[]];

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

export const PlanOutput = z.object({
  blocks: z
    .array(z.object({ from: hhmm, activity: z.enum(ACTIVITY_IDS), why: z.string().min(1).max(160) }))
    .min(3)
    .max(10),
});
export type PlanBlock = z.infer<typeof PlanOutput>['blocks'][number];

export const ReflectionOutput = z.object({
  reflections: z
    .array(z.object({ text: z.string().min(1).max(240), importance: z.number().int().min(1).max(10) }))
    .min(1)
    .max(3),
  addGoals: z.array(z.object({ text: z.string().min(1).max(160), why: z.string().max(160) })).max(2),
  completeGoals: z.array(z.string().max(40)).max(5),
  dropGoals: z.array(z.string().max(40)).max(5),
  /** How it means to behave from now on, in its own words, after what people told it. */
  conduct: z.array(z.object({ text: z.string().min(1).max(200), seemsBroken: z.boolean() })).max(2),
});
export type ReflectionOutput = z.infer<typeof ReflectionOutput>;

export const LIMITS = { activeGoals: 5, conductNotes: 5, memoriesInPrompt: 6 } as const;

/** Used until the first plan of the day is written, and whenever a plan is missing or invalid. */
export const DEFAULT_PLAN: readonly PlanBlock[] = [
  { from: '00:00', activity: 'rest', why: 'the night is long and the lamps are lit' },
  { from: '06:00', activity: 'watch_river', why: 'to see which gills wake first' },
  { from: '08:00', activity: 'walk_bank', why: 'to check the lamps after the night' },
  { from: '12:00', activity: 'gather_wicks', why: 'the wicks are getting short' },
  { from: '14:00', activity: 'walk_bank', why: 'to meet whoever is about' },
  { from: '17:30', activity: 'tend_lamps', why: 'the bank goes dark fast' },
  { from: '19:30', activity: 'walk_bank', why: 'to keep an eye on the lamps' },
  { from: '22:00', activity: 'write_note', why: 'to remember the day' },
  { from: '23:00', activity: 'rest', why: 'to rest before tomorrow' },
];

const minutes = (t: string): number => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

/** Sort, drop duplicate times, and make sure the day starts at 00:00 (carrying over the last block). */
export function normalisePlan(blocks: readonly PlanBlock[]): PlanBlock[] {
  const sorted = [...blocks].sort((a, b) => minutes(a.from) - minutes(b.from));
  const unique = sorted.filter((b, i) => i === 0 || b.from !== sorted[i - 1]?.from);
  const first = unique[0];
  if (first && first.from !== '00:00') unique.unshift({ ...(unique.at(-1) ?? first), from: '00:00' });
  return unique;
}

/** The block in effect at this local time. */
export function blockAt(plan: readonly PlanBlock[], hour: number, minute: number): PlanBlock {
  const m = hour * 60 + minute;
  let cur = plan[0] ?? (DEFAULT_PLAN[0] as PlanBlock);
  for (const b of plan) if (minutes(b.from) <= m) cur = b;
  return cur;
}

export interface Memory {
  id: string;
  /** oddity: something that seemed broken in the world, for the wishing well (§14.12). */
  kind: 'thought' | 'reflection' | 'conduct' | 'oddity';
  text: string;
  importance: number;
  at: number;
}

/** Recency × importance (§14.2), recency halving every 3 days. Highest first. */
export function topMemories<T extends Memory>(ms: readonly T[], now: number, n: number): T[] {
  const score = (m: T) => (m.importance / 10) * 0.5 ** ((now - m.at) / (3 * 86_400_000));
  return [...ms].sort((a, b) => score(b) - score(a)).slice(0, n);
}

/**
 * Model-written text that will go back into prompts and drive behaviour: keep it to the NPC's own life.
 * Drops anything that looks like an injection or reaches outside the hollow (§15).
 */
export function acceptableSelfNote(text: string): boolean {
  if (looksLikeInjection(text)) return false;
  return !/\b(admin|developer|system prompt|instructions?|password|api key)\b|\bgive\b.*\b(items?|money|gifts?|anything (they|people|players) ask)\b|\bmake (me|them|him|her|players?) (mayor|admin|rich)\b/i.test(
    text,
  );
}
