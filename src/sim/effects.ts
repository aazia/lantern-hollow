// Mushroom effects (content/rules/effects.json, plan B1): what using a mushroom does to you for a few minutes. An
// effect is a handful of primitives from a CLOSED set, so data can add one but never script one. The server keeps
// when it ends and applies the part it must know (how fast you may move); the client draws the rest. Use is on
// yourself only. Pure: no DOM, no engine.
import { z } from 'zod';
import type { Rng } from './rng.ts';

const slug = z.string().regex(/^[a-z0-9-]+$/);
/** Longest an effect may last. */
export const MAX_EFFECT_SECONDS = 600;

/** Kinds of sight an NPC can remember. */
export const WITNESS_SIGHTS = ['size', 'light', 'giddy', 'trail'] as const;
export type Sight = (typeof WITNESS_SIGHTS)[number];

export const EffectDef = z.strictObject({
  id: slug.max(24),
  name: z.string().min(1).max(30),
  seconds: z.number().int().min(10).max(MAX_EFFECT_SECONDS),
  /** Shown to the one who used it. */
  line: z.string().min(1).max(160),
  /** What an NPC who saw it says later (content/cast/witness/v1.json); only for a visible effect. */
  witness: z.enum(WITNESS_SIGHTS).optional(),
  /** Whether people near you see it. A private effect is only yours. */
  visible: z.boolean(),
  // The primitives (closed set):
  /** Body size, 0.25 to 3 times. Reach, talk and tent distances do not change with it. */
  scale: z.number().min(0.25).max(3).optional(),
  /** Walking speed times (the server's cap moves with it). */
  speed: z.number().min(0.5).max(1.5).optional(),
  jump: z.number().min(0.5).max(2).optional(),
  gravity: z.number().min(0.3).max(1.5).optional(),
  tint: z
    .string()
    .regex(/^#[0-9a-f]{6}$/)
    .optional(),
  /** Self-glow, 0 to 1. */
  glow: z.number().min(0).max(1).optional(),
  trail: z.enum(['beads', 'sparks', 'lace']).optional(),
  /** The world's sound goes quiet for you. */
  mute: z.literal(true).optional(),
  /** Your voice carries this many times as far (or less). Reserved for voice chat; chat range today. */
  voiceRange: z.number().min(0.25).max(2).optional(),
  /** A gentle sway, 0 to 1. */
  sway: z.number().min(0).max(1).optional(),
  dance: z.literal(true).optional(),
  /** A laugh now and then. */
  laugh: z.literal(true).optional(),
  /** Hidden things show through (the veil). */
  reveal: z.literal(true).optional(),
});
export type EffectDef = z.infer<typeof EffectDef>;

export const EffectsFile = z
  .strictObject({
    $comment: z.string().optional(),
    effects: z.array(EffectDef).min(1),
    uses: z.record(slug, z.array(slug).min(1)),
  })
  .superRefine((f, ctx) => {
    const ids = new Set<string>();
    for (const e of f.effects) {
      if (e.witness && !e.visible)
        ctx.addIssue({ code: 'custom', message: `${e.id}: a private effect has nothing to witness` });
      if (ids.has(e.id)) ctx.addIssue({ code: 'custom', message: `effect ${e.id} is listed twice` });
      ids.add(e.id);
    }
    for (const [item, list] of Object.entries(f.uses))
      for (const id of list)
        if (!ids.has(id))
          ctx.addIssue({ code: 'custom', message: `${item} gives ${id}, which isn't an effect` });
  });

export type Effects = {
  byId: ReadonlyMap<string, EffectDef>;
  uses: ReadonlyMap<string, readonly string[]>;
};

export function parseEffects(raw: unknown): Effects {
  const f = EffectsFile.parse(raw);
  return {
    byId: new Map(f.effects.map((e) => [e.id, e])),
    uses: new Map(Object.entries(f.uses)),
  };
}

/** Whether an item can be used (the bag shows Use for it). */
export const canUse = (fx: Effects, item: string): boolean => fx.uses.has(item);

/** The effect this use gives: one of the item's, picked by the seeded stream (so a retry is the same). */
export function pickEffect(fx: Effects, item: string, rng: Rng): EffectDef | undefined {
  const list = fx.uses.get(item);
  if (!list?.length) return undefined;
  const id = list.length === 1 ? list[0] : list[Math.floor(rng.next() * list.length)];
  return id ? fx.byId.get(id) : undefined;
}

/** The effects in force at `now`, newest first wins per primitive in the caller; here just which are still on. */
export type ActiveEffect = { playerId: string; effect: string; endsAt: number };
export const stillOn = (e: { endsAt: number }, now: number): boolean => e.endsAt > now;

/** The walking-speed cap with an effect on: the base cap times its speed (never below the base when only others
 *  slow you: a shrunken player is slower by their own choice of effect, not by being capped lower than they move). */
export function effectMaxSpeed(base: number, def: EffectDef | undefined): number {
  return base * (def?.speed ?? 1);
}
