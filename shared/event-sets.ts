// The town project's set dressing (content/world/event-sets.json, props'): for each gathering, the pieces drawn at its
// place and when, and the spots the NPCs who come stand at. Read by the client's drawing (src/world/eventSets.ts) and
// the rules of what shows when (src/sim/event-sets.ts); `stands` is for the server's gathering runner.
import { z } from 'zod';
import EVENT_SETS_JSON from '../content/world/event-sets.json' with { type: 'json' };

/** Astra's Batch 9 ids (her models; stand-ins if they can't load), the tent kit's furniture, and the copied pages. */
export const SET_MODELS = [
  'paper-lantern',
  'lantern-pole',
  'lantern-crate',
  'reading-stone',
  'sitting-rock',
  'towel-pile',
  'towel-line',
  'palm-small-a',
  'palm-small-b',
  'palm-small-c',
  'inside-stool',
  'inside-mat',
  'pages',
] as const;
export type SetModel = (typeof SET_MODELS)[number];

/** always: part of the place. setup: from the event day's setupAt until it ends. live: from its start. */
export const SET_PHASES = ['always', 'setup', 'live'] as const;
export type SetPhase = (typeof SET_PHASES)[number];

const XZ = z.tuple([z.number().finite(), z.number().finite()]);
export const SetPiece = z
  .object({
    id: z.string().min(1),
    model: z.enum(SET_MODELS),
    x: z.number().finite(),
    z: z.number().finite(),
    rotY: z.number().finite(),
    phase: z.enum(SET_PHASES),
    /** A solid circle (metres): only for `always` pieces, so the world's colliders never change with an event. */
    solid: z.number().positive().max(3).optional(),
    /** Where the solid's centre is in the model's own space (x, z), when it isn't at its foot (a palm's root). */
    solidAt: XZ.optional(),
  })
  .refine((p) => p.solid === undefined || p.phase === 'always', {
    message: 'only an always piece may be solid',
  });
export type SetPiece = z.infer<typeof SetPiece>;

/** Where a piece's solid stands in the world: its foot, or its `solidAt` turned with it. */
export function solidCentre(p: SetPiece): [number, number] {
  const [dx, dz] = p.solidAt ?? [0, 0];
  const c = Math.cos(p.rotY),
    s = Math.sin(p.rotY);
  // three.js's turn about +Y: x' = x cos + z sin, z' = -x sin + z cos
  return [p.x + dx * c + dz * s, p.z - dx * s + dz * c];
}

export const EventSet = z
  .object({
    kind: z.string().min(1),
    place: z.string().min(1),
    pieces: z.array(SetPiece),
    /** Strings of paper lanterns between two pieces (the poles' `string` point), `lanterns` along each. */
    strings: z.array(
      z.object({
        from: z.string(),
        to: z.string(),
        lanterns: z.number().int().min(1).max(12),
        phase: z.enum(SET_PHASES),
      }),
    ),
    /** A paper lantern on each pole's hook. */
    hooks: z.boolean(),
    lights: z.array(
      z.object({
        x: z.number().finite(),
        z: z.number().finite(),
        y: z.number().finite(),
        r: z.number().positive(),
        i: z.number().positive(),
        phase: z.enum(SET_PHASES),
      }),
    ),
    /** The floated lanterns: let go along `bank` (in the water by the shore) in the last `minutes`, drifting downstream. */
    float: z
      .object({
        bank: z.array(XZ).min(2),
        count: z.number().int().min(1).max(40),
        minutes: z.number().positive(),
        speed: z.number().positive(),
      })
      .optional(),
    stands: z.array(XZ),
  })
  .superRefine((s, ctx) => {
    const ids = new Set(s.pieces.map((p) => p.id));
    if (ids.size !== s.pieces.length)
      ctx.addIssue({ code: 'custom', message: `${s.kind}: piece ids repeat` });
    for (const t of s.strings)
      for (const e of [t.from, t.to])
        if (!ids.has(e))
          ctx.addIssue({ code: 'custom', message: `${s.kind}: string end ${e} is not a piece` });
  });
export type EventSet = z.infer<typeof EventSet>;

export const EventSetsFile = z
  .object({ about: z.string(), sets: z.array(EventSet) })
  .superRefine((f, ctx) => {
    const kinds = new Set(f.sets.map((s) => s.kind));
    if (kinds.size !== f.sets.length)
      ctx.addIssue({ code: 'custom', message: 'event-sets.json: a kind repeats' });
  });

export const EVENT_SETS: readonly EventSet[] = EventSetsFile.parse(EVENT_SETS_JSON).sets;
export const eventSetOf = (kind: string): EventSet | undefined => EVENT_SETS.find((s) => s.kind === kind);
